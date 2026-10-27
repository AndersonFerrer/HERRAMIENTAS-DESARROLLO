import type { Pool } from "pg";
import { errores } from "../errors.js";

export type Role = "alumno" | "docente";

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Role;
}

interface UsuarioConCredenciales extends Usuario {
  password_hash: string;
  activo: boolean;
}

export interface SesionCreada {
  token: string;
  expiraEn: Date;
}

export interface NuevoAlumno {
  nombre: string;
  email: string;
  passwordHash: string;
  seccionId: string;
}

export async function buscarUsuarioPorEmail(
  pool: Pool,
  email: string,
): Promise<UsuarioConCredenciales | null> {
  const { rows } = await pool.query<UsuarioConCredenciales>(
    `select id, nombre, email, password_hash, rol, activo
       from usuarios
      where email = $1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function crearSesion(
  pool: Pool,
  usuarioId: string,
  ttlHours: number,
): Promise<SesionCreada> {
  const { rows } = await pool.query<{ token: string; expira_en: Date }>(
    `insert into sesiones (usuario_id, expira_en)
     values ($1, now() + make_interval(hours => $2::int))
     returning token, expira_en`,
    [usuarioId, ttlHours],
  );
  const row = rows[0];
  if (!row) throw errores.interno();
  return { token: row.token, expiraEn: row.expira_en };
}

export async function buscarUsuarioDeSesion(
  pool: Pool,
  token: string,
): Promise<Usuario | null> {
  const { rows } = await pool.query<Usuario>(
    `select u.id, u.nombre, u.email, u.rol
       from sesiones s
       join usuarios u on u.id = s.usuario_id
      where s.token::text = $1
        and s.cerrada_en is null
        and s.expira_en > now()
        and u.activo`,
    [token],
  );
  return rows[0] ?? null;
}

export async function cerrarSesion(pool: Pool, token: string): Promise<void> {
  await pool.query(
    `update sesiones
        set cerrada_en = now()
      where token::text = $1
        and cerrada_en is null`,
    [token],
  );
}

export async function seccionExiste(
  pool: Pool,
  seccionId: string,
): Promise<boolean> {
  const { rowCount } = await pool.query(
    "select 1 from secciones where id = $1",
    [seccionId],
  );
  return (rowCount ?? 0) > 0;
}

export async function crearAlumno(
  pool: Pool,
  input: NuevoAlumno,
): Promise<Usuario> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<Usuario>(
      `insert into usuarios (nombre, email, password_hash, rol)
       values ($1, $2, $3, 'alumno')
       returning id, nombre, email, rol`,
      [input.nombre, input.email, input.passwordHash],
    );
    const usuario = rows[0];
    if (!usuario) throw errores.interno();

    await client.query(
      `insert into matriculas (usuario_id, seccion_id, estado)
       values ($1, $2, 'activo')`,
      [usuario.id, input.seccionId],
    );

    await client.query("COMMIT");
    return usuario;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    const code = (error as { code?: string }).code;
    if (code === "23505") throw errores.emailEnUso();
    if (code === "23503") throw errores.seccionInvalida();
    throw error;
  } finally {
    client.release();
  }
}
