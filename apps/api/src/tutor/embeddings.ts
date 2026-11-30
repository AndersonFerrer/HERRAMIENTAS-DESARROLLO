import type { Pool } from "pg";
import { errores } from "../errors.js";
import {
  describirFallo,
  detalleError,
  sanearMensaje,
} from "./provider.js";

/**
 * Dimensión fija del vector. Debe coincidir exactamente con la columna
 * `embedding vector(1536)` de `db/migrations/0003_tutor_embeddings.sql`:
 * cambiar de modelo con otra dimensión exige migración y re-embebido.
 */
export const DIMENSIONES_EMBEDDING = 1536;

/** Modelo con el que se embebe cuando `OPENAI_EMBEDDING_MODEL` no está. */
export const MODELO_EMBEDDING_POR_DEFECTO = "text-embedding-3-small";

/**
 * Tope de materiales que la recuperación re-embebe por consulta (auto-curación
 * perezosa). El backfill completo no usa este tope.
 */
export const LIMITE_PENDIENTES = 10;

/**
 * Seam del proveedor de embeddings. La recuperación depende solo de esta
 * interfaz: los tests inyectan un doble y cambiar de proveedor es reemplazar
 * el módulo.
 */
export interface Embedder {
  embeber(textos: string[]): Promise<number[][]>;
  /**
   * Modelo que produce los vectores; se guarda en `embedding_modelo` para
   * detectar vectores de otro modelo. Si se omite, se asume el modelo por
   * defecto documentado.
   */
  readonly modelo?: string;
}

export interface OpenAIEmbedderOptions {
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
}

/** Texto que se embebe: el mismo que indexa el GIN léxico de la migración 0002. */
const TEXTO_EMBEBIBLE = "m.titulo || ' ' || m.resumen || ' ' || m.cuerpo";

/**
 * Implementación sobre `POST {OPENAI_BASE_URL}/embeddings` con `fetch` global:
 * sin SDK ni dependencias nuevas. `input` va como arreglo para gastar una sola
 * petición por lote y `AbortSignal.timeout` corta las esperas.
 *
 * La clave vive solo en la cabecera; cualquier error se sanea con las mismas
 * funciones que `provider.ts` (borra la clave y descarta las cabeceras). La
 * respuesta se valida antes de devolverla: cantidad, dimensión y finitud.
 */
export function crearEmbedderOpenAI(
  opciones: OpenAIEmbedderOptions,
): Embedder {
  const url = `${opciones.baseUrl.replace(/\/+$/, "")}/embeddings`;
  const { apiKey, model, timeoutMs } = opciones;
  const sanear = (texto: string): string => sanearMensaje(texto, apiKey);

  return {
    modelo: model,
    async embeber(textos) {
      if (textos.length === 0) return [];

      let respuesta: Response;
      try {
        respuesta = await fetch(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({ model, input: textos }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        throw errores.servicioNoDisponible(
          `No pudimos contactar al proveedor de embeddings (${sanear(describirFallo(error, apiKey))}). Revisa OPENAI_BASE_URL y OPENAI_TIMEOUT_MS.`,
        );
      }

      if (!respuesta.ok) {
        const detalle = sanear(await detalleError(respuesta, apiKey));
        throw errores.servicioNoDisponible(
          `El proveedor de embeddings respondió ${respuesta.status}${detalle ? ` (${detalle})` : ""}. Revisa OPENAI_API_KEY y OPENAI_EMBEDDING_MODEL.`,
        );
      }

      const vectores = await leerVectores(respuesta);
      validarVectores(vectores, textos.length);
      return vectores;
    },
  };
}

export interface PendientesOpciones {
  /** Acota los pendientes a una sección (la de la sesión del alumno). */
  seccionId?: string;
  /** Acota los pendientes a una clase concreta. */
  classId?: string;
  /** Tope de materiales por corrida; por defecto `LIMITE_PENDIENTES` (10). */
  limite?: number;
}

/**
 * Embebe y guarda los materiales pendientes: los que no tienen vector o cuyo
 * `embedding_modelo` no es el del embedder configurado. Se piden todos a una
 * sola llamada del proveedor y se escriben en un único UPDATE, así que la
 * corrida es idempotente: la siguiente ya los ve como actuales y devuelve 0.
 *
 * Devuelve cuántos materiales quedaron con vector.
 */
export async function embederPendientes(
  pool: Pool,
  embedder: Embedder,
  opciones: PendientesOpciones = {},
): Promise<number> {
  const modelo = modeloDeEmbedder(embedder);
  const limite = limiteDeCorrida(opciones.limite);

  const { rows } = await pool.query<{ id: string; texto: string }>(
    `select m.id, ${TEXTO_EMBEBIBLE} as texto
       from materiales_clase m
      where (m.embedding is null or m.embedding_modelo is distinct from $3)
        and ($1::bigint is null or m.seccion_id = $1)
        and ($2::bigint is null or m.clase_id = $2)
      order by m.seccion_id, m.clase_id, m.orden, m.id
      limit $4`,
    [opciones.seccionId ?? null, opciones.classId ?? null, modelo, limite],
  );
  if (rows.length === 0) return 0;

  const vectores = await embedder.embeber(rows.map((fila) => fila.texto));
  validarVectores(vectores, rows.length);

  const { rowCount } = await pool.query(
    `update materiales_clase m
        set embedding = p.vector::vector,
            embedding_modelo = $3,
            embedding_actualizado_en = now()
       from (
         select unnest($1::bigint[]) as id, unnest($2::text[]) as vector
       ) p
      where m.id = p.id`,
    [rows.map((fila) => fila.id), vectores.map(literalVector), modelo],
  );

  return rowCount ?? 0;
}

/** Modelo efectivo del embedder, con el default documentado si no lo declara. */
export function modeloDeEmbedder(embedder: Embedder): string {
  return embedder.modelo?.trim() || MODELO_EMBEDDING_POR_DEFECTO;
}

/**
 * Literal que pgvector acepta (`[0.1,0.2,...]`). Los valores por debajo de
 * 1e-6 se escriben como 0: son irrelevantes para el coseno y evitan enviar
 * notación científica al parser de `vector`.
 */
export function literalVector(vector: number[]): string {
  return `[${vector
    .map((valor) => (Math.abs(valor) < 1e-6 ? "0" : String(valor)))
    .join(",")}]`;
}

/**
 * Cantidad, dimensión y finitud antes de guardar nada: un vector corto o con
 * NaN haría fallar el UPDATE y, peor, dejaría el material a medias.
 */
function validarVectores(vectores: number[][], esperados: number): void {
  if (vectores.length !== esperados) {
    throw errores.servicioNoDisponible(
      `El proveedor de embeddings devolvió ${vectores.length} vectores para ${esperados} textos. Revisa OPENAI_EMBEDDING_MODEL.`,
    );
  }

  for (const [posicion, vector] of vectores.entries()) {
    if (vector.length !== DIMENSIONES_EMBEDDING) {
      throw errores.servicioNoDisponible(
        `El vector ${posicion + 1} tiene ${vector.length} dimensiones y se esperaban ${DIMENSIONES_EMBEDDING}. Revisa OPENAI_EMBEDDING_MODEL.`,
      );
    }
    if (!vector.every((valor) => Number.isFinite(valor))) {
      throw errores.servicioNoDisponible(
        `El vector ${posicion + 1} trae valores que no son números finitos. Revisa la respuesta de OPENAI_BASE_URL.`,
      );
    }
  }
}

function limiteDeCorrida(limite: number | undefined): number {
  if (limite === undefined) return LIMITE_PENDIENTES;
  return Number.isInteger(limite) && limite > 0 ? limite : LIMITE_PENDIENTES;
}

/** `{ data: [{ index, embedding }] }`, ordenado por `index` como pide la API. */
async function leerVectores(respuesta: Response): Promise<number[][]> {
  let datos: unknown;
  try {
    datos = await respuesta.json();
  } catch {
    throw errores.servicioNoDisponible(
      "El proveedor de embeddings respondió algo que no es JSON. Revisa OPENAI_BASE_URL.",
    );
  }

  const lista = (datos as { data?: unknown })?.data;
  if (!Array.isArray(lista)) {
    throw errores.servicioNoDisponible(
      "El proveedor de embeddings respondió sin la lista `data`. Revisa OPENAI_BASE_URL.",
    );
  }

  return lista
    .map((item, posicion) => {
      const indice =
        typeof (item as { index?: unknown })?.index === "number"
          ? (item as { index: number }).index
          : posicion;
      const embedding = (item as { embedding?: unknown })?.embedding;
      const vector = Array.isArray(embedding)
        ? embedding.map((valor) =>
            typeof valor === "number" ? valor : Number.NaN,
          )
        : [];
      return { indice, vector };
    })
    .sort((a, b) => a.indice - b.indice)
    .map((entrada) => entrada.vector);
}
