import type { FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "pg";
import type { Config } from "../config.js";
import { errores } from "../errors.js";
import {
  buscarUsuarioDeSesion,
  type SesionCreada,
  type Usuario,
} from "./repository.js";

export function tokenDePeticion(
  request: FastifyRequest,
  cookieName: string,
): string | null {
  const fromCookie = request.cookies?.[cookieName];
  if (typeof fromCookie === "string" && fromCookie.length > 0) {
    return fromCookie;
  }

  const header = request.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    const token = header.slice("Bearer ".length).trim();
    return token.length > 0 ? token : null;
  }

  return null;
}

export function enviarCookieSesion(
  reply: FastifyReply,
  config: Config,
  sesion: SesionCreada,
): void {
  reply.setCookie(config.cookieName, sesion.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    path: "/",
    maxAge: Math.round(config.sessionTtlHours * 3600),
  });
}

/** Devuelve el usuario de la sesión válida o lanza 401. */
export async function exigirSesion(
  request: FastifyRequest,
  pool: Pool,
  config: Config,
): Promise<Usuario> {
  const token = tokenDePeticion(request, config.cookieName);
  if (!token) throw errores.noAutenticado();

  const usuario = await buscarUsuarioDeSesion(pool, token);
  if (!usuario) throw errores.noAutenticado();
  return usuario;
}
