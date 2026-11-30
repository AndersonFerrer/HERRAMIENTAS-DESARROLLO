import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarEntornoLocal } from "./env.js";
import { loadConfig } from "./config.js";
import { createPool } from "./db/pool.js";
import { buildServer } from "./server.js";

// `apps/api/.env` es opcional; lo exportado en el shell tiene prioridad sobre
// el archivo. Se prueban el directorio actual y el de este módulo (dist/).
for (const ruta of [
  resolve(process.cwd(), ".env"),
  fileURLToPath(new URL("../.env", import.meta.url)),
]) {
  cargarEntornoLocal(ruta);
}

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const app = await buildServer({ config, pool });

async function apagar(signal: string): Promise<void> {
  app.log.info({ signal }, "cerrando api");
  await app.close();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", () => void apagar("SIGINT"));
process.on("SIGTERM", () => void apagar("SIGTERM"));

await app.listen({ port: config.port, host: "0.0.0.0" });
