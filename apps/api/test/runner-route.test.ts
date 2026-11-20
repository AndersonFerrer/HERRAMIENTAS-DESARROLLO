import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

const DB = "algo_plataforma_runner_test";
const COOKIE = "algo_session";

let pool: Pool;
let app: FastifyInstance;
let cookie: string;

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

  const res = await app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email: "alumno@utp.edu", password: "utp1234" },
  });
  assert.equal(res.statusCode, 200);
  const raw = res.headers["set-cookie"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  cookie = String(value).match(new RegExp(`${COOKIE}=([^;]+)`))![1]!;
});

after(async () => {
  await app.close();
  await pool.end();
});

const PROGRAMA = `Algoritmo Suma
  Definir a, b Como Entero
  Leer a
  Leer b
  Escribir "Suma: ", a + b
FinAlgoritmo`;

describe("POST /runner/run", () => {
  it("exige sesión", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/runner/run",
      payload: { codigo: PROGRAMA, entradas: ["1", "2"] },
    });
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.codigo, "no_autenticado");
  });

  it("interpreta el programa con las entradas enviadas", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/runner/run",
      cookies: { [COOKIE]: cookie },
      payload: { codigo: PROGRAMA, entradas: ["2", "40"] },
    });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), {
      salidas: ["Suma: 42"],
      errores: [],
      exitCode: 0,
    });
  });

  it("devuelve los errores del programa con exitCode 1", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/runner/run",
      cookies: { [COOKIE]: cookie },
      payload: { codigo: PROGRAMA, entradas: [] },
    });
    assert.equal(res.statusCode, 200);
    const cuerpo = res.json();
    assert.equal(cuerpo.exitCode, 1);
    assert.deepEqual(cuerpo.salidas, []);
    assert.match(cuerpo.errores[0], /Falta una entrada para Leer a/);
  });

  it("acepta entradas omitidas", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/runner/run",
      cookies: { [COOKIE]: cookie },
      payload: {
        codigo: `Algoritmo Hola
  Escribir "hola"
FinAlgoritmo`,
      },
    });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json().salidas, ["hola"]);
  });

  it("rechaza código sobre 8 KB con validación", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/runner/run",
      cookies: { [COOKIE]: cookie },
      payload: { codigo: `Algoritmo Largo\n${"Escribir 1\n".repeat(1200)}FinAlgoritmo` },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
  });

  it("rechaza más de 20 entradas", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/runner/run",
      cookies: { [COOKIE]: cookie },
      payload: { codigo: PROGRAMA, entradas: Array(21).fill("1") },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
  });

  it("rechaza un cuerpo sin codigo", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/runner/run",
      cookies: { [COOKIE]: cookie },
      payload: { entradas: [] },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
  });
});
