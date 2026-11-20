import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { z } from "zod";
import type { Config } from "../config.js";
import { exigirSesion } from "../auth/session-token.js";
import { puedeVerSeccion, seccionesDeSesion } from "../auth/scopes.js";
import { errores } from "../errors.js";
import { ID_RE, parsear } from "../validacion.js";
import { actualizarMaterial, listarSemanas, obtenerClase } from "./repository.js";

export interface ContenidoDeps {
  config: Config;
  pool: Pool;
}

const patchSchema = z
  .object({
    titulo: z.string().trim().min(1).max(160).optional(),
    resumen: z.string().trim().min(1).max(240).optional(),
    cuerpo: z.string().trim().min(1).max(8000).optional(),
  })
  .refine(
    (patch) =>
      patch.titulo !== undefined ||
      patch.resumen !== undefined ||
      patch.cuerpo !== undefined,
    "Envía al menos un campo para actualizar.",
  );

/**
 * Resuelve la sección que ve la sesión: la pedida por query si es visible, o
 * la primera de sus secciones. Nunca se acepta una sección que no le toque.
 */
async function seccionVisible(
  pool: Pool,
  usuario: { id: string; rol: "alumno" | "docente" },
  seccionId: string | undefined,
): Promise<string | null> {
  if (seccionId !== undefined) {
    if (!ID_RE.test(seccionId)) throw errores.seccionInvalida();
    if (!(await puedeVerSeccion(pool, usuario.id, usuario.rol, seccionId))) {
      throw errores.seccionInvalida();
    }
    return seccionId;
  }

  const propias = await seccionesDeSesion(pool, usuario.id, usuario.rol);
  return propias[0] ?? null;
}

export function registerContenidoRoutes(
  app: FastifyInstance,
  { config, pool }: ContenidoDeps,
): void {
  app.get<{ Querystring: { seccionId?: string } }>(
    "/semanas",
    async (request) => {
      const usuario = await exigirSesion(request, pool, config);
      const seccionId = await seccionVisible(
        pool,
        usuario,
        request.query.seccionId,
      );
      if (!seccionId) return [];
      return listarSemanas(pool, seccionId);
    },
  );

  app.get<{ Params: { claseId: string }; Querystring: { seccionId?: string } }>(
    "/clases/:claseId",
    async (request) => {
      const usuario = await exigirSesion(request, pool, config);
      if (!ID_RE.test(request.params.claseId)) throw errores.noEncontrado();

      const seccionId = await seccionVisible(
        pool,
        usuario,
        request.query.seccionId,
      );
      if (!seccionId) throw errores.noEncontrado();

      const clase = await obtenerClase(pool, request.params.claseId, seccionId);
      if (!clase || clase.secciones.length === 0) throw errores.noEncontrado();
      return clase;
    },
  );

  app.put<{ Params: { claseId: string; materialId: string } }>(
    "/clases/:claseId/materiales/:materialId",
    async (request) => {
      const usuario = await exigirSesion(request, pool, config);
      if (usuario.rol !== "docente") {
        throw errores.noAutorizado(
          "Solo el docente de la sección puede editar el material.",
        );
      }
      if (
        !ID_RE.test(request.params.claseId) ||
        !ID_RE.test(request.params.materialId)
      ) {
        throw errores.noEncontrado();
      }

      const patch = parsear(patchSchema, request.body);
      const propias = await seccionesDeSesion(pool, usuario.id, usuario.rol);

      return actualizarMaterial(pool, {
        claseId: request.params.claseId,
        materialId: request.params.materialId,
        seccionesPermitidas: propias,
        docenteId: usuario.id,
        patch,
      });
    },
  );
}
