export interface Config {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  corsOrigin: string;
  sessionTtlHours: number;
  cookieName: string;
  cookieSecure: boolean;
}

const DEFAULT_DATABASE_URL = "postgresql://localhost:5432/algo_plataforma";

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const nodeEnv = env.NODE_ENV ?? "development";
  const ttl = Number(env.SESSION_TTL_HOURS ?? 8);
  const port = Number(env.PORT ?? 3001);

  return {
    nodeEnv,
    port: Number.isInteger(port) && port > 0 ? port : 3001,
    databaseUrl: env.DATABASE_URL || DEFAULT_DATABASE_URL,
    corsOrigin: env.CORS_ORIGIN || "http://localhost:5173",
    sessionTtlHours: Number.isFinite(ttl) && ttl > 0 ? ttl : 8,
    cookieName: env.COOKIE_NAME || "algo_session",
    cookieSecure:
      (env.COOKIE_SECURE ?? String(nodeEnv === "production")) === "true",
  };
}
