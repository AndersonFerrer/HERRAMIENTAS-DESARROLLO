import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

const DB = "algo_plataforma_academic_test";
let pool: Pool;
let app: FastifyInstance;
let teacher: string;
let other: string;
let student: string;

async function login(email: string): Promise<string> {
  const response = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password: "utp1234" } });
  assert.equal(response.statusCode, 200);
  return response.json().token;
}
function request(method: "GET" | "POST" | "PUT" | "DELETE", url: string, token = teacher, payload?: unknown) {
  return app.inject({ method, url, headers: { authorization: `Bearer ${token}` }, ...(payload === undefined ? {} : { payload: payload as object }) });
}
function input(overrides: Record<string, unknown> = {}) {
  return { tipo: "tarea", estado: "borrador", titulo: "Actividad de prueba", seccionId: "1", instrucciones: "Resuelve el algoritmo indicado.", ventanaInicio: "2026-11-20T10:00:00Z", ventanaFin: "2026-11-21T10:00:00Z", duracionMin: 60, rubrica: [{ id: "temporary", nombre: "Lógica", maxPuntos: 20, descripcion: "Solución correcta" }], ...overrides };
}
async function create(overrides: Record<string, unknown> = {}) {
  const response = await request("POST", "/actividades", teacher, input(overrides));
  assert.equal(response.statusCode, 201, response.body);
  return response.json();
}

before(async () => {
  pool = await resetTestDatabase(DB);
  app = await buildServer({ pool, config: loadConfig({ NODE_ENV: "test", DATABASE_URL: testDatabaseUrl(DB) }) });
  await app.ready();
  teacher = await login("docente@utp.edu");
  other = await login("lucia.ramos@utp.edu");
  student = await login("alumno@utp.edu");
});
after(async () => { if (app) await app.close(); if (pool) await pool.end(); });

describe("real sections and activities", () => {
  it("keeps public sections and owned sections while requiring session for new routes", async () => {
    assert.equal((await app.inject({ method: "GET", url: "/secciones" })).statusCode, 200);
    assert.deepEqual((await request("GET", "/secciones/mias")).json().map((s: {id: string}) => s.id), ["1", "2"]);
    for (const url of ["/actividades", "/secciones/1/alumnos"]) {
      assert.equal((await app.inject({ method: "GET", url })).statusCode, 401);
    }
  });
  it("returns only active enrolled students without sensitive fields and enforces owner", async () => {
    const response = await request("GET", "/secciones/1/alumnos");
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json().map((u: {id: string}) => u.id).sort(), ["3", "4", "6"]);
    assert.deepEqual(Object.keys(response.json()[0]).sort(), ["email", "id", "nombre"]);
    assert.equal((await request("GET", "/secciones/1/alumnos", other)).statusCode, 403);
    assert.equal((await request("GET", "/secciones/1/alumnos", student)).statusCode, 403);
    await pool.query("update usuarios set activo=false where id=6");
    assert.equal((await request("GET", "/secciones/1/alumnos")).json().length, 2);
    await pool.query("update usuarios set activo=true where id=6");
  });
  it("persists section edits, rejects duplicate/invalid code and protects ownership", async () => {
    const edited = await request("PUT", "/secciones/1", teacher, { codigo: "a9", horario: "Lunes 10:00" });
    assert.equal(edited.statusCode, 200, edited.body);
    assert.equal(edited.json().codigo, "A9");
    assert.equal((await request("GET", "/secciones/mias")).json().find((s: {id: string}) => s.id === "1").horario, "Lunes 10:00");
    assert.equal((await request("PUT", "/secciones/1", teacher, { codigo: "B2" })).statusCode, 409);
    assert.equal((await request("PUT", "/secciones/1", teacher, { codigo: " " })).statusCode, 400);
    for (const token of [other, student]) assert.equal((await request("PUT", "/secciones/1", token, { codigo: "ZZ" })).statusCode, 403);
    assert.equal((await request("PUT", "/secciones/1", teacher, { codigo: "A1" })).statusCode, 200);
  });
  it("creates and filters activities, derives authority from session, hides drafts", async () => {
    const activity = await create();
    assert.match(activity.id, /^\d+$/);
    assert.match(activity.rubrica[0].id, /^\d+$/);
    assert.equal(activity.rubrica[0].maxPuntos, 20);
    const mine = (await request("GET", "/actividades?seccionId=1")).json();
    assert.ok(mine.some((a: {id: string}) => a.id === activity.id));
    assert.ok(mine.every((a: {seccionId: string}) => a.seccionId === "1"));
    assert.equal((await request("GET", `/actividades/${activity.id}`, student)).statusCode, 404);
    assert.ok(!(await request("GET", "/actividades?seccionId=1", student)).json().some((a: {id: string}) => a.id === activity.id));
    assert.equal((await request("POST", "/actividades", student, input())).statusCode, 403);
    assert.equal((await request("POST", "/actividades", other, input({ creado_por: "1" }))).statusCode, 403);
    assert.equal((await request("GET", "/actividades?seccionId=3")).statusCode, 403);
    assert.equal((await request("GET", "/actividades?seccionId=2", student)).statusCode, 403);
    assert.equal((await request("GET", "/actividades?seccionId=abc")).statusCode, 400);
    assert.equal((await request("GET", "/actividades/not-an-id")).statusCode, 404);
    assert.equal((await request("PUT", `/actividades/${activity.id}`, teacher, { estado: "publicada" })).statusCode, 200);
    assert.equal((await request("GET", `/actividades/${activity.id}`, student)).statusCode, 200);
    assert.equal((await request("PUT", `/actividades/${activity.id}`, teacher, { estado: "cerrada" })).statusCode, 200);
    assert.equal((await request("GET", `/actividades/${activity.id}`, student)).json().estado, "cerrada");
    assert.equal((await request("GET", `/actividades/${activity.id}`, other)).statusCode, 404);
    for (const method of ["PUT", "DELETE"] as const) assert.equal((await request(method, `/actividades/${activity.id}`, other, method === "PUT" ? { titulo: "Ajena" } : undefined)).statusCode, 404);
    await pool.query("update matriculas set estado='retirado' where usuario_id=3 and seccion_id=1");
    assert.equal((await request("GET", `/actividades/${activity.id}`, student)).statusCode, 404);
    await pool.query("update matriculas set estado='activo' where usuario_id=3 and seccion_id=1");
  });
  it("copies into an owned destination as draft with fresh criterion ids", async () => {
    const original = await create({ estado: "publicada" });
    const response = await request("POST", `/actividades/${original.id}/duplicar`, teacher, { seccionDestinoId: "2" });
    assert.equal(response.statusCode, 201, response.body);
    const copy = response.json();
    assert.notEqual(copy.id, original.id);
    assert.equal(copy.seccionId, "2");
    assert.equal(copy.estado, "borrador");
    assert.notEqual(copy.rubrica[0].id, original.rubrica[0].id);
    assert.equal(copy.rubrica[0].nombre, original.rubrica[0].nombre);
    assert.equal((await request("POST", `/actividades/${original.id}/duplicar`, teacher, { seccionDestinoId: "3" })).statusCode, 403);
    assert.equal((await request("POST", `/actividades/${original.id}/duplicar`, other, { seccionDestinoId: "3" })).statusCode, 404);
  });
  it("validates combined PATCH and rubric atomically, leaving data unchanged", async () => {
    const activity = await create();
    const before = (await request("GET", `/actividades/${activity.id}`)).json();
    for (const patch of [
      { titulo: "Changed title", ventanaFin: "2026-11-19T10:00:00Z" },
      { titulo: "Changed title", rubrica: [{ nombre: "Uno", maxPuntos: 15 }, { nombre: "Dos", maxPuntos: 15 }] },
      { rubrica: [{ nombre: "Igual", maxPuntos: 5 }, { nombre: "Igual", maxPuntos: 5 }] },
      { duracionMin: 0 }, {},
    ]) {
      const response = await request("PUT", `/actividades/${activity.id}`, teacher, patch);
      assert.equal(response.statusCode, 400, response.body);
      assert.deepEqual((await request("GET", `/actividades/${activity.id}`)).json(), before);
    }
    assert.equal((await request("PUT", `/actividades/${activity.id}`, teacher, { seccionId: "2", rubrica: [], duracionMin: null })).statusCode, 200);
    assert.equal((await request("DELETE", `/actividades/${activity.id}`)).statusCode, 204);
    assert.equal((await request("GET", `/actividades/${activity.id}`)).statusCode, 404);
  });
  it("protects existing submissions and grading-linked rubric without partial mutations", async () => {
    const before = (await request("GET", "/actividades/2")).json();
    assert.equal((await request("DELETE", "/actividades/2")).statusCode, 409);
    assert.equal((await request("PUT", "/actividades/2", teacher, { seccionId: "2" })).statusCode, 409);
    assert.equal((await request("PUT", "/actividades/2", teacher, { titulo: "No cambiar", rubrica: [] })).statusCode, 409);
    assert.deepEqual((await request("GET", "/actividades/2")).json(), before);
    const response = await request("PUT", "/actividades/2", teacher, { titulo: "Título corregido", rubrica: before.rubrica });
    assert.equal(response.statusCode, 200, response.body);
    assert.deepEqual(response.json().rubrica, before.rubrica);
  });
});
