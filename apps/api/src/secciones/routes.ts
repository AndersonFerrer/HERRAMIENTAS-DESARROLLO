import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import type { Config } from "../config.js";
import { exigirSesion } from "../auth/session-token.js";
import { listarSecciones, seccionesDeSesion } from "../auth/scopes.js";

export interface SeccionesDeps {
  config: Config;
  pool: Pool;
}

export function registerSeccionesRoutes(
  app: FastifyInstance,
  { config, pool }: SeccionesDeps,
): void {
  app.get("/secciones", async () => listarSecciones(pool));

  app.get("/secciones/mias", async (request) => {
    const usuario = await exigirSesion(request, pool, config);
    const ids = await seccionesDeSesion(pool, usuario.id, usuario.rol);
    const todas = await listarSecciones(pool);
    const visibles = new Set(ids);
    return todas.filter((seccion) => visibles.has(seccion.id));
  });
}
