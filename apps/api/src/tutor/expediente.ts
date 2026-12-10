import type { Pool } from "pg";

export type TipoActividad = "practica" | "tarea" | "examen";

/** Estado de una práctica para el alumno de la sesión. */
export type EstadoPractica = "sin_entrega" | "entregada" | "calificada";

/**
 * Tope de filas por lista del expediente (S6): acota el prompt y su costo.
 * El resumen cuenta el total real, no lo que cabe en la lista.
 */
export const TOPE_EXPEDIENTE = 10;

/** Actividad visible sin entrega del alumno. */
export interface FilaPendiente {
  /** `actividades.id`: permite enlazar la actividad concreta desde una cita. */
  actividadId: string;
  titulo: string;
  tipo: TipoActividad;
  /** ISO 8601 de `actividades.ventana_fin`. */
  ventanaFin: string;
  /** `ventana_fin` ya pasó al momento de la consulta. */
  vencida: boolean;
}

/** Entrega propia del alumno, con su nota final si ya se calificó. */
export interface FilaNota {
  /** `actividades.id` de la entrega. */
  actividadId: string;
  titulo: string;
  tipo: TipoActividad;
  /** ISO 8601 de `entregas.entregado_en`. */
  entregadoEn: string;
  /** `v_notas_entregas.nota_final`: rúbrica o nota manual; `null` sin calificar. */
  notaFinal: number | null;
  /** true cuando `calificaciones.calificada_en` no es nulo. */
  revisada: boolean;
}

/** Actividad de tipo `practica` con el estado de entrega del alumno. */
export interface FilaPractica {
  /** `actividades.id` de la práctica. */
  actividadId: string;
  titulo: string;
  /** Vencimiento de la ventana (ISO 8601), igual que en `pendientes`. */
  ventanaFin: string;
  estado: EstadoPractica;
}

/** Contadores del expediente: totales reales, no las filas recortadas. */
export interface ResumenExpediente {
  pendientes: number;
  porCalificar: number;
  calificadas: number;
  practicas: number;
}

export interface Expediente {
  pendientes: FilaPendiente[];
  notas: FilaNota[];
  practicas: FilaPractica[];
  resumen: ResumenExpediente;
}

export interface ExpedienteParams {
  /** Usuario de la sesión: el expediente es siempre suyo, nunca de un id del payload. */
  usuarioId: string;
  /** Secciones visibles de la sesión (`seccionesDeSesion`). */
  secciones: string[];
}

interface FilaPendienteCruda {
  actividadId: string;
  titulo: string;
  tipo: TipoActividad;
  ventanaFin: Date;
  vencida: boolean;
  total: string;
}

interface FilaNotaCruda {
  actividadId: string;
  titulo: string;
  tipo: TipoActividad;
  entregadoEn: Date;
  notaFinal: number | null;
  revisada: boolean;
  porCalificar: string;
  calificadas: string;
}

interface FilaPracticaCruda {
  actividadId: string;
  titulo: string;
  ventanaFin: Date;
  estado: EstadoPractica;
  total: string;
}

/**
 * Expediente del alumno de la sesión para el prompt del tutor.
 *
 * Tres consultas acotadas y deterministas. Cada una filtra por el alumno de la
 * sesión (`alumno_id`/`usuario_id`) y por las secciones visibles que recibe de
 * `seccionesDeSesion`; ninguna puede leer filas de otro alumno. `count(*) over ()`
 * devuelve el total antes del `limit`, para que el resumen no mienta cuando la
 * lista se recorta.
 */
export async function construirExpediente(
  pool: Pool,
  { usuarioId, secciones }: ExpedienteParams,
): Promise<Expediente> {
  const [pendientes, notas, practicas] = await Promise.all([
    leerPendientes(pool, usuarioId, secciones),
    leerNotas(pool, usuarioId, secciones),
    leerPracticas(pool, usuarioId, secciones),
  ]);

  return {
    pendientes: pendientes.filas,
    notas: notas.filas,
    practicas: practicas.filas,
    resumen: {
      pendientes: pendientes.total,
      porCalificar: notas.porCalificar,
      calificadas: notas.calificadas,
      practicas: practicas.total,
    },
  };
}

function aEntero(valor: string | undefined): number {
  const numero = Number(valor ?? 0);
  return Number.isFinite(numero) ? numero : 0;
}

/**
 * Actividades visibles para el alumno (publicada o cerrada, nunca borrador) de
 * sus secciones que todavía no tienen entrega suya. Orden: vencimiento más
 * cercano primero, para que el tope deje lo más urgente.
 */
async function leerPendientes(
  pool: Pool,
  usuarioId: string,
  secciones: string[],
): Promise<{ filas: FilaPendiente[]; total: number }> {
  const { rows } = await pool.query<FilaPendienteCruda>(
    `select a.id as "actividadId", a.titulo, a.tipo,
            a.ventana_fin as "ventanaFin",
            (a.ventana_fin < now()) as vencida,
            count(*) over () as total
       from actividades a
      where a.seccion_id = any($2::bigint[])
        and a.estado in ('publicada', 'cerrada')
        and not exists (
          select 1 from entregas e
           where e.actividad_id = a.id
             and e.alumno_id = $1
        )
      order by a.ventana_fin asc, a.id asc
      limit $3`,
    [usuarioId, secciones, TOPE_EXPEDIENTE],
  );

  return {
    filas: rows.map((fila) => ({
      actividadId: fila.actividadId,
      titulo: fila.titulo,
      tipo: fila.tipo,
      ventanaFin: fila.ventanaFin.toISOString(),
      vencida: fila.vencida,
    })),
    total: aEntero(rows[0]?.total),
  };
}

/**
 * Entregas propias con su nota final (`v_notas_entregas`) y el total de
 * pendientes de calificar. Orden: entrega más reciente primero.
 */
async function leerNotas(
  pool: Pool,
  usuarioId: string,
  secciones: string[],
): Promise<{ filas: FilaNota[]; porCalificar: number; calificadas: number }> {
  const { rows } = await pool.query<FilaNotaCruda>(
    `select a.id as "actividadId", a.titulo, a.tipo,
            v.entregado_en as "entregadoEn",
            v.nota_final::float as "notaFinal",
            (v.calificada_en is not null) as revisada,
            count(*) filter (where v.calificada_en is null) over () as "porCalificar",
            count(*) filter (where v.calificada_en is not null) over () as calificadas
       from v_notas_entregas v
       join actividades a on a.id = v.actividad_id
      where v.alumno_id = $1
        and a.seccion_id = any($2::bigint[])
      order by v.entregado_en desc, v.entrega_id desc
      limit $3`,
    [usuarioId, secciones, TOPE_EXPEDIENTE],
  );

  return {
    filas: rows.map((fila) => ({
      actividadId: fila.actividadId,
      titulo: fila.titulo,
      tipo: fila.tipo,
      entregadoEn: fila.entregadoEn.toISOString(),
      notaFinal: fila.notaFinal === null ? null : Number(fila.notaFinal),
      revisada: fila.revisada,
    })),
    porCalificar: aEntero(rows[0]?.porCalificar),
    calificadas: aEntero(rows[0]?.calificadas),
  };
}

/**
 * Prácticas visibles de sus secciones con el estado de entrega del alumno:
 * `calificada` cuando hay calificación, `entregada` cuando solo hay entrega y
 * `sin_entrega` en el resto. Orden: vencimiento más cercano primero.
 */
async function leerPracticas(
  pool: Pool,
  usuarioId: string,
  secciones: string[],
): Promise<{ filas: FilaPractica[]; total: number }> {
  const { rows } = await pool.query<FilaPracticaCruda>(
    `select a.id as "actividadId", a.titulo,
            a.ventana_fin as "ventanaFin",
            case
              when c.entrega_id is not null then 'calificada'
              when e.id is not null then 'entregada'
              else 'sin_entrega'
            end as estado,
            count(*) over () as total
       from actividades a
       left join entregas e
              on e.actividad_id = a.id
             and e.alumno_id = $1
       left join calificaciones c on c.entrega_id = e.id
      where a.tipo = 'practica'
        and a.seccion_id = any($2::bigint[])
        and a.estado in ('publicada', 'cerrada')
      order by a.ventana_fin asc, a.id asc
      limit $3`,
    [usuarioId, secciones, TOPE_EXPEDIENTE],
  );

  return {
    filas: rows.map((fila) => ({
      actividadId: fila.actividadId,
      titulo: fila.titulo,
      ventanaFin: fila.ventanaFin.toISOString(),
      estado: fila.estado,
    })),
    total: aEntero(rows[0]?.total),
  };
}
