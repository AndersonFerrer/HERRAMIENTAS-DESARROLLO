import type { Pool, PoolClient } from "pg";
import type { CitaTutor } from "./retrieval.js";
import type { ModoTutor } from "./provider.js";

export interface ConsultaTutor {
  usuarioId: string;
  seccionId: string;
  claseId: string | null;
  modo: ModoTutor;
  pregunta: string;
  respuesta: string;
  /** Citas de `citasDe()`: material enviado como contexto, ya agrupado por clase. */
  citas: CitaTutor[];
}

async function enTransaccion<T>(
  pool: Pool,
  accion: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const resultado = await accion(client);
    await client.query("COMMIT");
    return resultado;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Guarda la consulta y sus citas en una sola transacción: si la respuesta no se
 * puede persistir, tampoco queda una consulta huérfana. Solo escribe; la
 * lectura de material vive en `retrieval.ts`.
 *
 * El rol del alumno lo fija el esquema (`consultas_tutor.rol_alumno`), porque la
 * FK compuesta `fk_consultas_alumno` exige un usuario con `rol = 'alumno'`.
 */
export async function guardarConsulta(
  pool: Pool,
  consulta: ConsultaTutor,
): Promise<void> {
  await enTransaccion(pool, async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `insert into consultas_tutor
         (usuario_id, rol_alumno, seccion_id, clase_id, modo, pregunta, respuesta)
       values ($1, 'alumno', $2, $3, $4, $5, $6)
       returning id`,
      [
        consulta.usuarioId,
        consulta.seccionId,
        consulta.claseId,
        consulta.modo,
        consulta.pregunta,
        consulta.respuesta,
      ],
    );

    const id = rows[0]?.id;
    if (!id || consulta.citas.length === 0) return;

    // Un solo viaje para las hasta 3 citas. La sección se repite en cada fila
    // porque `citas_tutor` valida que coincida con la sección de la consulta.
    await client.query(
      `insert into citas_tutor
         (consulta_id, semana_numero, clase_id, seccion_id, etiqueta)
       select $1, c.semana, c.clase_id, $2, c.etiqueta
         from unnest($3::smallint[], $4::bigint[], $5::text[])
              as c(semana, clase_id, etiqueta)`,
      [
        id,
        consulta.seccionId,
        consulta.citas.map((cita) => cita.week),
        consulta.citas.map((cita) => cita.classId),
        consulta.citas.map((cita) => cita.etiqueta),
      ],
    );
  });
}
