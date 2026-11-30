import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import type { Config } from "../config.js";
import { exigirSesion } from "../auth/session-token.js";
import { puedeVerSeccion } from "../auth/scopes.js";
import { errores } from "../errors.js";
import { ID_RE, parsear } from "../validacion.js";
import { entregaSchema, notaSchema } from "./schema.js";
import {
  calificarEntrega,
  listarEntregas,
  listarEntregasPorSeccion,
  obtenerEntrega,
  registrarEntrega,
} from "./repository.js";

export function registerEntregasRoutes(
  app: FastifyInstance,
  { config, pool }: { config: Config; pool: Pool },
): void {
  function id(valor: string): string {
    if (!ID_RE.test(valor)) throw errores.noEncontrado();
    return valor;
  }

  app.post("/entregas", async (request, reply) => {
    const user = await exigirSesion(request, pool, config);
    if (user.rol !== "alumno") throw errores.noAutorizado("Solo un alumno registra entregas.");
    const entrega = await registrarEntrega(pool, user.id, parsear(entregaSchema, request.body));
    return reply.code(201).send(entrega);
  });

  // Ruta estática antes que /entregas/:id para no confundir "mias" con un id.
  app.get("/entregas/mias", async (request) => {
    const user = await exigirSesion(request, pool, config);
    if (user.rol !== "alumno") throw errores.noAutorizado("Esta lista es del alumno en sesión.");
    return listarEntregas(pool, user.id);
  });

  app.get<{ Querystring: { seccionId?: string } }>("/entregas", async (request) => {
    const user = await exigirSesion(request, pool, config);
    if (user.rol !== "docente") throw errores.noAutorizado();
    const seccionId = request.query.seccionId;
    if (seccionId === undefined) throw errores.validacion("Indica la sección cuyas entregas quieres ver.");
    if (!ID_RE.test(seccionId)) throw errores.seccionInvalida();
    if (!(await puedeVerSeccion(pool, user.id, user.rol, seccionId))) throw errores.noAutorizado();
    return listarEntregasPorSeccion(pool, seccionId);
  });

  app.get<{ Params: { id: string } }>("/entregas/:id", async (request) => {
    const user = await exigirSesion(request, pool, config);
    const entrega = await obtenerEntrega(pool, id(request.params.id));
    if (!entrega) throw errores.noEncontrado();
    const propia = user.rol === "alumno" && entrega.alumnoId === user.id;
    const docente =
      user.rol === "docente" &&
      (await puedeVerSeccion(pool, user.id, user.rol, entrega.seccionId));
    if (!propia && !docente) throw errores.noEncontrado();
    return entrega;
  });

  app.put<{ Params: { id: string } }>("/entregas/:id/calificacion", async (request) => {
    const user = await exigirSesion(request, pool, config);
    if (user.rol !== "docente") throw errores.noAutorizado("Solo el docente califica entregas.");
    return calificarEntrega(
      pool,
      id(request.params.id),
      user.id,
      parsear(notaSchema, request.body),
    );
  });
}
