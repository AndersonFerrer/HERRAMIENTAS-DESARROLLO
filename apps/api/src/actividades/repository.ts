import type { Pool, PoolClient } from "pg";
import { AppError, errores } from "../errors.js";
import { parsear } from "../validacion.js";
import { activitySchema, type ActivityInput, type ActivityPatch } from "./schema.js";

type Db = Pick<PoolClient, "query">;
interface Criterion { id: string; nombre: string; descripcion?: string; maxPuntos: number }
export interface Activity {
  id: string; tipo: ActivityInput["tipo"]; estado: ActivityInput["estado"];
  titulo: string; seccionId: string; instrucciones: string;
  ventanaInicio: string; ventanaFin: string; duracionMin?: number;
  rubrica: Criterion[];
}
interface Row extends Omit<Activity, "ventanaInicio" | "ventanaFin" | "duracionMin"> {
  ventanaInicio: Date; ventanaFin: Date; duracionMin: number | null;
}
const fields = `a.id, a.tipo, a.estado, a.titulo, a.seccion_id as "seccionId",
  a.instrucciones, a.ventana_inicio as "ventanaInicio", a.ventana_fin as "ventanaFin",
  a.duracion_min as "duracionMin",
  coalesce((select json_agg(json_build_object('id', r.id::text, 'nombre', r.nombre,
    'descripcion', coalesce(r.descripcion, ''), 'maxPuntos', r.max_puntos) order by r.orden)
    from rubrica_criterios r where r.actividad_id = a.id), '[]'::json) as rubrica`;
function dto(row: Row): Activity {
  const { duracionMin, ...rest } = row;
  return { ...rest, ventanaInicio: row.ventanaInicio.toISOString(), ventanaFin: row.ventanaFin.toISOString(),
    ...(duracionMin === null ? {} : { duracionMin }) };
}
export async function listActivities(pool: Pool, sections: string[], student: boolean): Promise<Activity[]> {
  const { rows } = await pool.query<Row>(
    `select ${fields} from actividades a where a.seccion_id = any($1::bigint[])
      and (not $2::boolean or a.estado in ('publicada','cerrada'))
      order by a.ventana_inicio desc, a.id desc`, [sections, student],
  );
  return rows.map(dto);
}
export async function getActivity(db: Db, id: string): Promise<Activity | null> {
  const { rows } = await db.query<Row>(`select ${fields} from actividades a where a.id = $1`, [id]);
  return rows[0] ? dto(rows[0]) : null;
}
function conflict(message: string): AppError { return new AppError(409, "validacion", message); }
async function transaction<T>(pool: Pool, action: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await action(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    const code = (error as { code?: string }).code;
    if (code === "23503") throw conflict("La actividad o su rúbrica tienen registros relacionados y no se pueden eliminar.");
    if (code === "23505" || code === "23514") throw errores.validacion();
    throw error;
  } finally { client.release(); }
}
async function lockActivity(client: PoolClient, id: string, sections: string[]): Promise<Activity> {
  const { rowCount } = await client.query(
    "select id from actividades where id=$1 and seccion_id=any($2::bigint[]) for update", [id, sections],
  );
  if (!rowCount) throw errores.noEncontrado();
  return (await getActivity(client, id))!;
}
async function lockSection(client: PoolClient, id: string, teacherId: string): Promise<void> {
  const { rowCount } = await client.query(
    "select id from secciones where id=$1 and docente_id=$2 for key share", [id, teacherId],
  );
  if (!rowCount) throw errores.noAutorizado();
}
async function insertRubric(client: PoolClient, id: string, rubric: ActivityInput["rubrica"]): Promise<void> {
  for (const [index, criterion] of rubric.entries()) {
    await client.query(
      `insert into rubrica_criterios (actividad_id,nombre,descripcion,max_puntos,orden) values ($1,$2,$3,$4,$5)`,
      [id, criterion.nombre, criterion.descripcion ?? "", criterion.maxPuntos, index + 1],
    );
  }
}
async function insertActivity(client: PoolClient, teacherId: string, input: ActivityInput): Promise<Activity> {
  await lockSection(client, input.seccionId, teacherId);
  const { rows } = await client.query<{id: string}>(
    `insert into actividades (tipo,estado,titulo,seccion_id,instrucciones,ventana_inicio,ventana_fin,duracion_min,creado_por)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [input.tipo,input.estado,input.titulo,input.seccionId,input.instrucciones,input.ventanaInicio,input.ventanaFin,input.duracionMin ?? null,teacherId],
  );
  const id = rows[0]!.id;
  await insertRubric(client, id, input.rubrica);
  return (await getActivity(client, id))!;
}
export async function createActivity(pool: Pool, teacherId: string, input: ActivityInput): Promise<Activity> {
  return transaction(pool, (client) => insertActivity(client, teacherId, input));
}
function sameRubric(before: Criterion[], after: ActivityInput["rubrica"]): boolean {
  return before.length === after.length && before.every((item, index) => {
    const next = after[index]!;
    return (!next.id || next.id === item.id) && next.nombre === item.nombre &&
      (next.descripcion ?? "") === (item.descripcion ?? "") && next.maxPuntos === item.maxPuntos;
  });
}
export async function updateActivity(pool: Pool, id: string, teacherId: string, sections: string[], patch: ActivityPatch): Promise<Activity> {
  return transaction(pool, async (client) => {
    const current = await lockActivity(client, id, sections);
    const input = parsear(activitySchema, { ...current, ...patch });
    await lockSection(client, input.seccionId, teacherId);
    if (input.seccionId !== current.seccionId) {
      const { rowCount } = await client.query("select 1 from entregas where actividad_id=$1 limit 1", [id]);
      if (rowCount) throw conflict("No se puede mover una actividad que ya tiene entregas.");
    }
    if (patch.rubrica !== undefined && !sameRubric(current.rubrica, input.rubrica)) {
      const { rowCount } = await client.query(
        "select 1 from entrega_rubrica e join rubrica_criterios r on r.id=e.criterio_id where r.actividad_id=$1 limit 1", [id],
      );
      if (rowCount) throw conflict("No se puede cambiar una rúbrica que ya se utilizó para calificar.");
      await client.query("delete from rubrica_criterios where actividad_id=$1", [id]);
      await insertRubric(client, id, input.rubrica);
    }
    await client.query(
      `update actividades set tipo=$2,estado=$3,titulo=$4,seccion_id=$5,instrucciones=$6,
       ventana_inicio=$7,ventana_fin=$8,duracion_min=$9,actualizado_en=now() where id=$1`,
      [id,input.tipo,input.estado,input.titulo,input.seccionId,input.instrucciones,input.ventanaInicio,input.ventanaFin,input.duracionMin ?? null],
    );
    return (await getActivity(client, id))!;
  });
}
export async function copyActivity(pool: Pool, id: string, teacherId: string, sections: string[], destination: string): Promise<Activity> {
  return transaction(pool, async (client) => {
    const current = await lockActivity(client, id, sections);
    const input = parsear(activitySchema, { ...current, titulo: current.titulo.slice(0, 152) + " (copia)", estado: "borrador", seccionId: destination });
    return insertActivity(client, teacherId, input);
  });
}
export async function deleteActivity(pool: Pool, id: string, sections: string[]): Promise<void> {
  return transaction(pool, async (client) => {
    await lockActivity(client, id, sections);
    const { rowCount } = await client.query("select 1 from entregas where actividad_id=$1 limit 1", [id]);
    if (rowCount) throw conflict("No se puede eliminar una actividad que ya tiene entregas.");
    await client.query("delete from actividades where id=$1", [id]);
  });
}
