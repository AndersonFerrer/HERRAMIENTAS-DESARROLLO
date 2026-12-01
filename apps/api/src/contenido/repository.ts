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

export interface NuevoMaterial {
  titulo: string;
  resumen?: string;
  cuerpo: string;
}

/**
 * Agrega un bloque al final de la sección. El `orden` se calcula dentro de la
 * transacción y la fila de `secciones` se bloquea primero: dos creaciones
 * simultáneas sobre la misma clase y sección se serializan y nunca compiten
 * por `UNIQUE (clase_id, seccion_id, orden)`. El mismo bloqueo comprueba que
 * la sección sea del docente. El bloque nace sin embedding, así que este
 * camino no llama al proveedor de vectores.
 */
export async function crearMaterial(
  pool: Pool,
  params: {
    claseId: string;
    seccionId: string;
    docenteId: string;
    input: NuevoMaterial;
  },
): Promise<BloqueMaterial> {
  const { claseId, seccionId, docenteId, input } = params;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rowCount: propias } = await client.query(
      `select id
         from secciones
        where id = $1
          and docente_id = $2
          for no key update`,
      [seccionId, docenteId],
    );
    if ((propias ?? 0) === 0) {
      throw errores.noAutorizado("Esa sección no es tuya.");
    }

    const { rowCount: clases } = await client.query(
      "select 1 from clases where id = $1",
      [claseId],
    );
    if ((clases ?? 0) === 0) throw errores.noEncontrado("La clase no existe.");

    const { rows: ordenes } = await client.query<{ orden: number }>(
      `select coalesce(max(orden), 0) + 1 as orden
         from materiales_clase
        where clase_id = $1
          and seccion_id = $2`,
      [claseId, seccionId],
    );

    const { rows } = await client.query<BloqueMaterial>(
      `insert into materiales_clase
         (clase_id, seccion_id, titulo, resumen, cuerpo, orden, actualizado_por)
       values ($1, $2, $3, $4, $5, $6, $7)
       returning ${CAMPOS_BLOQUE}`,
      [
        claseId,
        seccionId,
        input.titulo,
        input.resumen ?? "",
        input.cuerpo,
        ordenes[0]!.orden,
        docenteId,
      ],
    );

    const creado = rows[0];
    if (!creado) throw errores.interno();

    await client.query("COMMIT");
    return creado;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Elimina un bloque. Solo el docente dueño de su sección puede borrarlo; el id
 * de la clase y el del bloque deben coincidir.
 */
export async function eliminarMaterial(
  pool: Pool,
  params: {
    claseId: string;
    materialId: string;
    seccionesPermitidas: string[];
  },
): Promise<void> {
  const { claseId, materialId, seccionesPermitidas } = params;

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

  const { rowCount } = await pool.query(
    "delete from materiales_clase where id = $1 and clase_id = $2",
    [materialId, claseId],
  );
  if ((rowCount ?? 0) === 0) {
    throw errores.noEncontrado("El bloque de material no existe.");
  }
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
