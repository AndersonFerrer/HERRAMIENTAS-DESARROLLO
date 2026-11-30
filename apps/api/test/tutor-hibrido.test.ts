import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { actualizarMaterial } from "../src/contenido/repository.js";
import {
  DIMENSIONES_EMBEDDING,
  embederPendientes,
  type Embedder,
} from "../src/tutor/embeddings.js";
import type { TutorPrompt, TutorProvider } from "../src/tutor/provider.js";
import {
  LIMITE_MATERIALES,
  recuperarMateriales,
} from "../src/tutor/retrieval.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

const DB = "algo_plataforma_tutor_hibrido_test";
const COOKIE = "algo_session";
const SECCION_A = "1";
const SECCION_B = "2";
/** Modelo ficticio: el embedder de prueba nunca habla con el proveedor. */
const MODELO_FALSO = "embedding-de-prueba-1536";
/** Sin un solo lexema del seed: únicamente el camino vectorial la resuelve. */
const PREGUNTA_SEMANTICA = "¿Cuál es el apodo de un casillero de memoria?";
const PREGUNTA_LEXICA = "¿cómo se declaran y usan las variables?";

let pool: Pool;
let app: FastifyInstance;
let claseEdicion: string;
let materialEdicion: string;
let claseBackfill: string;
let claseLote: string;

const llamadas: TutorPrompt[] = [];

const proveedorFalso: TutorProvider = {
  async responder(prompt) {
    llamadas.push(prompt);
    return `Respuesta de prueba para: ${prompt.pregunta}`;
  },
};

/** Embedder que siempre falla: el tutor debe degradar, nunca romper. */
const embedderQueFalla: Embedder = {
  modelo: MODELO_FALSO,
  async embeber() {
    throw new Error("proveedor de embeddings caído");
  },
};

const CONCEPTOS: Array<{ dimension: number; patron: RegExp }> = [
  { dimension: 0, patron: /variable|declar|asign|casiller|apodo|memori/i },
  { dimension: 1, patron: /condicional|decisi|sino\b/i },
  { dimension: 2, patron: /repeti|bucle|mientras|contador/i },
  { dimension: 3, patron: /promedio|nota|evaluaci/i },
];
/** Dimensión reservada para el texto que no toca ningún concepto. */
const SIN_CONCEPTO = 4;

function vectorDeterminista(texto: string): number[] {
  const vector = new Array<number>(DIMENSIONES_EMBEDDING).fill(0);
  let alguno = false;
  for (const { dimension, patron } of CONCEPTOS) {
    if (!patron.test(texto)) continue;
    vector[dimension] = 1;
    alguno = true;
  }
  if (!alguno) vector[SIN_CONCEPTO] = 1;
  return vector;
}

/**
 * Embedder falso con dos ejes: el texto se proyecta sobre la dimensión del
 * concepto que menciona. Pregunta y material de la semana 4 comparten eje, así
 * que la distancia coseno es 0 sin que exista una sola palabra en común.
 */
function embedderConceptual(modelo = MODELO_FALSO): Embedder {
  return {
    modelo,
    async embeber(textos) {
      return textos.map(vectorDeterminista);
    },
  };
}

/** Todos los textos al mismo eje: sirve para poblar una sección con vectores. */
function embedderFijado(dimension: number, modelo = MODELO_FALSO): Embedder {
  return {
    modelo,
    async embeber(textos) {
      return textos.map(() => {
        const vector = new Array<number>(DIMENSIONES_EMBEDDING).fill(0);
        vector[dimension] = 1;
        return vector;
      });
    },
  };
}

function vectorLiteral(valor: number, dimension: number): string {
  const vector = new Array<number>(DIMENSIONES_EMBEDDING).fill(0);
  vector[dimension] = valor;
  return `[${vector.join(",")}]`;
}

async function crearClase(
  semana: number,
  orden: number,
  titulo: string,
): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into clases (semana_numero, titulo, orden)
     values ($1, $2, $3)
     returning id`,
    [semana, titulo, orden],
  );
  const id = rows[0]?.id;
  assert.ok(id, "clase de fixture creada");
  return id;
}

async function crearMaterial(
  claseId: string,
  seccionId: string,
  orden: number,
  titulo: string,
  cuerpo: string,
): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into materiales_clase
       (clase_id, seccion_id, titulo, resumen, cuerpo, orden, actualizado_por)
     values ($1, $2, $3, $4, $5, $6, 1)
     returning id`,
    [claseId, seccionId, titulo, `Resumen de ${titulo}.`, cuerpo, orden],
  );
  const id = rows[0]?.id;
  assert.ok(id, "material de fixture creado");
  return id;
}

function cookieFrom(headers: Record<string, unknown>): string | undefined {
  const raw = headers["set-cookie"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return undefined;
  return value.match(new RegExp(`${COOKIE}=([^;]+)`))?.[1];
}

async function sesion(
  instancia: FastifyInstance,
  email: string,
): Promise<string> {
  const res = await instancia.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email, password: "utp1234" },
  });
  assert.equal(res.statusCode, 200, `login de ${email}`);
  const cookie = cookieFrom(res.headers);
  assert.ok(cookie, `cookie de sesión para ${email}`);
  return cookie;
}

function preguntar(
  instancia: FastifyInstance,
  cookie: string,
  payload: unknown,
) {
  return instancia.inject({
    method: "POST",
    url: "/tutor/ask",
    cookies: { [COOKIE]: cookie },
    payload,
  });
}

/** Ids de material que la sección puede ver; el camino vectorial no sale de ahí. */
async function materialesDeSeccion(seccionId: string): Promise<Set<string>> {
  const { rows } = await pool.query<{ id: string }>(
    "select id from materiales_clase where seccion_id = $1",
    [seccionId],
  );
  return new Set(rows.map((fila) => fila.id));
}

before(async () => {
  pool = await resetTestDatabase(DB);

  // Fixture de edición: el bloque se embebe, se edita y su vector debe quedar nulo.
  claseEdicion = await crearClase(4, 91, "Fixture — edición de material");
  materialEdicion = await crearMaterial(
    claseEdicion,
    SECCION_A,
    1,
    "Qué estudiar",
    "Una variable es un espacio con nombre que guarda un valor durante la ejecución.",
  );

  // Fixture de backfill: dos pendientes reales y uno con vector de otro modelo.
  claseBackfill = await crearClase(9, 92, "Fixture — backfill de embeddings");
  const pendienteUno = await crearMaterial(
    claseBackfill,
    SECCION_B,
    1,
    "Bloque uno",
    "Texto del bloque uno sobre variables y asignación.",
  );
  await crearMaterial(
    claseBackfill,
    SECCION_B,
    2,
    "Bloque dos",
    "Texto del bloque dos sobre condicionales.",
  );
  await crearMaterial(
    claseBackfill,
    SECCION_B,
    3,
    "Bloque tres",
    "Texto del bloque tres sobre bucles.",
  );
  await pool.query(
    `update materiales_clase
        set embedding = $1::vector,
            embedding_modelo = 'modelo-anterior',
            embedding_actualizado_en = now()
      where id = $2`,
    [vectorLiteral(1, 0), pendienteUno],
  );

  // Fixture de tope: doce bloques pendientes en una sola clase.
  claseLote = await crearClase(10, 93, "Fixture — lote de doce bloques");
  for (let orden = 1; orden <= 12; orden += 1) {
    await crearMaterial(
      claseLote,
      SECCION_B,
      orden,
      `Bloque ${orden}`,
      `Contenido del bloque ${orden} del lote de prueba.`,
    );
  }

  app = await buildServer({
    config: loadConfig({
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl(DB),
      CORS_ORIGIN: "http://localhost:5173",
      SESSION_TTL_HOURS: "8",
      COOKIE_SECURE: "false",
    }),
    pool,
    tutor: proveedorFalso,
    embeddings: embedderQueFalla,
  });
  await app.ready();
});

after(async () => {
  if (app) await app.close();
  if (pool) await pool.end();
});

describe("búsqueda híbrida del tutor", () => {
  it("resuelve por el camino vectorial una pregunta que el léxico no encuentra", async () => {
    const embedidos = await embederPendientes(pool, embedderConceptual(), {
      seccionId: SECCION_A,
      limite: 500,
    });
    assert.ok(embedidos > 0, "la sección debe tener vectores antes de preguntar");

    const { materiales, sinCoincidencia } = await recuperarMateriales(pool, {
      seccionId: SECCION_A,
      pregunta: PREGUNTA_SEMANTICA,
      embedder: embedderConceptual(),
    });

    assert.equal(
      sinCoincidencia,
      false,
      "el vector sí encontró fuente aunque el léxico no",
    );
    assert.ok(materiales.length > 0 && materiales.length <= LIMITE_MATERIALES);
    assert.ok(
      materiales.some((material) => material.semana === 4),
      `esperaba material de la semana 4; llegó: ${materiales
        .map((material) => `S${material.semana} ${material.titulo}`)
        .join(", ")}`,
    );
  });

  it("sin embedder la recuperación sigue siendo léxica y no lanza", async () => {
    const semantica = await recuperarMateriales(pool, {
      seccionId: SECCION_A,
      pregunta: PREGUNTA_SEMANTICA,
    });
    assert.equal(
      semantica.sinCoincidencia,
      true,
      "sin embedder la pregunta sin lexemas comunes cae al fallback de siempre",
    );
    assert.ok(semantica.materiales.length > 0);

    const lexica = await recuperarMateriales(pool, {
      seccionId: SECCION_A,
      pregunta: PREGUNTA_LEXICA,
    });
    assert.equal(lexica.sinCoincidencia, false);
    assert.ok(
      lexica.materiales.some((material) => material.semana === 4),
      "el camino léxico conserva la semana 4 para la pregunta de variables",
    );
  });

  it("degrada a léxico cuando el embedder falla, sin 500", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");

    const lexica = await preguntar(app, cookie, {
      pregunta: PREGUNTA_LEXICA,
      modo: "estudio",
    });
    assert.equal(lexica.statusCode, 200, "un embedder caído no rompe el ask");
    const citasLexicas = lexica.json().citas as Array<{ week: number }>;
    assert.ok(
      citasLexicas.some((cita) => cita.week === 4),
      "la respuesta degradada usa la recuperación léxica de siempre",
    );
    assert.equal(llamadas.at(-1)?.sinCoincidencia, false);

    const semantica = await preguntar(app, cookie, {
      pregunta: PREGUNTA_SEMANTICA,
      modo: "estudio",
    });
    assert.equal(semantica.statusCode, 200);
    assert.equal(
      llamadas.at(-1)?.sinCoincidencia,
      true,
      "sin vectores utilizables vuelve el fallback declarado",
    );
  });

  it("embederPendientes rellena los pendientes y la segunda corrida procesa 0", async () => {
    const primera = await embederPendientes(pool, embedderConceptual(), {
      classId: claseBackfill,
    });
    assert.equal(primera, 3, "dos nulos y uno con modelo anterior");

    const segunda = await embederPendientes(pool, embedderConceptual(), {
      classId: claseBackfill,
    });
    assert.equal(segunda, 0, "la segunda corrida es idempotente");

    const { rows } = await pool.query<{
      con_vector: boolean;
      embedding_modelo: string | null;
      actualizado: boolean;
    }>(
      `select embedding is not null as con_vector,
              embedding_modelo,
              embedding_actualizado_en is not null as actualizado
         from materiales_clase
        where clase_id = $1
        order by orden`,
      [claseBackfill],
    );

    assert.equal(rows.length, 3);
    for (const fila of rows) {
      assert.equal(fila.con_vector, true, "todo pendiente queda con vector");
      assert.equal(fila.embedding_modelo, MODELO_FALSO);
      assert.equal(fila.actualizado, true, "se registra cuándo se embebió");
    }
  });

  it("respeta el tope de diez materiales por corrida", async () => {
    const embedder = embedderConceptual();

    assert.equal(
      await embederPendientes(pool, embedder, { classId: claseLote }),
      10,
      "la corrida por defecto se corta en diez",
    );
    assert.equal(
      await embederPendientes(pool, embedder, { classId: claseLote }),
      2,
    );
    assert.equal(
      await embederPendientes(pool, embedder, { classId: claseLote }),
      0,
    );
  });

  it("editar un material invalida su embedding", async () => {
    // Precondición explícita: el bloque tiene un vector del modelo configurado.
    await pool.query(
      `update materiales_clase
          set embedding = $1::vector,
              embedding_modelo = $2,
              embedding_actualizado_en = now()
        where id = $3`,
      [vectorLiteral(1, 0), MODELO_FALSO, materialEdicion],
    );

    const { rows: conVector } = await pool.query<{ con_vector: boolean }>(
      "select embedding is not null as con_vector from materiales_clase where id = $1",
      [materialEdicion],
    );
    assert.equal(conVector[0]?.con_vector, true, "el bloque tenía vector");

    await actualizarMaterial(pool, {
      claseId: claseEdicion,
      materialId: materialEdicion,
      seccionesPermitidas: [SECCION_A],
      docenteId: "1",
      patch: { cuerpo: "Otra redacción del mismo bloque de variables." },
    });

    const { rows } = await pool.query<{
      sin_vector: boolean;
      embedding_modelo: string | null;
      sin_fecha: boolean;
    }>(
      `select embedding is null as sin_vector,
              embedding_modelo,
              embedding_actualizado_en is null as sin_fecha
         from materiales_clase
        where id = $1`,
      [materialEdicion],
    );

    assert.equal(rows[0]?.sin_vector, true, "el vector viejo ya no puede rankear");
    assert.equal(rows[0]?.embedding_modelo, null);
    assert.equal(rows[0]?.sin_fecha, true);
  });

  it("el camino vectorial nunca devuelve material de otra sección", async () => {
    // La sección B2 se embebe en otro eje: la pregunta semántica no tiene ningún
    // vector cercano ahí, así que si el filtro por sección fallara, el material
    // de la sección A1 sería el primero de la lista.
    const embedidos = await embederPendientes(pool, embedderFijado(7), {
      seccionId: SECCION_B,
      limite: 500,
    });
    assert.ok(embedidos > 0, "la sección B2 tiene vectores propios");

    const { materiales, sinCoincidencia } = await recuperarMateriales(pool, {
      seccionId: SECCION_B,
      pregunta: PREGUNTA_SEMANTICA,
      embedder: embedderConceptual(),
    });

    assert.equal(sinCoincidencia, false, "el vector de la sección encontró fuente");
    assert.ok(materiales.length > 0);
    const permitidos = await materialesDeSeccion(SECCION_B);
    assert.ok(
      materiales.every((material) => permitidos.has(material.materialId)),
      "todas las fuentes vectoriales pertenecen a la sección pedida",
    );
  });

  it("mantiene la forma {materiales, sinCoincidencia} y las etiquetas S<semana>-C<orden>", async () => {
    const resultado = await recuperarMateriales(pool, {
      seccionId: SECCION_A,
      pregunta: PREGUNTA_LEXICA,
      embedder: embedderConceptual(),
    });

    assert.deepEqual(Object.keys(resultado).sort(), [
      "materiales",
      "sinCoincidencia",
    ]);
    assert.ok(
      resultado.materiales.length > 0 &&
        resultado.materiales.length <= LIMITE_MATERIALES,
    );
    for (const material of resultado.materiales) {
      assert.deepEqual(Object.keys(material).sort(), [
        "claseId",
        "claseOrden",
        "etiqueta",
        "materialId",
        "semana",
        "texto",
        "titulo",
      ]);
      assert.match(material.etiqueta, /^S\d+-C\d+$/);
      assert.equal(material.etiqueta, `S${material.semana}-C${material.claseOrden}`);
    }
  });

  it("el backfill se niega a correr sin configuración y no imprime la clave", () => {
    const raizApi = fileURLToPath(new URL("..", import.meta.url));
    const res = spawnSync(
      process.execPath,
      ["--import", "tsx", "src/tutor/backfill.ts"],
      {
        cwd: raizApi,
        // Clave vacía: aunque exista apps/api/.env, `cargarEntornoLocal` no pisa
        // una variable ya definida, así que el CLI no puede salir a la red aquí.
        env: {
          ...process.env,
          OPENAI_API_KEY: "",
          DATABASE_URL: testDatabaseUrl(DB),
        },
        encoding: "utf8",
        timeout: 60_000,
      },
    );

    const salida = `${res.stdout ?? ""}${res.stderr ?? ""}`;
    assert.equal(res.status, 1, `el backfill debe fallar sin configuración: ${salida}`);
    assert.match(salida, /OPENAI_API_KEY/);
    assert.doesNotMatch(salida, /sk-/);
  });

  it("no cambia una coincidencia léxica exacta por un vecino del vector (S1)", async () => {
    await pool.query(
      `insert into secciones (id, codigo, horario, docente_id)
       values (9, 'Z9', 'Vie 10:00', 1) on conflict (id) do nothing`,
    );
    const claseLexica = await crearClase(16, 95, "Fixture RRF léxico");
    const claseVecina = await crearClase(1, 96, "Fixture RRF vectorial");
    const lexicos: string[] = [];
    for (let n = 0; n < 3; n += 1) {
      lexicos.push(
        await crearMaterial(
          claseLexica,
          "9",
          n + 1,
          `Zorblax ${n}`,
          `El operador zorblax elige un valor segun la condicion ${n}.`,
        ),
      );
    }
    const vecinos: string[] = [];
    for (let n = 0; n < 20; n += 1) {
      vecinos.push(
        await crearMaterial(
          claseVecina,
          "9",
          n + 1,
          `Relleno ${n}`,
          `Contenido generico de relleno ${n}.`,
        ),
      );
    }
    for (const id of lexicos) {
      await pool.query(
        `update materiales_clase set embedding = $1::vector, embedding_modelo = $2,
           embedding_actualizado_en = now() where id = $3`,
        [vectorLiteral(1, 5), MODELO_FALSO, id],
      );
    }
    for (const id of vecinos) {
      await pool.query(
        `update materiales_clase set embedding = $1::vector, embedding_modelo = $2,
           embedding_actualizado_en = now() where id = $3`,
        [vectorLiteral(1, 9), MODELO_FALSO, id],
      );
    }

    const embedder: Embedder = {
      modelo: MODELO_FALSO,
      async embeber(textos) {
        return textos.map(() => {
          const vector = new Array<number>(DIMENSIONES_EMBEDDING).fill(0);
          vector[9] = 1;
          return vector;
        });
      },
    };

    const { materiales } = await recuperarMateriales(pool, {
      seccionId: "9",
      pregunta: "¿qué es zorblax?",
      embedder,
    });

    assert.equal(materiales.length, 3);
    assert.ok(
      lexicos.every((id) => materiales.some((material) => material.materialId === id)),
      `los 3 aciertos léxicos deben sobrevivir; llegaron: ${materiales
        .map((material) => material.materialId)
        .join(", ")}`,
    );
  });
});
