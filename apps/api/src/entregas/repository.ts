import type { Pool, PoolClient } from "pg";
import { AppError, errores } from "../errors.js";
import type { EntregaInput, NotaInput } from "./schema.js";

type Db = Pick<PoolClient, "query">;

interface Criterio {
  id: string;
  nombre: string;
  descripcion?: string;
  maxPuntos: number;
}

export interface EntregaResumen {
  id: string;
  assignmentId: string;
  assignmentTitulo: string;
  assignmentTipo: string;
  seccionId: string;
  alumnoId: string;
  alumnoNombre: string;
  alumnoEmail: string;
  codigo: string;
  entregadoEn: string;
  notaManual?: number;
  notaFinal?: number;
  feedback?: string;
  detalleRubrica?: Array<{ criterioId: string; nombre: string; puntaje: number; max: number }>;
  calificada: boolean;
  incidencias: number;
}

export interface EntregaDetalle extends EntregaResumen {
  rubrica: Criterio[];
  ventanaFin: string;
  esTardia: boolean;
  incidenciaDetalle: Array<{
    id: string;
    submissionId: string;
    tipo: "blur" | "tab-hide";
    en: string;
  }>;
}

interface FilaResumen {
  id: string;
  assignmentId: string;
  assignmentTitulo: string;
  assignmentTipo: string;
  seccionId: string;
  alumnoId: string;
  alumnoNombre: string;
  alumnoEmail: string;
  codigo: string;
  entregadoEn: Date;
  notaManual: number | null;
  notaFinal: number | null;
  feedback: string | null;
  calificada: boolean;
  incidencias: number;
  detalleRubrica: Array<{ criterioId: string; nombre: string; puntaje: number; max: number }>;
}

const campos = `v.entrega_id as id,
  v.actividad_id as "assignmentId", v.actividad as "assignmentTitulo",
  v.tipo as "assignmentTipo", v.seccion_id as "seccionId",
  v.alumno_id as "alumnoId", u.nombre as "alumnoNombre", u.email as "alumnoEmail",
  e.codigo, v.entregado_en as "entregadoEn",
  v.nota_manual::float as "notaManual", v.nota_final::float as "notaFinal",
  c.feedback, (c.entrega_id is not null) as calificada,
  (select count(*)::int from incidencias_visibilidad i where i.entrega_id = e.id) as incidencias,
  coalesce((select json_agg(json_build_object(
      'criterioId', er.criterio_id::text, 'nombre', r.nombre,
      'puntaje', er.puntaje::float, 'max', r.max_puntos::float) order by r.orden)
    from entrega_rubrica er join rubrica_criterios r on r.id = er.criterio_id
    where er.entrega_id = e.id), '[]'::json) as "detalleRubrica"`;

const origen = `from entregas e
  join v_notas_entregas v on v.entrega_id = e.id
  join usuarios u on u.id = e.alumno_id
  left join calificaciones c on c.entrega_id = e.id`;

function dto(fila: FilaResumen): EntregaResumen {
  const detalle = fila.detalleRubrica ?? [];
  return {
    id: fila.id,
    assignmentId: fila.assignmentId,
    assignmentTitulo: fila.assignmentTitulo,
    assignmentTipo: fila.assignmentTipo,
    seccionId: fila.seccionId,
    alumnoId: fila.alumnoId,
    alumnoNombre: fila.alumnoNombre,
    alumnoEmail: fila.alumnoEmail,
    codigo: fila.codigo,
    entregadoEn: fila.entregadoEn.toISOString(),
    ...(fila.notaManual === null ? {} : { notaManual: fila.notaManual }),
    ...(fila.notaFinal === null ? {} : { notaFinal: fila.notaFinal }),
    ...(fila.feedback === null ? {} : { feedback: fila.feedback }),
    ...(detalle.length === 0 ? {} : { detalleRubrica: detalle }),
    calificada: fila.calificada,
    incidencias: fila.incidencias,
  };
}

export async function listarEntregas(pool: Pool, alumnoId: string): Promise<EntregaResumen[]> {
  const { rows } = await pool.query<FilaResumen>(
    `select ${campos} ${origen} where e.alumno_id = $1
      order by v.entregado_en desc, e.id desc`,
    [alumnoId],
  );
  return rows.map(dto);
}

export async function listarEntregasPorSeccion(
  pool: Pool,
  seccionId: string,
): Promise<EntregaResumen[]> {
  const { rows } = await pool.query<FilaResumen>(
    `select ${campos} ${origen} where v.seccion_id = $1
      order by v.entregado_en desc, e.id desc`,
    [seccionId],
  );
  return rows.map(dto);
}

async function detalle(db: Db, id: string): Promise<EntregaDetalle | null> {
  const { rows } = await db.query<FilaResumen>(`select ${campos} ${origen} where e.id = $1`, [id]);
  if (!rows[0]) return null;
  const resumen = dto(rows[0]);

  const actividad = await db.query<{ ventanaFin: Date; rubrica: Criterio[] }>(
    `select a.ventana_fin as "ventanaFin",
      coalesce((select json_agg(json_build_object(
          'id', r.id::text, 'nombre', r.nombre,
          'descripcion', coalesce(r.descripcion, ''), 'maxPuntos', r.max_puntos::float)
          order by r.orden)
        from rubrica_criterios r where r.actividad_id = a.id), '[]'::json) as rubrica
     from actividades a where a.id = $1`,
    [resumen.assignmentId],
  );
  const incidencias = await db.query<{
    id: string;
    submissionId: string;
    tipo: string;
    en: Date;
  }>(
    `select id::text as id, entrega_id::text as "submissionId", tipo, ocurrido_en as en
       from incidencias_visibilidad where entrega_id = $1
      order by ocurrido_en, id`,
    [id],
  );

  const ventanaFin = actividad.rows[0]?.ventanaFin ?? null;
  return {
    ...resumen,
    rubrica: actividad.rows[0]?.rubrica ?? [],
    ventanaFin: ventanaFin ? ventanaFin.toISOString() : "",
    esTardia: ventanaFin !== null && new Date(resumen.entregadoEn) > ventanaFin,
    incidenciaDetalle: incidencias.rows.map((fila) => ({
      id: fila.id,
      submissionId: fila.submissionId,
      tipo: fila.tipo === "tab_hide" ? "tab-hide" : "blur",
      en: fila.en.toISOString(),
    })),
  };
}

export function obtenerEntrega(pool: Pool, id: string): Promise<EntregaDetalle | null> {
  return detalle(pool, id);
}

function conflict(mensaje: string): AppError {
  return new AppError(409, "validacion", mensaje);
}

function invalido(mensaje: string): AppError {
  return new AppError(400, "validacion", mensaje);
}

async function transaction<T>(pool: Pool, action: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const resultado = await action(client);
    await client.query("COMMIT");
    return resultado;
  } catch (error) {
    await client.query("ROLLBACK");
    const codigo = (error as { code?: string }).code;
    if (codigo === "23505") throw conflict("La entrega ya existe para esa actividad.");
    if (codigo === "23514") throw conflict("La entrega o la calificación no cumplen las reglas de la actividad.");
    if (codigo === "23503") throw errores.noEncontrado("La actividad o el alumno de la entrega no existen.");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Bloquea la actividad antes de tocar entregas: serializa entregas simultáneas
 * de la misma actividad y evita que la ventana o el estado cambien a mitad de camino.
 */
async function lockActividad(
  client: PoolClient,
  actividadId: string,
): Promise<{ id: string; estado: string; seccionId: string; inicio: Date; fin: Date }> {
  const { rows } = await client.query<{
    id: string;
    estado: string;
    seccionId: string;
    inicio: Date;
    fin: Date;
  }>(
    `select id, estado, seccion_id as "seccionId",
       ventana_inicio as inicio, ventana_fin as fin
     from actividades where id = $1 for update`,
    [actividadId],
  );
  const actividad = rows[0];
  if (!actividad) throw errores.noEncontrado("La actividad no existe.");
  return actividad;
}

export async function registrarEntrega(
  pool: Pool,
  alumnoId: string,
  input: EntregaInput,
): Promise<EntregaDetalle> {
  return transaction(pool, async (client) => {
    const actividad = await lockActividad(client, input.assignmentId);

    const matricula = await client.query(
      `select 1 from matriculas where usuario_id = $1 and seccion_id = $2 and estado = 'activo'`,
      [alumnoId, actividad.seccionId],
    );
    if (!matricula.rowCount) {
      throw errores.noAutorizado("No estás matriculado en la sección de esa actividad.");
    }
    if (actividad.estado === "borrador") {
      throw invalido("La actividad todavía no está publicada.");
    }

    const ahora = new Date();
    if (ahora < actividad.inicio || ahora > actividad.fin) {
      throw conflict("La ventana de entrega de esta actividad está cerrada.");
    }

    const previa = await client.query<{ id: string }>(
      `select id from entregas where actividad_id = $1 and alumno_id = $2 for update`,
      [actividad.id, alumnoId],
    );

    let entregaId: string;
    if (previa.rows[0]) {
      entregaId = previa.rows[0].id;
      const calificada = await client.query("select 1 from calificaciones where entrega_id = $1", [
        entregaId,
      ]);
      if (calificada.rowCount) {
        throw conflict("La entrega ya fue calificada; no admite re-entrega.");
      }
      await client.query(`update entregas set codigo = $2, entregado_en = now() where id = $1`, [
        entregaId,
        input.codigo,
      ]);
      await client.query("delete from incidencias_visibilidad where entrega_id = $1", [entregaId]);
    } else {
      const { rows } = await client.query<{ id: string }>(
        `insert into entregas (actividad_id, alumno_id, codigo) values ($1, $2, $3) returning id`,
        [actividad.id, alumnoId, input.codigo],
      );
      entregaId = rows[0]!.id;
    }

    for (const incidencia of input.incidencias ?? []) {
      await client.query(
        `insert into incidencias_visibilidad (entrega_id, tipo, ocurrido_en) values ($1, $2, $3)`,
        [entregaId, incidencia.tipo === "blur" ? "blur" : "tab_hide", incidencia.en],
      );
    }

    return (await detalle(client, entregaId))!;
  });
}

export async function calificarEntrega(
  pool: Pool,
  entregaId: string,
  docenteId: string,
  nota: NotaInput,
): Promise<EntregaDetalle> {
  return transaction(pool, async (client) => {
    const base = await client.query<{ actividadId: string; seccionId: string }>(
      `select a.id as "actividadId", a.seccion_id as "seccionId"
         from entregas e join actividades a on a.id = e.actividad_id
        where e.id = $1`,
      [entregaId],
    );
    if (!base.rows[0]) throw errores.noEncontrado("La entrega no existe.");

    // Mismo orden de bloqueo que la entrega: actividad y después entrega.
    await lockActividad(client, base.rows[0].actividadId);
    await client.query("select id from entregas where id = $1 for update", [entregaId]);

    const seccion = await client.query(
      "select 1 from secciones where id = $1 and docente_id = $2 for key share",
      [base.rows[0].seccionId, docenteId],
    );
    if (!seccion.rowCount) throw errores.noEncontrado("La entrega no existe.");

    const criterios = await client.query<{ id: string; nombre: string; max: number }>(
      `select id::text as id, nombre, max_puntos::float as max
         from rubrica_criterios where actividad_id = $1 order by orden`,
      [base.rows[0].actividadId],
    );

    if (criterios.rows.length > 0) {
      const detalleNota = nota.detalleRubrica ?? [];
      const puntajes = new Map(detalleNota.map((fila) => [fila.criterioId, fila.puntaje]));
      const completa =
        puntajes.size === criterios.rows.length &&
        criterios.rows.every((criterio) => puntajes.has(criterio.id));
      if (!completa) throw invalido("Debes calificar todos los criterios de la rúbrica.");

      for (const criterio of criterios.rows) {
        const puntaje = puntajes.get(criterio.id)!;
        if (!Number.isFinite(puntaje) || puntaje < 0 || puntaje > criterio.max) {
          throw invalido(`El puntaje de "${criterio.nombre}" debe estar entre 0 y ${criterio.max}.`);
        }
      }

      // El trigger de calificaciones exige que el detalle exista antes de la nota.
      for (const criterio of criterios.rows) {
        await client.query(
          `insert into entrega_rubrica (entrega_id, criterio_id, puntaje) values ($1, $2, $3)
           on conflict (entrega_id, criterio_id) do update set puntaje = excluded.puntaje`,
          [entregaId, criterio.id, puntajes.get(criterio.id)],
        );
      }
      await client.query(
        `insert into calificaciones (entrega_id, nota_manual, feedback, calificada_por)
         values ($1, null, $2, $3)
         on conflict (entrega_id) do update
           set nota_manual = null, feedback = excluded.feedback,
               calificada_por = excluded.calificada_por, calificada_en = now()`,
        [entregaId, nota.feedback ?? null, docenteId],
      );
    } else {
      if (nota.notaManual === undefined) {
        throw invalido("Registra la nota de 0 a 20: esta actividad no tiene rúbrica.");
      }
      if (!Number.isFinite(nota.notaManual) || nota.notaManual < 0 || nota.notaManual > 20) {
        throw invalido("La nota debe estar entre 0 y 20.");
      }
      await client.query("delete from entrega_rubrica where entrega_id = $1", [entregaId]);
      await client.query(
        `insert into calificaciones (entrega_id, nota_manual, feedback, calificada_por)
         values ($1, $2, $3, $4)
         on conflict (entrega_id) do update
           set nota_manual = excluded.nota_manual, feedback = excluded.feedback,
               calificada_por = excluded.calificada_por, calificada_en = now()`,
        [entregaId, nota.notaManual, nota.feedback ?? null, docenteId],
      );
    }

    return (await detalle(client, entregaId))!;
  });
}
