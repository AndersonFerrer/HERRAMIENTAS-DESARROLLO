import type { Pool } from "pg";
import type { Role } from "./repository.js";

export interface SeccionResumen {
  id: string;
  codigo: string;
  horario: string;
  docente: string;
}

/**
 * Secciones que la sesión puede ver: el docente solo las suyas
 * (`secciones.docente_id`) y el alumno solo sus matrículas activas.
 * El servidor deriva esto del token, nunca de un id enviado por el cliente.
 */
export async function seccionesDeSesion(
  pool: Pool,
  usuarioId: string,
  rol: Role,
): Promise<string[]> {
  if (rol === "docente") {
    const { rows } = await pool.query<{ id: string }>(
      "select id from secciones where docente_id = $1 order by codigo",
      [usuarioId],
    );
    return rows.map((row) => row.id);
  }

  const { rows } = await pool.query<{ id: string }>(
    `select seccion_id as id
       from matriculas
      where usuario_id = $1
        and estado = 'activo'
      order by matriculado_en`,
    [usuarioId],
  );
  return rows.map((row) => row.id);
}

/** Guard reutilizable por los módulos de contenido, actividades y notas. */
export async function puedeVerSeccion(
  pool: Pool,
  usuarioId: string,
  rol: Role,
  seccionId: string,
): Promise<boolean> {
  if (rol === "docente") {
    const { rowCount } = await pool.query(
      "select 1 from secciones where id = $1 and docente_id = $2",
      [seccionId, usuarioId],
    );
    return (rowCount ?? 0) > 0;
  }

  const { rowCount } = await pool.query(
    `select 1 from matriculas
      where usuario_id = $1
        and seccion_id = $2
        and estado = 'activo'`,
    [usuarioId, seccionId],
  );
  return (rowCount ?? 0) > 0;
}

export async function listarSecciones(pool: Pool): Promise<SeccionResumen[]> {
  const { rows } = await pool.query<SeccionResumen>(
    `select s.id, s.codigo, s.horario, u.nombre as docente
       from secciones s
       join usuarios u on u.id = s.docente_id
      order by s.codigo`,
  );
  return rows;
}
