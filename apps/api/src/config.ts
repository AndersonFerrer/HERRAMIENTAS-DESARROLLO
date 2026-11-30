export interface Config {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  corsOrigin: string;
  sessionTtlHours: number;
  cookieName: string;
  cookieSecure: boolean;
  /**
   * Clave del proveedor del tutor. Opcional para que los `loadConfig({...})` de
   * los tests no cambien: sin ella, `POST /tutor/ask` responde 503 y el resto de
   * la API sigue igual. Nunca se registra en logs ni se envía al navegador.
   */
  openaiApiKey?: string;
  /** Identificador de modelo (`OPENAI_MODEL`); no se cablea en el código. */
  openaiModel?: string;
  /**
   * Modelo de embeddings (`OPENAI_EMBEDDING_MODEL`). La dimensión es fija
   * (1536, la de la migración 0003): cambiar a un modelo de otra dimensión
   * exige migración y re-embebido, no solo cambiar esta variable.
   */
  openaiEmbeddingModel: string;
  openaiBaseUrl: string;
  openaiTimeoutMs: number;
}

const DEFAULT_DATABASE_URL = "postgresql://localhost:5432/algo_plataforma";
const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_OPENAI_TIMEOUT_MS = 20_000;
/** Modelo de embeddings por defecto: 1536 dimensiones. */
const DEFAULT_OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const nodeEnv = env.NODE_ENV ?? "development";
  const ttl = Number(env.SESSION_TTL_HOURS ?? 8);
  const port = Number(env.PORT ?? 3000);
  const timeout = Number(env.OPENAI_TIMEOUT_MS ?? DEFAULT_OPENAI_TIMEOUT_MS);
  const apiKey = env.OPENAI_API_KEY?.trim();
  const model = env.OPENAI_MODEL?.trim();
  const embeddingModel = env.OPENAI_EMBEDDING_MODEL?.trim();

  return {
    nodeEnv,
    port: Number.isInteger(port) && port > 0 ? port : 3000,
    databaseUrl: env.DATABASE_URL || DEFAULT_DATABASE_URL,
    corsOrigin: env.CORS_ORIGIN || "http://localhost:5173",
    sessionTtlHours: Number.isFinite(ttl) && ttl > 0 ? ttl : 8,
    cookieName: env.COOKIE_NAME || "algo_session",
    cookieSecure:
      (env.COOKIE_SECURE ?? String(nodeEnv === "production")) === "true",
    ...(apiKey ? { openaiApiKey: apiKey } : {}),
    ...(model ? { openaiModel: model } : {}),
    openaiEmbeddingModel: embeddingModel || DEFAULT_OPENAI_EMBEDDING_MODEL,
    openaiBaseUrl: (env.OPENAI_BASE_URL || DEFAULT_OPENAI_BASE_URL).replace(
      /\/+$/,
      "",
    ),
    openaiTimeoutMs:
      Number.isFinite(timeout) && timeout > 0
        ? timeout
        : DEFAULT_OPENAI_TIMEOUT_MS,
  };
}
