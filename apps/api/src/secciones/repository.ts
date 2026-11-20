import type { Pool } from "pg";
import { AppError, errores } from "../errors.js";
import type { SeccionResumen } from "../auth/scopes.js";

export async function listarAlumnos(pool: Pool, seccionId: string) {
  const { rows } = await pool.query<{ id: string; nombre: string; email: string }>(
    `select u.id, u.nombre, u.email
       from matriculas m join usuarios u on u.id = m.usuario_id
      where m.seccion_id = $1 and m.estado = 'activo' and u.activo
      order by u.nombre, u.id`, [seccionId],
  );
  return rows;
}

export async function actualizarSeccion(
  pool: Pool, seccionId: string, docenteId: string,
  patch: { codigo?: string; horario?: string },
): Promise<SeccionResumen> {
  try {
    const { rows } = await pool.query<SeccionResumen>(
      `update secciones s
          set codigo = coalesce($3, s.codigo), horario = coalesce($4, s.horario)
        from usuarios u
        where s.id = $1 and s.docente_id = $2 and u.id = s.docente_id
        returning s.id, s.codigo, s.horario, u.nombre as docente`,
      [seccionId, docenteId, patch.codigo ?? null, patch.horario ?? null],
    );
    if (!rows[0]) throw errores.noAutorizado();
    return rows[0];
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new AppError(409, "validacion", "Ese código de sección ya está en uso.");
    }
    throw error;
  }
}
