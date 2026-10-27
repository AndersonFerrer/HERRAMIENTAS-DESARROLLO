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

/** bcrypt solo considera los primeros 72 bytes: más que eso se ignoraría. */
const PASSWORD_MAX_BYTES = 72;

const SEXOS = ["masculino", "femenino", "otro"] as const;

function dosDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

/** Fecha máxima de nacimiento: hoy menos 17 años, en calendario local. */
function fechaMaximaNacimiento(): string {
  const hoy = new Date();
  return `${hoy.getFullYear() - 17}-${dosDigitos(hoy.getMonth() + 1)}-${dosDigitos(hoy.getDate())}`;
}

function esFechaReal(valor: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!partes) return false;
  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

const passwordSchema = z
  .string()
  .min(1, "La contraseña es obligatoria.")
  .max(PASSWORD_MAX_BYTES, "La contraseña no puede superar 72 caracteres.")
  .refine(
    (v) => Buffer.byteLength(v, "utf8") <= PASSWORD_MAX_BYTES,
    "La contraseña no puede superar 72 bytes.",
  );

const emailSchema = z
  .string()
  .max(160, "El correo no puede superar 160 caracteres.")
  .refine((v) => EMAIL_RE.test(v.trim().toLowerCase()), {
    message: "Correo institucional inválido.",
  });

const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

const registerSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(120, "El nombre no puede superar 120 caracteres."),
  email: emailSchema,
  password: passwordSchema.refine(
    (v) => v.length >= 8,
    "La contraseña debe tener al menos 8 caracteres.",
  ),
  seccionId: z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .refine((v) => /^\d+$/.test(v), { message: "Sección inválida." }),
  sexo: z.enum(SEXOS, { message: "Sexo inválido." }),
  fechaNacimiento: z
    .string()
    .trim()
    .refine(esFechaReal, "Fecha de nacimiento inválida (usa AAAA-MM-DD).")
    .refine(
      (v) => v <= fechaMaximaNacimiento(),
      "Debes tener al menos 17 años para crear una cuenta.",
    ),
});

/** Evita ids fuera del rango de `bigint` antes de tocar PostgreSQL. */
const SECCION_ID_RE = /^\d{1,18}$/;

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
    sexo: usuario.sexo,
    fechaNacimiento: usuario.fechaNacimiento,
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

    if (
      !SECCION_ID_RE.test(data.seccionId) ||
      !(await seccionExiste(pool, data.seccionId))
    ) {
      throw errores.seccionInvalida();
    }

    const passwordHash = await hashPassword(data.password);
    const usuario = await crearAlumno(pool, {
      nombre: data.nombre,
      email: normalizarEmail(data.email),
      passwordHash,
      seccionId: data.seccionId,
      sexo: data.sexo,
      fechaNacimiento: data.fechaNacimiento,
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
