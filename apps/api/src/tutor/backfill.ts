import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarEntornoLocal } from "../env.js";
import { loadConfig } from "../config.js";
import { createPool } from "../db/pool.js";
import { sanearMensaje } from "./provider.js";
import {
  crearEmbedderOpenAI,
  embederPendientes,
  modeloDeEmbedder,
} from "./embeddings.js";

// Mismo arranque que la API: `apps/api/.env` es opcional y lo exportado en el
// shell gana sobre el archivo. Nunca se imprime el contenido del archivo.
for (const ruta of [
  resolve(process.cwd(), ".env"),
  fileURLToPath(new URL("../../.env", import.meta.url)),
]) {
  cargarEntornoLocal(ruta);
}

/** Materiales por lote: el comando repite hasta que no queden pendientes. */
const LOTE = 50;

/**
 * Backfill completo de `materiales_clase.embedding`: embebe lo que no tiene
 * vector o lo que tiene un vector de otro modelo, en lotes, hasta terminar.
 * Es idempotente: una segunda corrida no encuentra pendientes e imprime 0.
 *
 * Se niega a correr sin `OPENAI_API_KEY` y nunca imprime la clave: los errores
 * pasan por el mismo saneador que el proveedor del tutor.
 */
async function backfill(): Promise<number> {
  const config = loadConfig();
  if (!config.openaiApiKey) {
    console.error(
      "embeddings:backfill no está configurado: falta OPENAI_API_KEY. Expórtala en el shell o guárdala en apps/api/.env.",
    );
    return 1;
  }

  const embedder = crearEmbedderOpenAI({
    apiKey: config.openaiApiKey,
    model: config.openaiEmbeddingModel,
    baseUrl: config.openaiBaseUrl,
    timeoutMs: config.openaiTimeoutMs,
  });
  const modelo = modeloDeEmbedder(embedder);
  const pool = createPool(config.databaseUrl);

  let total = 0;
  try {
    for (;;) {
      const procesados = await embederPendientes(pool, embedder, {
        limite: LOTE,
      });
      total += procesados;
      if (procesados === 0) break;
    }
  } finally {
    await pool.end();
  }

  console.log(
    total === 0
      ? `embeddings:backfill — sin pendientes (modelo ${modelo})`
      : `embeddings:backfill — ${total} material(es) embebido(s) con ${modelo}`,
  );
  return 0;
}

try {
  process.exitCode = await backfill();
} catch (error) {
  const mensaje = error instanceof Error ? error.message : "error desconocido";
  console.error(
    "embeddings:backfill falló:",
    sanearMensaje(mensaje, process.env.OPENAI_API_KEY ?? ""),
  );
  process.exitCode = 1;
}
