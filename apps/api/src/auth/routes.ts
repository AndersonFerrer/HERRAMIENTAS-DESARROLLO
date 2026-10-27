import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Pool } from "pg";
import { z } from "zod";
import type { Config } from "../config.js";
import { errores } from "../errors.js";
import { burnPasswordCheck, hashPassword, verifyPassword } from "./passwords.js";
import {
  buscarUsuarioPorEmail,
  cerrarSesion,
  crearAlumno,
  crearSesion,
  seccionExiste,
  type Role,
  type Usuario,
} from "./repository.js";
import { seccionesDeSesion } from "./scopes.js";
import {
  enviarCookieSesion,
  exigirSesion,
  tokenDePeticion,
} from "./session-token.js";

/** Mismo formato que el CHECK de `usuarios.email` en el esquema. */
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

const loginSchema = z.object({
  email: z.string().refine((v) => EMAIL_RE.test(v.trim().toLowerCase()), {
    message: "Correo institucional inválido.",
  }),
  password: z.string().min(1, "La contraseña es obligatoria."),
});

const registerSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(120, "El nombre no puede superar 120 caracteres."),
  email: z.string().refine((v) => EMAIL_RE.test(v.trim().toLowerCase()), {
    message: "Correo institucional inválido.",
  }),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(72, "La contraseña no puede superar 72 caracteres."),
  seccionId: z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .refine((v) => /^\d+$/.test(v), { message: "Sección inválida." }),
});

function parsear<T extends z.ZodType>(
  schema: T,
  data: unknown,
): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw errores.validacion(
      result.error.issues.map((issue) => ({
        campo: issue.path.join("."),
        mensaje: issue.message,
      })),
    );
  }
  return result.data;
}

function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

function aUsuarioDto(usuario: Usuario, seccionIds: string[]) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    seccionIds,
  };
}

export interface AuthDeps {
  config: Config;
  pool: Pool;
}

export function registerAuthRoutes(
  app: FastifyInstance,
  { config, pool }: AuthDeps,
): void {
  app.post("/auth/login", async (request, reply) => {
    const { email, password } = parsear(loginSchema, request.body);
    const usuario = await buscarUsuarioPorEmail(pool, normalizarEmail(email));

    if (!usuario) {
      await burnPasswordCheck(password);
      throw errores.credenciales();
    }

    const passwordValida = await verifyPassword(password, usuario.password_hash);
    if (!passwordValida || !usuario.activo || usuario.rol === undefined) {
      throw errores.credenciales();
    }

    const sesion = await crearSesion(pool, usuario.id, config.sessionTtlHours);
    const seccionIds = await seccionesDeSesion(pool, usuario.id, usuario.rol);
    enviarCookieSesion(reply, config, sesion);

    return {
      user: aUsuarioDto(usuario, seccionIds),
      token: sesion.token,
      expiraEn: sesion.expiraEn.toISOString(),
    };
  });

  app.post("/auth/register", async (request, reply) => {
    const data = parsear(registerSchema, request.body);

    if (!(await seccionExiste(pool, data.seccionId))) {
      throw errores.seccionInvalida();
    }

    const passwordHash = await hashPassword(data.password);
    const usuario = await crearAlumno(pool, {
      nombre: data.nombre,
      email: normalizarEmail(data.email),
      passwordHash,
      seccionId: data.seccionId,
    });

    const sesion = await crearSesion(pool, usuario.id, config.sessionTtlHours);
    const seccionIds = await seccionesDeSesion(pool, usuario.id, usuario.rol);
    enviarCookieSesion(reply, config, sesion);

    reply.code(201);
    return {
      user: aUsuarioDto(usuario, seccionIds),
      token: sesion.token,
      expiraEn: sesion.expiraEn.toISOString(),
    };
  });

  app.get("/auth/me", async (request: FastifyRequest) => {
    const usuario = await exigirSesion(request, pool, config);
    const seccionIds = await seccionesDeSesion(pool, usuario.id, usuario.rol);
    return aUsuarioDto(usuario, seccionIds);
  });

  app.post("/auth/logout", async (request, reply) => {
    const token = tokenDePeticion(request, config.cookieName);
    if (token) await cerrarSesion(pool, token);
    reply.clearCookie(config.cookieName, { path: "/" });
    return reply.code(204).send();
  });
}
