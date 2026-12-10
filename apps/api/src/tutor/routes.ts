import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import type { Config } from "../config.js";
import { exigirSesion } from "../auth/session-token.js";
import { puedeVerSeccion, seccionesDeSesion } from "../auth/scopes.js";
import type { Role } from "../auth/repository.js";
import { errores } from "../errors.js";
import { parsear } from "../validacion.js";
import { tutorSchema } from "./schema.js";
import { crearTutorOpenAI, type TutorProvider } from "./provider.js";
import { construirExpediente, type Expediente } from "./expediente.js";
import { citasDeRespuesta } from "./citas.js";
import type { Embedder } from "./embeddings.js";
import { guardarConsulta } from "./repository.js";
import {
  citasDe,
  claseTieneMaterial,
  recuperarMateriales,
} from "./retrieval.js";

export interface TutorDeps {
  config: Config;
  pool: Pool;
  /** Proveedor inyectado en tests; en producción se construye desde config. */
  tutor?: TutorProvider;
  /**
   * Embedder del camino vectorial. Sin él (o si falla) la recuperación es la
   * léxica de siempre: el tutor nunca responde 500 por embeddings.
   */
  embeddings?: Embedder;
}

/**
 * Proveedor construido desde el entorno, solo cuando la petición lo necesita:
 * sin `OPENAI_API_KEY` (o sin `OPENAI_MODEL`) el tutor responde 503 y el resto
 * de la API sigue funcionando.
 */
function proveedorPorDefecto(config: Config): TutorProvider {
  const apiKey = config.openaiApiKey;
  if (!apiKey) {
    throw errores.servicioNoDisponible(
      "El tutor no está configurado: falta OPENAI_API_KEY en el servidor. El resto de la API funciona con normalidad.",
    );
  }

  const model = config.openaiModel;
  if (!model) {
    throw errores.servicioNoDisponible(
      "El tutor no está configurado: falta OPENAI_MODEL en el servidor. Define el identificador de modelo que quieras usar.",
    );
  }

  return crearTutorOpenAI({
    apiKey,
    model,
    baseUrl: config.openaiBaseUrl,
    timeoutMs: config.openaiTimeoutMs,
  });
}

/**
 * Sección de la consulta: la pedida por el cliente solo si la sesión puede
 * verla; si se omite, la primera de sus secciones, igual que `/semanas`.
 */
async function seccionDeConsulta(
  pool: Pool,
  usuario: { id: string; rol: Role },
  seccionId: string | undefined,
): Promise<string | null> {
  if (seccionId !== undefined) {
    if (!(await puedeVerSeccion(pool, usuario.id, usuario.rol, seccionId))) {
      throw errores.noAutorizado(
        "Esa sección no es la tuya: el tutor solo usa el material de tus secciones.",
      );
    }
    return seccionId;
  }

  const propias = await seccionesDeSesion(pool, usuario.id, usuario.rol);
  return propias[0] ?? null;
}

export function registerTutorRoutes(
  app: FastifyInstance,
  { config, pool, tutor, embeddings }: TutorDeps,
): void {
  app.post("/tutor/ask", async (request) => {
    const usuario = await exigirSesion(request, pool, config);
    const entrada = parsear(tutorSchema, request.body);

    // `consultas_tutor` solo admite filas de alumnos (FK compuesta
    // `fk_consultas_alumno` + CHECK `ck_consultas_rol`).
    if (usuario.rol !== "alumno") {
      throw errores.noAutorizado(
        "El tutor responde consultas de alumnos matriculados en una sección.",
      );
    }

    const seccionId = await seccionDeConsulta(pool, usuario, entrada.seccionId);
    if (!seccionId) {
      throw errores.noAutorizado(
        "No tienes una sección activa para consultar al tutor.",
      );
    }

    if (
      entrada.classId !== undefined &&
      !(await claseTieneMaterial(pool, {
        claseId: entrada.classId,
        seccionId,
      }))
    ) {
      throw errores.noEncontrado("Esa clase no tiene material en tu sección.");
    }

    const proveedor = tutor ?? proveedorPorDefecto(config);
    const { materiales, sinCoincidencia } = await recuperarMateriales(pool, {
      seccionId,
      pregunta: entrada.pregunta,
      ...(entrada.classId === undefined ? {} : { classId: entrada.classId }),
      ...(embeddings === undefined ? {} : { embedder: embeddings }),
    });

    // Las citas de clase salen del material recuperado (lo que realmente se
    // envía como contexto), nunca de la respuesta del modelo: así no se
    // inventan fuentes.
    const citasClase = citasDe(materiales);

    // Expediente del propio alumno: se arma con la sesión (nunca con un id del
    // payload) y solo de sus secciones visibles. Si falla, la consulta responde
    // sin el bloque: el tutor sigue disponible y el error queda en el log.
    let expediente: Expediente | undefined;
    try {
      expediente = await construirExpediente(pool, {
        usuarioId: usuario.id,
        secciones: await seccionesDeSesion(pool, usuario.id, usuario.rol),
      });
    } catch (error) {
      request.log.warn(
        {
          motivo:
            error instanceof Error
              ? error.message.slice(0, 160)
              : "error desconocido",
        },
        "no se pudo construir el expediente del tutor",
      );
    }

    const respuesta = await proveedor.responder({
      pregunta: entrada.pregunta,
      modo: entrada.modo,
      materiales: materiales.map((material) => ({
        etiqueta: material.etiqueta,
        semana: material.semana,
        claseId: material.claseId,
        titulo: material.titulo,
        texto: material.texto,
      })),
      sinCoincidencia,
      ...(expediente === undefined ? {} : { expediente }),
    });

    // Una pregunta sobre los datos del alumno cita su expediente y no arrastra
    // clases; el material recuperado sigue siendo el contexto del modelo.
    const citas = citasDeRespuesta({
      pregunta: entrada.pregunta,
      respuesta,
      citasClase,
      sinCoincidencia,
      ...(expediente === undefined ? {} : { expediente }),
      ...(entrada.classId === undefined ? {} : { classId: entrada.classId }),
    });

    await guardarConsulta(pool, {
      usuarioId: usuario.id,
      seccionId,
      claseId: entrada.classId ?? null,
      modo: entrada.modo,
      pregunta: entrada.pregunta,
      respuesta,
      citas: citasClase,
    });

    return { respuesta, citas };
  });
}
