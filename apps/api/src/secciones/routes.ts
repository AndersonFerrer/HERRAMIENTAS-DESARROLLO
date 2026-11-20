import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { z } from "zod";
import type { Config } from "../config.js";
import { exigirSesion } from "../auth/session-token.js";
import { listarSecciones, seccionesDeSesion, puedeVerSeccion } from "../auth/scopes.js";

import { errores } from "../errors.js";
import { ID_RE, parsear } from "../validacion.js";
import { actualizarSeccion, listarAlumnos } from "./repository.js";

const patchSchema = z.object({
  codigo: z.string().trim().min(1).max(10).transform((value) => value.toUpperCase()).optional(),
  horario: z.string().trim().min(1).max(60).optional(),
}).refine((patch) => Object.keys(patch).length > 0, "Envía al menos un campo para actualizar.");

export interface SeccionesDeps {
  config: Config;
  pool: Pool;
}

export function registerSeccionesRoutes(
  app: FastifyInstance,
  { config, pool }: SeccionesDeps,
): void {
  async function owner(request: Parameters<typeof exigirSesion>[0], id: string) {
    const user = await exigirSesion(request, pool, config);
    if (user.rol !== "docente") throw errores.noAutorizado();
    if (!ID_RE.test(id)) throw errores.seccionInvalida();
    if (!(await puedeVerSeccion(pool, user.id, user.rol, id))) throw errores.noAutorizado();
    return user;
  }

  app.get<{ Params: { id: string } }>("/secciones/:id/alumnos", async (request) => {
    await owner(request, request.params.id);
    return listarAlumnos(pool, request.params.id);
  });
  app.put<{ Params: { id: string } }>("/secciones/:id", async (request) => {
    const user = await owner(request, request.params.id);
    return actualizarSeccion(pool, request.params.id, user.id, parsear(patchSchema, request.body));
  });

  app.get("/secciones", async () => listarSecciones(pool));

  app.get("/secciones/mias", async (request) => {
    const usuario = await exigirSesion(request, pool, config);
    const ids = await seccionesDeSesion(pool, usuario.id, usuario.rol);
    const todas = await listarSecciones(pool);
    const visibles = new Set(ids);
    return todas.filter((seccion) => visibles.has(seccion.id));
  });
}
