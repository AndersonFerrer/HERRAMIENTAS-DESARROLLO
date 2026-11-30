import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import type { Pool } from "pg";
import type { Config } from "./config.js";
import { AppError, errores, toErrorBody } from "./errors.js";
import { registerAuthRoutes } from "./auth/routes.js";
import { registerSeccionesRoutes } from "./secciones/routes.js";
import { registerContenidoRoutes } from "./contenido/routes.js";
import { registerRunnerRoutes } from "./runner/routes.js";
import { registerActividadesRoutes } from "./actividades/routes.js";
import { registerEntregasRoutes } from "./entregas/routes.js";
import { registerTutorRoutes } from "./tutor/routes.js";
import type { TutorProvider } from "./tutor/provider.js";
import { crearEmbedderOpenAI, type Embedder } from "./tutor/embeddings.js";

export interface BuildServerOptions {
  config: Config;
  pool: Pool;
  /** Proveedor del tutor inyectable: los tests usan un doble y nunca la red. */
  tutor?: TutorProvider;
  /** Embedder inyectable: los tests usan un doble y nunca la red. */
  embeddings?: Embedder;
}

/**
 * Embedder construido desde el entorno, solo cuando la configuración alcanza.
 * En `NODE_ENV=test` nunca se crea: la suite es offline y el doble se inyecta
 * con `buildServer({ embeddings })`. Sin clave la recuperación sigue siendo
 * léxica y `POST /tutor/ask` no cambia de forma.
 */
function embedderDesdeConfig(config: Config): Embedder | undefined {
  if (config.nodeEnv === "test") return undefined;
  const apiKey = config.openaiApiKey;
  const model = config.openaiEmbeddingModel;
  if (!apiKey || !model) return undefined;

  return crearEmbedderOpenAI({
    apiKey,
    model,
    baseUrl: config.openaiBaseUrl,
    timeoutMs: config.openaiTimeoutMs,
  });
}

export async function buildServer({
  config,
  pool,
  tutor,
  embeddings,
}: BuildServerOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      config.nodeEnv === "test"
        ? false
        : { level: process.env.LOG_LEVEL ?? "info" },
    bodyLimit: 64 * 1024,
  });

  await app.register(cookie);
  await app.register(cors, {
    origin: config.corsOrigin,
    credentials: true,
    // @fastify/cors sólo permite GET,HEAD,POST por defecto: el navegador bloquea
    // en el preflight cualquier PUT/DELETE de la app antes de llegar aquí.
    methods: ["GET", "HEAD", "POST", "PUT", "DELETE"],
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send(toErrorBody(error));
    }

    const status = (error as { statusCode?: number }).statusCode;
    if (status !== undefined && status >= 400 && status < 500) {
      return reply.code(400).send(toErrorBody(errores.validacion()));
    }

    request.log.error({ err: error }, "error no controlado");
    return reply.code(500).send(toErrorBody(errores.interno()));
  });

  app.get("/health", async () => ({ ok: true }));

  registerAuthRoutes(app, { config, pool });
  registerSeccionesRoutes(app, { config, pool });
  registerContenidoRoutes(app, { config, pool });
  registerRunnerRoutes(app, { config, pool });
  registerActividadesRoutes(app, { config, pool });
  registerEntregasRoutes(app, { config, pool });
  registerTutorRoutes(app, {
    config,
    pool,
    tutor,
    embeddings: embeddings ?? embedderDesdeConfig(config),
  });

  return app;
}
