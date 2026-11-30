import type { Pool } from "pg";

/** Tope de materiales enviados al proveedor y de citas devueltas. */
export const LIMITE_MATERIALES = 3;

export interface MaterialRecuperado {
  materialId: string;
  claseId: string;
  /** Número de semana (1–18). */
  semana: number;
  /** Orden de la clase dentro de la semana; compone la etiqueta. */
  claseOrden: number;
  titulo: string;
  texto: string;
  etiqueta: string;
}

export interface Recuperacion {
  materiales: MaterialRecuperado[];
  /** true cuando la búsqueda léxica no encontró coincidencias en la sección. */
  sinCoincidencia: boolean;
}

/** Cita tal como la devuelve `POST /tutor/ask` y se guarda en `citas_tutor`. */
export interface CitaTutor {
  week: number;
  classId: string;
  /** Título del bloque de material citado. */
  seccion: string;
  etiqueta: string;
}

interface FilaMaterial {
  materialId: string;
  claseId: string;
  semana: number;
  claseOrden: number;
  titulo: string;
  resumen: string;
  cuerpo: string;
}

/**
 * Expresión indexada por `db/migrations/0002_tutor_busqueda.sql`. Debe coincidir
 * carácter por carácter con la del índice GIN o PostgreSQL no lo usará.
 */
const TEXTO_BUSCABLE = "m.titulo || ' ' || m.resumen || ' ' || m.cuerpo";

const CAMPOS = `m.id as "materialId", m.clase_id as "claseId",
  c.semana_numero as "semana", c.orden as "claseOrden",
  m.titulo, m.resumen, m.cuerpo`;

function aMaterial(fila: FilaMaterial): MaterialRecuperado {
  return {
    materialId: fila.materialId,
    claseId: fila.claseId,
    semana: fila.semana,
    claseOrden: fila.claseOrden,
    titulo: fila.titulo,
    texto: `${fila.titulo}\n${fila.resumen}\n${fila.cuerpo}`,
    etiqueta: `S${fila.semana}-C${fila.claseOrden}`,
  };
}

/**
 * Búsqueda de texto completo en español acotada por sección (y por clase, si
 * viene). El tsquery es el **OR** de los lexemas de la pregunta: con
 * `plainto_tsquery` (AND) una sola palabra que el material no usa — «usan» en
 * «¿cómo se declaran y usan las variables?» — anulaba toda la búsqueda y el
 * tutor caía al fallback aunque la semana 4 tuviera el tema. `ts_rank`
 * descendente y tope 3.
 *
 * Si ningún lexema aparece en la sección devuelve los primeros materiales en
 * orden de lectura y lo señala con `sinCoincidencia`, para que la respuesta no
 * aparente una fuente que no existe.
 */
export async function recuperarMateriales(
  pool: Pool,
  params: { seccionId: string; pregunta: string; classId?: string },
): Promise<Recuperacion> {
  const { seccionId, pregunta } = params;
  const claseId = params.classId ?? null;

  const { rows } = await pool.query<FilaMaterial>(
    `with consulta as (
       select coalesce(
         (select string_agg(lexema, ' | ')::tsquery
            from unnest(tsvector_to_array(to_tsvector('spanish', $3))) as lexema),
         ''::tsquery
       ) as q
     ), candidatos as (
       select ${CAMPOS}, to_tsvector('spanish', ${TEXTO_BUSCABLE}) as documento
         from materiales_clase m
         join clases c on c.id = m.clase_id
        where m.seccion_id = $1
          and ($2::bigint is null or m.clase_id = $2)
     )
     select "materialId", "claseId", semana, "claseOrden", titulo, resumen, cuerpo
       from candidatos, consulta
      where consulta.q <> ''::tsquery
        and documento @@ consulta.q
      order by ts_rank(documento, consulta.q) desc,
               "semana", "claseOrden", "materialId"
      limit $4`,
    [seccionId, claseId, pregunta, LIMITE_MATERIALES],
  );

  if (rows.length > 0) {
    return { materiales: rows.map(aMaterial), sinCoincidencia: false };
  }

  const { rows: primeros } = await pool.query<FilaMaterial>(
    `select ${CAMPOS}
       from materiales_clase m
       join clases c on c.id = m.clase_id
      where m.seccion_id = $1
        and ($2::bigint is null or m.clase_id = $2)
      order by c.semana_numero, c.orden, m.orden, m.id
      limit $3`,
    [seccionId, claseId, LIMITE_MATERIALES],
  );

  return { materiales: primeros.map(aMaterial), sinCoincidencia: true };
}

/**
 * `classId` solo vale si esa clase tiene material en la sección de la sesión;
 * si no, la consulta es sobre una clase que la sesión no puede leer.
 */
export async function claseTieneMaterial(
  pool: Pool,
  params: { claseId: string; seccionId: string },
): Promise<boolean> {
  const { rowCount } = await pool.query(
    `select 1
       from materiales_clase
      where clase_id = $1
        and seccion_id = $2
      limit 1`,
    [params.claseId, params.seccionId],
  );
  return (rowCount ?? 0) > 0;
}

/**
 * Citas de la respuesta: los materiales realmente enviados como contexto, en el
 * mismo orden de relevancia. Se agrupa por clase porque `citas_tutor` tiene
 * `UNIQUE (consulta_id, semana_numero, clase_id, seccion_id)` y dos bloques de
 * la misma clase comparten etiqueta `S<semana>-C<orden>`.
 */
export function citasDe(materiales: MaterialRecuperado[]): CitaTutor[] {
  const vistas = new Set<string>();
  const citas: CitaTutor[] = [];

  for (const material of materiales) {
    const fuente = `${material.semana}-${material.claseId}`;
    if (vistas.has(fuente)) continue;
    vistas.add(fuente);
    citas.push({
      week: material.semana,
      classId: material.claseId,
      seccion: material.titulo,
      etiqueta: material.etiqueta,
    });
    if (citas.length === LIMITE_MATERIALES) break;
  }

  return citas;
}
