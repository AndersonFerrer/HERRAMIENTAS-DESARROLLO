import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { z } from "zod";
import type { Config } from "../config.js";
import { exigirSesion } from "../auth/session-token.js";
import { parsear } from "../validacion.js";
import { ejecutar, LIMITE_ENTRADAS } from "./interprete.js";

export interface RunnerDeps {
  config: Config;
  pool: Pool;
}

const CODIGO_MAX = 8192;

const runSchema = z.object({
  codigo: z
    .string()
    .min(1, "Envía el pseudocódigo a ejecutar.")
    .max(CODIGO_MAX, "El pseudocódigo supera el límite de 8 KB."),
  entradas: z
    .array(z.string().max(200, "Cada entrada puede tener hasta 200 caracteres."))
    .max(LIMITE_ENTRADAS, `Máximo ${LIMITE_ENTRADAS} entradas.`)
    .default([]),
});

export function registerRunnerRoutes(
  app: FastifyInstance,
  { config, pool }: RunnerDeps,
): void {
  app.post("/runner/run", async (request) => {
    await exigirSesion(request, pool, config);
    const data = parsear(runSchema, request.body);
    return ejecutar(data.codigo, data.entradas);
  });
}
