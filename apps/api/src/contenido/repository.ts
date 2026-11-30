import type { Pool } from "pg";
import { errores } from "../errors.js";

export interface BloqueMaterial {
  id: string;
  titulo: string;
  resumen: string;
  cuerpo: string;
}

export interface ClaseContenido {
  id: string;
  week: number;
  titulo: string;
  secciones: BloqueMaterial[];
}

export interface SemanaContenido {
  numero: number;
  titulo: string;
  clases: ClaseContenido[];
}

interface FilaSemanaClase {
  numero: number;
  titulo: string;
  clase_id: string;
  clase_titulo: string;
}

interface FilaBloque extends BloqueMaterial {
  clase_id: string;
}

const CAMPOS_BLOQUE = "id, titulo, resumen, cuerpo";

/**
 * Índice de semanas con sus clases y los bloques de material de una sección.
 * Se consulta en dos viajes y se ensambla en memoria: 18 semanas x 2 clases.
 */
export async function listarSemanas(
  pool: Pool,
  seccionId: string,
): Promise<SemanaContenido[]> {
  const [{ rows: filas }, { rows: bloques }] = await Promise.all([
    pool.query<FilaSemanaClase>(
      `select s.numero, s.titulo, c.id as clase_id, c.titulo as clase_titulo
         from semanas s
         join clases c on c.semana_numero = s.numero
        order by s.numero, c.orden`,
    ),
    pool.query<FilaBloque>(
      `select ${CAMPOS_BLOQUE}, clase_id
         from materiales_clase
        where seccion_id = $1
        order by clase_id, orden`,
      [seccionId],
    ),
  ]);

  const porClase = new Map<string, BloqueMaterial[]>();
  for (const bloque of bloques) {
    const lista = porClase.get(bloque.clase_id);
    const limpio: BloqueMaterial = {
      id: bloque.id,
      titulo: bloque.titulo,
      resumen: bloque.resumen,
      cuerpo: bloque.cuerpo,
    };
    if (lista) lista.push(limpio);
    else porClase.set(bloque.clase_id, [limpio]);
  }

  const semanas: SemanaContenido[] = [];
  for (const fila of filas) {
    let semana = semanas[semanas.length - 1];
    if (!semana || semana.numero !== fila.numero) {
      semana = { numero: fila.numero, titulo: fila.titulo, clases: [] };
      semanas.push(semana);
    }
    semana.clases.push({
      id: fila.clase_id,
      week: fila.numero,
      titulo: fila.clase_titulo,
      secciones: porClase.get(fila.clase_id) ?? [],
    });
  }

  return semanas;
}

/** Clase con los bloques de una sola sección visible, en orden de lectura. */
export async function obtenerClase(
  pool: Pool,
  claseId: string,
  seccionId: string,
): Promise<ClaseContenido | null> {
  const { rows } = await pool.query<{
    id: string;
    week: number;
    titulo: string;
  }>(
    `select id, semana_numero as week, titulo
       from clases
      where id = $1`,
    [claseId],
  );
  const clase = rows[0];
  if (!clase) return null;

  const { rows: bloques } = await pool.query<BloqueMaterial>(
    `select ${CAMPOS_BLOQUE}
       from materiales_clase
      where clase_id = $1
        and seccion_id = $2
      order by orden`,
    [claseId, seccionId],
  );

  return { ...clase, secciones: bloques };
}

export interface PatchMaterial {
  titulo?: string;
  resumen?: string;
  cuerpo?: string;
}

/**
 * Actualiza un bloque de material. Solo el docente dueño de la sección del
 * bloque puede editarlo; el id de la clase y el del bloque deben coincidir.
 */
export async function actualizarMaterial(
  pool: Pool,
  params: {
    claseId: string;
    materialId: string;
    seccionesPermitidas: string[];
    docenteId: string;
    patch: PatchMaterial;
  },
): Promise<BloqueMaterial> {
  const { claseId, materialId, seccionesPermitidas, docenteId, patch } = params;

  const { rows: existentes } = await pool.query<{ seccion_id: string }>(
    `select seccion_id
       from materiales_clase
      where id = $1
        and clase_id = $2`,
    [materialId, claseId],
  );
  const existente = existentes[0];
  if (!existente) throw errores.noEncontrado("El bloque de material no existe.");

  if (!seccionesPermitidas.includes(existente.seccion_id)) {
    throw errores.noAutorizado(
      "Ese material pertenece a una sección que no dictas.",
    );
  }

  const { rows } = await pool.query<BloqueMaterial>(
    `update materiales_clase
        set titulo = coalesce($3, titulo),
            resumen = coalesce($4, resumen),
            cuerpo = coalesce($5, cuerpo),
            actualizado_por = $6,
            actualizado_en = now(),
            -- El vector describe el texto anterior: se invalida en la misma
            -- sentencia y sin llamar al proveedor. La recuperación lo re-embebe.
            embedding = null,
            embedding_modelo = null,
            embedding_actualizado_en = null
      where id = $1
        and clase_id = $2
      returning ${CAMPOS_BLOQUE}`,
    [
      materialId,
      claseId,
      patch.titulo ?? null,
      patch.resumen ?? null,
      patch.cuerpo ?? null,
      docenteId,
    ],
  );

  const actualizado = rows[0];
  if (!actualizado) throw errores.noEncontrado("El bloque de material no existe.");
  return actualizado;
}
