import type { Pool } from "pg";
import {
  DIMENSIONES_EMBEDDING,
  LIMITE_PENDIENTES,
  embederPendientes,
  literalVector,
  modeloDeEmbedder,
  type Embedder,
} from "./embeddings.js";

/** Tope de materiales enviados al proveedor y de citas devueltas. */
export const LIMITE_MATERIALES = 3;

/** Candidatos por lista antes de fusionar: da profundidad al camino vectorial. */
export const LIMITE_CANDIDATOS = 20;

/** Constante de Reciprocal Rank Fusion; 60 es el valor habitual. */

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
  /**
   * true solo cuando ni el léxico ni el vector encontraron fuentes en la
   * sección; en ese caso se devuelven los primeros materiales de lectura.
   */
  sinCoincidencia: boolean;
}

export interface RecuperacionParams {
  seccionId: string;
  pregunta: string;
  classId?: string;
  /**
   * Si viene, la recuperación es híbrida (léxico + vectores). Sin él, la
   * consulta es exactamente la búsqueda léxica de siempre.
   */
  embedder?: Embedder;
}

/** Cita tal como la devuelve `POST /tutor/ask` y se guarda en `citas_tutor`. */
export interface CitaTutor {
  tipo: "clase";
  week: number;
  classId: string;
  /** Título del bloque de material citado. */
  seccion: string;
  etiqueta: string;
  href: string;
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

/** Documento tsvector que evalúan el filtro y `ts_rank`. */
const DOCUMENTO = `to_tsvector('spanish', ${TEXTO_BUSCABLE})`;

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
 * Recuperación del tutor para una sección. El camino léxico es el de siempre
 * (OR de lexemas, `ts_rank`, índice GIN, tope 3). Si llega un `embedder`, se
 * suma el camino vectorial y las dos listas se fusionan con Reciprocal Rank
 * Fusion: los términos exactos del curso siguen ganando por léxico y las
 * paráfrasis entran por el vector.
 *
 * Los embeddings nunca rompen la consulta. Si el embedder falla, la pregunta no
 * se puede embeber o el material todavía no tiene vector, la respuesta es la
 * léxica de siempre; `sinCoincidencia` solo queda en true cuando ninguna de las
 * dos listas produjo una fuente y se devuelve el fallback de lectura.
 */
export async function recuperarMateriales(
  pool: Pool,
  params: RecuperacionParams,
): Promise<Recuperacion> {
  const claseId = params.classId ?? null;
  const embedder = params.embedder;

  const lexicos = await buscarLexico(pool, {
    seccionId: params.seccionId,
    claseId,
    pregunta: params.pregunta,
    limite: embedder ? LIMITE_CANDIDATOS : LIMITE_MATERIALES,
  });

  if (!embedder) {
    return resolverLexico(pool, lexicos, params.seccionId, claseId);
  }

  let vectoriales: MaterialRecuperado[] = [];
  try {
    vectoriales = await buscarVectorial(pool, {
      seccionId: params.seccionId,
      claseId,
      pregunta: params.pregunta,
      embedder,
    });
  } catch {
    // Cualquier fallo del camino vectorial (red, cuota, columna ausente) deja
    // la respuesta en manos del léxico y no produce un 500.
    vectoriales = [];
  }

  if (vectoriales.length === 0) {
    return resolverLexico(pool, lexicos, params.seccionId, claseId);
  }

  return {
    materiales: fusionarRankings(lexicos, vectoriales, LIMITE_MATERIALES),
    sinCoincidencia: false,
  };
}

/**
 * Búsqueda de texto completo en español acotada por sección (y por clase, si
 * viene). El tsquery es el **OR** de los lexemas de la pregunta: con
 * `plainto_tsquery` (AND) una sola palabra que el material no usa — «usan» en
 * «¿cómo se declaran y usan las variables?» — anulaba toda la búsqueda y el
 * tutor caía al fallback aunque la semana 4 tuviera el tema. `ts_rank`
 * descendente.
 *
 * `limite` es el tope de la lista: 3 en el camino léxico puro y 20 cuando se
 * fusiona con el vectorial, para que el vector tenga con qué completar.
 */
async function buscarLexico(
  pool: Pool,
  params: {
    seccionId: string;
    claseId: string | null;
    pregunta: string;
    limite: number;
  },
): Promise<MaterialRecuperado[]> {
  const tsquery = await construirTsquery(pool, params.pregunta);
  if (tsquery === null) return [];

  const { rows } = await pool.query<FilaMaterial>(
    `select ${CAMPOS}
       from materiales_clase m
       join clases c on c.id = m.clase_id
      where m.seccion_id = $1
        and ($2::bigint is null or m.clase_id = $2)
        and ${DOCUMENTO} @@ $3::tsquery
      order by ts_rank(${DOCUMENTO}, $3::tsquery) desc,
               c.semana_numero, c.orden, m.id
      limit $4`,
    [params.seccionId, params.claseId, tsquery, params.limite],
  );

  return rows.map(aMaterial);
}

/**
 * OR de los lexemas de la pregunta, ya como texto de tsquery (o `null` si la
 * pregunta solo tiene stopwords). Antes el tsquery se armaba dentro del SELECT
 * como subconsulta: PostgreSQL lo evaluaba una vez (InitPlan) y `@@` quedaba
 * como filtro, así que el índice GIN no podía usarse. Con el tsquery como
 * parámetro el GIN sí entra al plan (`Bitmap Index Scan`, o `BitmapAnd` con
 * `idx_materiales_seccion` cuando el planificador lo prefiere). Los lexemas y
 * el ranking son los mismos.
 */
async function construirTsquery(
  pool: Pool,
  pregunta: string,
): Promise<string | null> {
  const { rows } = await pool.query<{ q: string | null }>(
    `select (select string_agg(lexema, ' | ')
               from unnest(tsvector_to_array(to_tsvector('spanish', $1))) as lexema) as q`,
    [pregunta],
  );

  const q = rows[0]?.q;
  return q === undefined || q === null || q.length === 0 ? null : q;
}

/**
 * Camino vectorial: primero intenta la auto-curación (re-embebe hasta diez
 * pendientes de la sección) y después ordena por distancia coseno contra el
 * vector de la pregunta. Solo participan materiales con vector del modelo
 * configurado: un material sin embedding no aporta similitud inventada.
 *
 * Un fallo del proveedor devuelve una lista vacía; el llamador degrada al
 * léxico. Si el material no tiene vector todavía, el índice parcial simplemente
 * no lo devuelve.
 */
async function buscarVectorial(
  pool: Pool,
  params: {
    seccionId: string;
    claseId: string | null;
    pregunta: string;
    embedder: Embedder;
  },
): Promise<MaterialRecuperado[]> {
  try {
    await embederPendientes(pool, params.embedder, {
      seccionId: params.seccionId,
      ...(params.claseId === null ? {} : { classId: params.claseId }),
      limite: LIMITE_PENDIENTES,
    });
  } catch {
    // Sin cuota, sin red o con el proveedor caído se sigue con lo ya embebido.
  }

  const [vector] = await params.embedder.embeber([params.pregunta]);
  if (!vector || vector.length !== DIMENSIONES_EMBEDDING) return [];

  const { rows } = await pool.query<FilaMaterial>(
    `select ${CAMPOS}
       from materiales_clase m
       join clases c on c.id = m.clase_id
      where m.seccion_id = $1
        and ($2::bigint is null or m.clase_id = $2)
        and m.embedding is not null
        and m.embedding_modelo = $5
      order by m.embedding <=> $3::vector
      limit $4`,
    [
      params.seccionId,
      params.claseId,
      literalVector(vector),
      LIMITE_CANDIDATOS,
      modeloDeEmbedder(params.embedder),
    ],
  );

  return rows.map(aMaterial);
}

/** Léxico puro: tope 3 y, si no hubo ni un acierto, los primeros de lectura. */
async function resolverLexico(
  pool: Pool,
  lexicos: MaterialRecuperado[],
  seccionId: string,
  claseId: string | null,
): Promise<Recuperacion> {
  if (lexicos.length > 0) {
    return {
      materiales: lexicos.slice(0, LIMITE_MATERIALES),
      sinCoincidencia: false,
    };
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
 * Reciprocal Rank Fusion (k=60): cada lista aporta 1/(k + posición) a cada
 * material y se ordena por esa suma. Un material que aparece en las dos listas
 * sube; el empate se resuelve en orden de lectura para que la respuesta sea
 * estable entre llamadas.
 */
/**
 * Fusión: primero lo léxico, después lo vectorial.
 *
 * Con RRF puro los dos rankings empataban en posiciones iguales y el desempate
 * caía en el orden del sílabo, así que un vecino vectorial podía desplazar una
 * coincidencia léxica exacta (defecto verificado: 3 aciertos exactos dejaban 1).
 * Esta fusión cumple S1: los términos del curso mandan y el vector completa los
 * huecos y rescata la consulta cuando el léxico no encuentra nada.
 */
function fusionarRankings(
  lexicos: MaterialRecuperado[],
  vectoriales: MaterialRecuperado[],
  tope: number,
): MaterialRecuperado[] {
  const vistos = new Set<string>();
  const fusionados: MaterialRecuperado[] = [];

  for (const material of [...lexicos, ...vectoriales]) {
    if (vistos.has(material.materialId)) continue;
    vistos.add(material.materialId);
    fusionados.push(material);
    if (fusionados.length === tope) break;
  }

  return fusionados;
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
      tipo: "clase",
      week: material.semana,
      classId: material.claseId,
      seccion: material.titulo,
      etiqueta: material.etiqueta,
      href: `/estudio/clase/${material.claseId}`,
    });
    if (citas.length === LIMITE_MATERIALES) break;
  }

  return citas;
}
