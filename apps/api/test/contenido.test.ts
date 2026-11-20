import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

const DB = "algo_plataforma_contenido_test";
const COOKIE = "algo_session";

let pool: Pool;
let app: FastifyInstance;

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

describe("GET /semanas", () => {
  it("exige sesión", async () => {
    const res = await app.inject({ method: "GET", url: "/semanas" });
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.codigo, "no_autenticado");
  });

  it("devuelve las 18 semanas del sílabo con sus clases y bloques", async () => {
    const cookie = await sesion("alumno@utp.edu");
    const res = await app.inject({
      method: "GET",
      url: "/semanas",
      cookies: { [COOKIE]: cookie },
    });

    assert.equal(res.statusCode, 200);
    const semanas = res.json();
    assert.equal(semanas.length, 18);
    assert.equal(
      semanas.reduce(
        (total: number, semana: { clases: unknown[] }) =>
          total + semana.clases.length,
        0,
      ),
      36,
    );
    for (const semana of semanas) {
      assert.equal(semana.clases.length, 2);
      for (const clase of semana.clases) {
        assert.equal(clase.secciones.length, 2, `class ${clase.id}: two material blocks`);
        assert.equal(clase.secciones[0].titulo, "Qué estudiar");
        assert.match(clase.secciones[1].titulo, /^(Ejemplo ejecutable|Reto)$/);
        for (const bloque of clase.secciones) {
          assert.ok(bloque.cuerpo.trim().length > 0);
        }
      }
    }
    assert.match(semanas[0].titulo, /Presentación, evaluación/);
    assert.match(semanas[0].clases[0].titulo, /Presentación del curso/);
    assert.equal(semanas[0].clases[0].week, 1);
    assert.equal(semanas[0].clases[0].secciones[0].titulo, "Qué estudiar");
    assert.match(
      semanas[0].clases[0].secciones[1].cuerpo,
      /Algoritmo MiPrimerAlgoritmo/,
    );
    assert.equal(semanas[17].numero, 18);
    assert.match(semanas[17].titulo, /Examen Final/);
  });

  it("solo devuelve bloques de la sección del alumno", async () => {
    const cookie = await sesion("alumno@utp.edu");
    const res = await app.inject({
      method: "GET",
      url: "/semanas",
      cookies: { [COOKIE]: cookie },
    });
    const semanas = res.json();

    const ids = semanas.flatMap((semana: { clases: Array<{ secciones: Array<{ id: string }> }> }) =>
      semana.clases.flatMap((clase) => clase.secciones.map((bloque) => bloque.id)),
    );
    const { rows } = await pool.query<{ seccion_id: string }>(
      "select seccion_id from materiales_clase where id = any($1::bigint[])",
      [ids],
    );
    assert.ok(rows.length > 0);
    assert.deepEqual(new Set(rows.map((fila) => fila.seccion_id)), new Set(["1"]));
  });

  it("rechaza una sección que el alumno no ve", async () => {
    const cookie = await sesion("alumno@utp.edu");
    for (const seccionId of ["2", "3", "abc", "999999999999999999999"]) {
      const res = await app.inject({
        method: "GET",
        url: `/semanas?seccionId=${seccionId}`,
        cookies: { [COOKIE]: cookie },
      });
      assert.equal(res.statusCode, 400, seccionId);
      assert.equal(res.json().error.codigo, "seccion_invalida");
    }
  });

  it("el docente accede a sus secciones y no a las ajenas", async () => {
    const cookie = await sesion("docente@utp.edu");

    for (const seccionId of ["1", "2"]) {
      const ok = await app.inject({
        method: "GET",
        url: `/semanas?seccionId=${seccionId}`,
        cookies: { [COOKIE]: cookie },
      });
      assert.equal(ok.statusCode, 200, seccionId);
      assert.equal(ok.json().length, 18);
    }

    const ajeno = await app.inject({
      method: "GET",
      url: "/semanas?seccionId=3",
      cookies: { [COOKIE]: cookie },
    });
    assert.equal(ajeno.statusCode, 400);
    assert.equal(ajeno.json().error.codigo, "seccion_invalida");
  });

  it("devuelve una lista vacía si la sesión no tiene secciones", async () => {
    const cookie = await sesion("luis.paredes@utp.edu");
    const { rows } = await pool.query(
      "update matriculas set estado = 'retirado' where usuario_id = 8",
    );
    assert.ok(rows !== undefined);

    const res = await app.inject({
      method: "GET",
      url: "/semanas",
      cookies: { [COOKIE]: cookie },
    });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), []);

    await pool.query(
      "update matriculas set estado = 'activo' where usuario_id = 8",
    );
  });
});

describe("GET /clases/:claseId", () => {
  it("devuelve la clase con los bloques de la sección", async () => {
    const cookie = await sesion("alumno@utp.edu");
    const { rows } = await pool.query<{ id: string; orden: number }>(
      `select c.id, c.orden
         from clases c
        where c.semana_numero = 15
        order by c.orden`,
    );
    assert.equal(rows.length, 2);

    const teoria = await app.inject({
      method: "GET",
      url: `/clases/${rows[0]!.id}`,
      cookies: { [COOKIE]: cookie },
    });
    assert.equal(teoria.statusCode, 200);
    assert.equal(teoria.json().week, 15);
    assert.match(teoria.json().titulo, /Repetir - Hasta Que/);
    assert.equal(teoria.json().secciones.length, 2);
    assert.equal(teoria.json().secciones[0].titulo, "Qué estudiar");

    const practica = await app.inject({
      method: "GET",
      url: `/clases/${rows[1]!.id}`,
      cookies: { [COOKIE]: cookie },
    });
    assert.equal(practica.statusCode, 200);
    assert.equal(practica.json().secciones.length, 2);
    assert.match(practica.json().secciones[1].cuerpo, /Repetir/);
    assert.match(practica.json().secciones[1].cuerpo, /Hasta Que/);
  });

  it("responde 404 si la clase no existe o el id no es válido", async () => {
    const cookie = await sesion("alumno@utp.edu");
    for (const claseId of ["999999", "abc"]) {
      const res = await app.inject({
        method: "GET",
        url: `/clases/${claseId}`,
        cookies: { [COOKIE]: cookie },
      });
      assert.equal(res.statusCode, 404, claseId);
      assert.equal(res.json().error.codigo, "no_encontrado");
    }
  });
});

describe("PUT /clases/:claseId/materiales/:materialId", () => {
  async function ultimoMaterial(): Promise<{ id: string; clase_id: string }> {
    const { rows } = await pool.query<{ id: string; clase_id: string }>(
      `select id, clase_id
         from materiales_clase
        where seccion_id = 1
        order by clase_id desc, orden desc
        limit 1`,
    );
    const fila = rows[0];
    assert.ok(fila);
    return fila;
  }

  it("el docente dueño actualiza el bloque y queda registrado", async () => {
    const cookie = await sesion("docente@utp.edu");
    const material = await ultimoMaterial();

    const res = await app.inject({
      method: "PUT",
      url: `/clases/${material.clase_id}/materiales/${material.id}`,
      cookies: { [COOKIE]: cookie },
      payload: {
        titulo: "Reto actualizado",
        resumen: "Resumen nuevo del docente.",
        cuerpo: "Cuerpo nuevo del bloque de material.",
      },
    });

    assert.equal(res.statusCode, 200);
    const bloque = res.json();
    assert.equal(bloque.id, material.id);
    assert.equal(bloque.titulo, "Reto actualizado");
    assert.equal(bloque.cuerpo, "Cuerpo nuevo del bloque de material.");

    const { rows } = await pool.query<{
      titulo: string;
      actualizado_por: string;
    }>(
      "select titulo, actualizado_por from materiales_clase where id = $1",
      [material.id],
    );
    assert.equal(rows[0]?.titulo, "Reto actualizado");
    assert.equal(rows[0]?.actualizado_por, "1");
  });

  it("el bloque editado se ve en el lector de la clase", async () => {
    const cookie = await sesion("alumno@utp.edu");
    const material = await ultimoMaterial();

    const res = await app.inject({
      method: "GET",
      url: `/clases/${material.clase_id}`,
      cookies: { [COOKIE]: cookie },
    });
    assert.equal(res.statusCode, 200);
    const bloque = res
      .json()
      .secciones.find((item: { id: string }) => item.id === material.id);
    assert.equal(bloque.titulo, "Reto actualizado");
  });

  it("un docente ajeno a la sección no puede editar", async () => {
    const cookie = await sesion("lucia.ramos@utp.edu");
    const material = await ultimoMaterial();

    const res = await app.inject({
      method: "PUT",
      url: `/clases/${material.clase_id}/materiales/${material.id}`,
      cookies: { [COOKIE]: cookie },
      payload: { titulo: "Intruso" },
    });

    assert.equal(res.statusCode, 403);
    assert.equal(res.json().error.codigo, "no_autorizado");

    const { rows } = await pool.query<{ titulo: string }>(
      "select titulo from materiales_clase where id = $1",
      [material.id],
    );
    assert.equal(rows[0]?.titulo, "Reto actualizado");
  });

  it("un alumno no puede editar material", async () => {
    const cookie = await sesion("alumno@utp.edu");
    const material = await ultimoMaterial();

    const res = await app.inject({
      method: "PUT",
      url: `/clases/${material.clase_id}/materiales/${material.id}`,
      cookies: { [COOKIE]: cookie },
      payload: { titulo: "Alumno editor" },
    });

    assert.equal(res.statusCode, 403);
    assert.equal(res.json().error.codigo, "no_autorizado");
  });

  it("rechaza un patch vacío o fuera de rango", async () => {
    const cookie = await sesion("docente@utp.edu");
    const material = await ultimoMaterial();

    const vacio = await app.inject({
      method: "PUT",
      url: `/clases/${material.clase_id}/materiales/${material.id}`,
      cookies: { [COOKIE]: cookie },
      payload: {},
    });
    assert.equal(vacio.statusCode, 400);
    assert.equal(vacio.json().error.codigo, "validacion");

    const largo = await app.inject({
      method: "PUT",
      url: `/clases/${material.clase_id}/materiales/${material.id}`,
      cookies: { [COOKIE]: cookie },
      payload: { titulo: "x".repeat(161) },
    });
    assert.equal(largo.statusCode, 400);
    assert.equal(largo.json().error.codigo, "validacion");
  });

  it("404 si el bloque no pertenece a la clase indicada", async () => {
    const cookie = await sesion("docente@utp.edu");
    const material = await ultimoMaterial();
    const { rows } = await pool.query<{ id: string }>(
      "select id from clases where id <> $1 order by id limit 1",
      [material.clase_id],
    );
    const otraClase = rows[0]?.id;
    assert.ok(otraClase);

    const res = await app.inject({
      method: "PUT",
      url: `/clases/${otraClase}/materiales/${material.id}`,
      cookies: { [COOKIE]: cookie },
      payload: { titulo: "Cruzado" },
    });
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error.codigo, "no_encontrado");
  });
});
