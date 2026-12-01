import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

// Crear y borrar bloques de material (S1-S4): propiedad por sección, siguiente
// `orden` dentro de la transacción y rechazos que dejan la tabla intacta.

const DB = "algo_plataforma_contenido_bloques_test";
const COOKIE = "algo_session";

let pool: Pool;
let app: FastifyInstance;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function cookieFrom(headers: Record<string, unknown>): string | undefined {
  const raw = headers["set-cookie"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return undefined;
  return value.match(new RegExp(`${COOKIE}=([^;]+)`))?.[1];
}

/** Inicia sesión y devuelve la cookie de sesión para las peticiones siguientes. */
async function sesion(email: string): Promise<string> {
  const res = await app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email, password: "utp1234" },
  });
  assert.equal(res.statusCode, 200, `login de ${email}`);
  const cookie = cookieFrom(res.headers);
  assert.ok(cookie, `cookie de sesión para ${email}`);
  return cookie;
}

async function claseDeLaSemana(semana: number, posicion = 0): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `select id
       from clases
      where semana_numero = $1
      order by orden
      offset $2::int
      limit 1`,
    [semana, posicion],
  );
  const id = rows[0]?.id;
  assert.ok(id, `clase de la semana ${semana} en la posición ${posicion}`);
  return id;
}

async function ultimoOrden(claseId: string, seccionId: string): Promise<number> {
  const { rows } = await pool.query<{ max: number }>(
    `select coalesce(max(orden), 0)::int as max
       from materiales_clase
      where clase_id = $1
        and seccion_id = $2`,
    [claseId, seccionId],
  );
  return rows[0]!.max;
}

function crear(
  cookie: string,
  claseId: string,
  payload: unknown,
  seccionId?: string,
) {
  const query =
    seccionId === undefined
      ? ""
      : `?seccionId=${encodeURIComponent(seccionId)}`;
  return app.inject({
    method: "POST",
    url: `/clases/${claseId}/materiales${query}`,
    cookies: { [COOKIE]: cookie },
    payload: payload as object,
  });
}

function borrar(cookie: string, claseId: string, materialId: string) {
  return app.inject({
    method: "DELETE",
    url: `/clases/${claseId}/materiales/${materialId}`,
    cookies: { [COOKIE]: cookie },
  });
}

/** Conteo y hash de toda la tabla, como las pruebas de integridad existentes. */
async function huella(): Promise<{ filas: number; hash: string }> {
  const { rows } = await pool.query<{ filas: number; snapshot: string }>(
    `select count(*)::int as filas,
            coalesce(jsonb_agg(to_jsonb(m) order by m.id), '[]')::text as snapshot
       from materiales_clase m`,
  );
  const fila = rows[0]!;
  return {
    filas: fila.filas,
    hash: createHash("sha256").update(fila.snapshot).digest("hex"),
  };
}

before(async () => {
  pool = await resetTestDatabase(DB);
  app = await buildServer({
    config: loadConfig({
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl(DB),
      CORS_ORIGIN: "http://localhost:5173",
      SESSION_TTL_HOURS: "8",
      COOKIE_SECURE: "false",
    }),
    pool,
  });
  await app.ready();
});

after(async () => {
  await app.close();
  await pool.end();
});

describe("POST /clases/:claseId/materiales", () => {
  it("crea el bloque al final de la sección, sin embedding", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(15);
    const ordenPrevio = await ultimoOrden(claseId, "1");

    const res = await crear(
      cookie,
      claseId,
      {
        titulo: "  Repaso de bucles  ",
        resumen: "Sesión extra de práctica.",
        cuerpo: "\n  Escribe un Mientras para contar hasta diez.  \n",
      },
      "1",
    );

    assert.equal(res.statusCode, 201, res.body);
    const bloque = res.json();
    assert.equal(typeof bloque.id, "string");
    assert.equal(bloque.titulo, "Repaso de bucles");
    assert.equal(bloque.resumen, "Sesión extra de práctica.");
    assert.equal(bloque.cuerpo, "Escribe un Mientras para contar hasta diez.");

    const { rows } = await pool.query<{
      orden: number;
      seccion_id: string;
      embedding: string | null;
      embedding_modelo: string | null;
      embedding_actualizado_en: Date | null;
      actualizado_por: string;
    }>(
      `select orden,
              seccion_id,
              embedding::text as embedding,
              embedding_modelo,
              embedding_actualizado_en,
              actualizado_por
         from materiales_clase
        where id = $1`,
      [bloque.id],
    );
    const fila = rows[0];
    assert.ok(fila, "el bloque quedó guardado");
    assert.equal(Number(fila.orden), ordenPrevio + 1);
    assert.equal(fila.seccion_id, "1");
    assert.equal(fila.embedding, null);
    assert.equal(fila.embedding_modelo, null);
    assert.equal(fila.embedding_actualizado_en, null);
    assert.equal(fila.actualizado_por, "1");

    const alumno = await sesion("alumno@utp.edu");
    const lectura = await app.inject({
      method: "GET",
      url: `/clases/${claseId}`,
      cookies: { [COOKIE]: alumno },
    });
    assert.equal(lectura.statusCode, 200);
    const bloques = lectura.json().secciones as Array<{ id: string }>;
    assert.equal(bloques.length, ordenPrevio + 1);
    assert.equal(bloques.at(-1)!.id, bloque.id);
  });

  it("un segundo bloque se agrega después del primero", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(16);
    const ordenPrevio = await ultimoOrden(claseId, "2");

    const primero = await crear(
      cookie,
      claseId,
      { titulo: "Primero", cuerpo: "Uno." },
      "2",
    );
    const segundo = await crear(
      cookie,
      claseId,
      { titulo: "Segundo", resumen: "Con resumen.", cuerpo: "Dos." },
      "2",
    );
    assert.equal(primero.statusCode, 201, primero.body);
    assert.equal(segundo.statusCode, 201, segundo.body);

    const { rows } = await pool.query<{ id: string; orden: number }>(
      `select id, orden
         from materiales_clase
        where clase_id = $1
          and seccion_id = 2
        order by orden`,
      [claseId],
    );
    assert.deepEqual(
      rows.slice(-2).map((fila) => Number(fila.orden)),
      [ordenPrevio + 1, ordenPrevio + 2],
    );
    assert.deepEqual(rows.slice(-2).map((fila) => fila.id), [
      primero.json().id,
      segundo.json().id,
    ]);
  });

  it("sin seccionId usa la primera sección del docente", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(17);

    const res = await crear(cookie, claseId, {
      titulo: "Sección por defecto",
      cuerpo: "La primera sección del docente.",
    });
    assert.equal(res.statusCode, 201, res.body);

    const { rows } = await pool.query<{ seccion_id: string }>(
      "select seccion_id from materiales_clase where id = $1",
      [res.json().id],
    );
    assert.equal(rows[0]?.seccion_id, "1");
  });

  it("serializa dos creaciones simultáneas en la misma clase y sección", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(18);
    const ordenPrevio = await ultimoOrden(claseId, "1");

    const lock = await pool.connect();
    await lock.query("BEGIN");
    await lock.query("select id from secciones where id = 1 for update");
    let resueltas = 0;
    const primera = crear(
      cookie,
      claseId,
      { titulo: "Carrera A", cuerpo: "Cuerpo A." },
      "1",
    ).finally(() => resueltas++);
    const segunda = crear(
      cookie,
      claseId,
      { titulo: "Carrera B", cuerpo: "Cuerpo B." },
      "1",
    ).finally(() => resueltas++);
    await sleep(200);
    // Se lee el contador y se libera el bloqueo antes de cualquier aserción:
    // un fallo no puede dejar la conexión tomada ni la petición sin esperar.
    const esperando = resueltas;
    await lock.query("COMMIT");
    lock.release();

    const [a, b] = await Promise.all([primera, segunda]);
    assert.equal(
      esperando,
      0,
      "las creaciones no esperaron el bloqueo de la sección",
    );
    assert.equal(a.statusCode, 201, a.body);
    assert.equal(b.statusCode, 201, b.body);
    assert.notEqual(a.json().id, b.json().id);

    const { rows } = await pool.query<{ orden: number }>(
      `select orden
         from materiales_clase
        where clase_id = $1
          and seccion_id = 1
        order by orden`,
      [claseId],
    );
    assert.deepEqual(
      rows.slice(-2).map((fila) => Number(fila.orden)),
      [ordenPrevio + 1, ordenPrevio + 2],
    );
  });

  it("rechaza título, cuerpo y resumen fuera de rango sin tocar la tabla", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(14);
    const antes = await huella();

    const casos = [
      { titulo: "   ", cuerpo: "Cuerpo válido." },
      { titulo: "x".repeat(161), cuerpo: "Cuerpo válido." },
      { titulo: "Título válido", cuerpo: "  \n " },
      { titulo: "Título válido", cuerpo: "x".repeat(20_001) },
      { titulo: "Título válido", resumen: "r".repeat(241), cuerpo: "Cuerpo." },
    ];
    for (const payload of casos) {
      const res = await crear(cookie, claseId, payload, "1");
      assert.equal(res.statusCode, 400, JSON.stringify(payload).slice(0, 60));
      assert.equal(res.json().error.codigo, "validacion");
    }

    assert.deepEqual(await huella(), antes);

    const borde = await crear(
      cookie,
      claseId,
      {
        titulo: "t".repeat(160),
        resumen: "r".repeat(240),
        cuerpo: "c".repeat(20_000),
      },
      "1",
    );
    assert.equal(borde.statusCode, 201, borde.body);
    assert.equal(borde.json().titulo.length, 160);
    assert.equal(borde.json().resumen.length, 240);
    assert.equal(borde.json().cuerpo.length, 20_000);
  });

  it("solo crea el docente dueño de la sección", async () => {
    const docente = await sesion("docente@utp.edu");
    const alumno = await sesion("alumno@utp.edu");
    const docenteAjeno = await sesion("lucia.ramos@utp.edu");
    const claseId = await claseDeLaSemana(13);
    const antes = await huella();
    const entrada = { titulo: "Intruso", cuerpo: "Cuerpo ajeno." };

    const porAlumno = await crear(alumno, claseId, entrada, "1");
    assert.equal(porAlumno.statusCode, 403);
    assert.equal(porAlumno.json().error.codigo, "no_autorizado");

    const porAjeno = await crear(docenteAjeno, claseId, entrada, "1");
    assert.equal(porAjeno.statusCode, 403);
    assert.equal(porAjeno.json().error.codigo, "no_autorizado");

    const malformada = await crear(docente, claseId, entrada, "abc");
    assert.equal(malformada.statusCode, 400);
    assert.equal(malformada.json().error.codigo, "seccion_invalida");

    const inexistente = await crear(docente, claseId, entrada, "9999");
    assert.equal(inexistente.statusCode, 403);
    assert.equal(inexistente.json().error.codigo, "no_autorizado");

    const claseAjena = await crear(docente, "999999", entrada, "1");
    assert.equal(claseAjena.statusCode, 404);
    assert.equal(claseAjena.json().error.codigo, "no_encontrado");

    const sinSesion = await app.inject({
      method: "POST",
      url: `/clases/${claseId}/materiales?seccionId=1`,
      payload: entrada,
    });
    assert.equal(sinSesion.statusCode, 401);

    assert.deepEqual(await huella(), antes);
  });
});

describe("DELETE /clases/:claseId/materiales/:materialId", () => {
  it("borra el bloque y el segundo borrado responde 404", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(12);
    const creado = await crear(
      cookie,
      claseId,
      { titulo: "Para borrar", cuerpo: "Se va." },
      "1",
    );
    assert.equal(creado.statusCode, 201, creado.body);
    const materialId = creado.json().id as string;

    const primera = await borrar(cookie, claseId, materialId);
    assert.equal(primera.statusCode, 204);
    assert.equal(primera.body, "");

    const { rows } = await pool.query(
      "select 1 from materiales_clase where id = $1",
      [materialId],
    );
    assert.equal(rows.length, 0);

    const segunda = await borrar(cookie, claseId, materialId);
    assert.equal(segunda.statusCode, 404);
    assert.equal(segunda.json().error.codigo, "no_encontrado");
  });

  it("un bloque de otra clase no se borra por esta clase", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(11);
    const otraClase = await claseDeLaSemana(11, 1);
    const creado = await crear(
      cookie,
      claseId,
      { titulo: "Anclado", cuerpo: "Sigue aquí." },
      "1",
    );
    assert.equal(creado.statusCode, 201, creado.body);
    const materialId = creado.json().id as string;

    const res = await borrar(cookie, otraClase, materialId);
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error.codigo, "no_encontrado");

    const { rows } = await pool.query<{ clase_id: string }>(
      "select clase_id from materiales_clase where id = $1",
      [materialId],
    );
    assert.equal(rows[0]?.clase_id, claseId);
  });

  it("solo borra el docente dueño de la sección", async () => {
    const cookie = await sesion("docente@utp.edu");
    const alumno = await sesion("alumno@utp.edu");
    const docenteAjeno = await sesion("lucia.ramos@utp.edu");
    const claseId = await claseDeLaSemana(10);
    const creado = await crear(
      cookie,
      claseId,
      { titulo: "Protegido", cuerpo: "No todos pueden." },
      "1",
    );
    assert.equal(creado.statusCode, 201, creado.body);
    const materialId = creado.json().id as string;
    const antes = await huella();

    const porAlumno = await borrar(alumno, claseId, materialId);
    assert.equal(porAlumno.statusCode, 403);
    assert.equal(porAlumno.json().error.codigo, "no_autorizado");

    const porAjeno = await borrar(docenteAjeno, claseId, materialId);
    assert.equal(porAjeno.statusCode, 403);
    assert.equal(porAjeno.json().error.codigo, "no_autorizado");

    assert.deepEqual(await huella(), antes);
    const { rows } = await pool.query(
      "select 1 from materiales_clase where id = $1",
      [materialId],
    );
    assert.equal(rows.length, 1);
  });

  it("rechaza ids inválidos o inexistentes sin cambiar la tabla", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(9);
    const antes = await huella();

    const casos: Array<[string, string]> = [
      [claseId, "abc"],
      [claseId, "999999"],
      ["abc", "1"],
    ];
    for (const [clase, material] of casos) {
      const res = await borrar(cookie, clase, material);
      assert.equal(res.statusCode, 404, `${clase}/${material}`);
      assert.equal(res.json().error.codigo, "no_encontrado");
    }

    assert.deepEqual(await huella(), antes);
  });

  it("permite editar un bloque grande con el mismo límite que al crearlo", async () => {
    const cookie = await sesion("docente@utp.edu");
    const claseId = await claseDeLaSemana(4);
    const cuerpo = "x".repeat(12_000);

    const creado = await crear(cookie, claseId, { titulo: "Bloque grande", cuerpo }, "1");
    assert.equal(creado.statusCode, 201, creado.body);

    const editado = await app.inject({
      method: "PUT",
      url: `/clases/${claseId}/materiales/${creado.json().id}`,
      cookies: { [COOKIE]: cookie },
      payload: { cuerpo },
    });
    assert.equal(editado.statusCode, 200, editado.body);
  });
});
