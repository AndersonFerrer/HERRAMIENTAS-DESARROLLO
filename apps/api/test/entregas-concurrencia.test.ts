import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool, PoolClient } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

// Sondeos del verificador independiente (T4): serialización, integridad byte a
// byte y autoridad de sesión en entregas/calificaciones. Cubre S1-S4.

const DB = "algo_plataforma_entregas_conc_test";
let pool: Pool;
let app: FastifyInstance;
let teacher: string;
let student: string;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function login(email: string): Promise<string> {
  const response = await app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email, password: "utp1234" },
  });
  assert.equal(response.statusCode, 200, response.body);
  return response.json().token;
}

function request(method: "GET" | "POST" | "PUT", url: string, token: string, payload?: unknown) {
  return app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${token}` },
    ...(payload === undefined ? {} : { payload: payload as object }),
  });
}

function ventana() {
  return {
    ventanaInicio: new Date(Date.now() - 3_600_000).toISOString(),
    ventanaFin: new Date(Date.now() + 3_600_000).toISOString(),
  };
}

async function crearActividad(overrides: Record<string, unknown> = {}) {
  const response = await request("POST", "/actividades", teacher, {
    tipo: "tarea",
    estado: "publicada",
    titulo: "Concurrencia",
    seccionId: "1",
    instrucciones: "Resuelve el algoritmo propuesto.",
    ...ventana(),
    rubrica: [
      { nombre: "Lógica", maxPuntos: 7, descripcion: "Resuelve el caso" },
      { nombre: "Estilo", maxPuntos: 3, descripcion: "Legibilidad" },
    ],
    ...overrides,
  });
  assert.equal(response.statusCode, 201, response.body);
  return response.json() as { id: string; rubrica: Array<{ id: string }> };
}

function entregar(assignmentId: string, codigo: string) {
  return request("POST", "/entregas", student, { assignmentId, codigo });
}

async function hashDatos(): Promise<string> {
  const { rows } = await pool.query<{ snapshot: string }>(
    `select jsonb_build_object(
       'entregas', (select coalesce(jsonb_agg(to_jsonb(e) order by e.id), '[]') from entregas e),
       'calificaciones', (select coalesce(jsonb_agg(to_jsonb(c) order by c.entrega_id), '[]') from calificaciones c),
       'entrega_rubrica', (select coalesce(jsonb_agg(to_jsonb(r) order by r.entrega_id, r.criterio_id), '[]') from entrega_rubrica r),
       'incidencias', (select coalesce(jsonb_agg(to_jsonb(i) order by i.id), '[]') from incidencias_visibilidad i))::text as snapshot`,
  );
  return createHash("sha256").update(rows[0]!.snapshot).digest("hex");
}

/** Mantiene bloqueada la fila de la actividad para encolar peticiones en orden. */
async function bloquearActividad(actividadId: string): Promise<PoolClient> {
  const client = await pool.connect();
  await client.query("BEGIN");
  await client.query("select id from actividades where id = $1 for update", [actividadId]);
  return client;
}

before(async () => {
  pool = await resetTestDatabase(DB);
  app = await buildServer({
    pool,
    config: loadConfig({ NODE_ENV: "test", DATABASE_URL: testDatabaseUrl(DB) }),
  });
  await app.ready();
  teacher = await login("docente@utp.edu");
  student = await login("alumno@utp.edu");
});
after(async () => {
  if (app) await app.close();
  if (pool) await pool.end();
});

describe("entregas: concurrencia, integridad y autoridad", () => {
  it("serializa dos entregas simultáneas de la misma actividad y alumno", async () => {
    const actividad = await crearActividad({ titulo: "Carrera de entrega" });
    const lock = await bloquearActividad(actividad.id);
    let resueltas = 0;
    const primera = entregar(actividad.id, "Código A").finally(() => resueltas++);
    const segunda = entregar(actividad.id, "Código B").finally(() => resueltas++);
    await sleep(200);
    assert.equal(resueltas, 0, "las entregas no esperaron el bloqueo de la actividad");
    await lock.query("COMMIT");
    lock.release();
    const [a, b] = await Promise.all([primera, segunda]);
    assert.equal(a.statusCode, 201, a.body);
    assert.equal(b.statusCode, 201, b.body);
    assert.equal(a.json().id, b.json().id);
    const { rows } = await pool.query("select count(*)::int as n from entregas where actividad_id = $1", [actividad.id]);
    assert.equal(rows[0].n, 1);
  });

  it("calificación encolada primero bloquea la re-entrega con 409 y no cambia el código", async () => {
    const actividad = await crearActividad({ titulo: "Carrera inversa" });
    const previa = await entregar(actividad.id, "V1");
    assert.equal(previa.statusCode, 201, previa.body);
    const id = previa.json().id as string;
    const lock = await bloquearActividad(actividad.id);
    const nota = request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: actividad.rubrica.map((criterio) => ({ criterioId: criterio.id, puntaje: 1 })),
    });
    await sleep(100);
    const reentrega = entregar(actividad.id, "V2");
    await sleep(150);
    await lock.query("COMMIT");
    lock.release();
    const [calificacion, entrega] = await Promise.all([nota, reentrega]);
    assert.equal(calificacion.statusCode, 200, calificacion.body);
    assert.equal(entrega.statusCode, 409, entrega.body);
    assert.match(entrega.json().error.mensaje, /ya fue calificada/);
    const detalle = (await request("GET", `/entregas/${id}`, teacher)).json();
    assert.equal(detalle.codigo, "V1");
    assert.equal(detalle.calificada, true);
    const { rows } = await pool.query(
      "select (select count(*) from entregas where actividad_id = $1)::int as entregas, (select count(*) from calificaciones where entrega_id = $2)::int as notas",
      [actividad.id, id],
    );
    assert.deepEqual(rows[0], { entregas: 1, notas: 1 });
  });

  it("dos calificaciones simultáneas dejan una sola fila y la rúbrica sin duplicar", async () => {
    const actividad = await crearActividad({ titulo: "Doble clic" });
    const entrega = await entregar(actividad.id, "código");
    assert.equal(entrega.statusCode, 201, entrega.body);
    const id = entrega.json().id as string;
    const nota = {
      detalleRubrica: actividad.rubrica.map((criterio) => ({ criterioId: criterio.id, puntaje: 2 })),
    };
    const [a, b] = await Promise.all([
      request("PUT", `/entregas/${id}/calificacion`, teacher, nota),
      request("PUT", `/entregas/${id}/calificacion`, teacher, nota),
    ]);
    assert.equal(a.statusCode, 200, a.body);
    assert.equal(b.statusCode, 200, b.body);
    const { rows } = await pool.query(
      "select (select count(*) from calificaciones where entrega_id = $1)::int as notas, (select count(*) from entrega_rubrica where entrega_id = $1)::int as rubrica",
      [id],
    );
    assert.deepEqual(rows[0], { notas: 1, rubrica: actividad.rubrica.length });
  });

  it("un regrado rechazado deja las cuatro tablas byte-idénticas", async () => {
    const actividad = await crearActividad({ titulo: "Regrado protegido" });
    const entrega = await entregar(actividad.id, "código");
    assert.equal(entrega.statusCode, 201, entrega.body);
    const id = entrega.json().id as string;
    const buena = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: actividad.rubrica.map((criterio) => ({ criterioId: criterio.id, puntaje: 1 })),
    });
    assert.equal(buena.statusCode, 200, buena.body);
    const antes = await hashDatos();

    const incompleta = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: [{ criterioId: actividad.rubrica[0]!.id, puntaje: 7 }],
    });
    assert.equal(incompleta.statusCode, 400, incompleta.body);
    const fueraDeRango = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: [
        { criterioId: actividad.rubrica[0]!.id, puntaje: 8 },
        { criterioId: actividad.rubrica[1]!.id, puntaje: 3 },
      ],
    });
    assert.equal(fueraDeRango.statusCode, 400, fueraDeRango.body);
    const reentrega = await entregar(actividad.id, "Algoritmo nuevo");
    assert.equal(reentrega.statusCode, 409, reentrega.body);
    assert.equal(await hashDatos(), antes);
    const detalle = (await request("GET", `/entregas/${id}`, teacher)).json();
    assert.equal(detalle.notaFinal, 2);
  });

  it("ignora los ids del payload: el dueño y el calificador salen de la sesión", async () => {
    const actividad = await crearActividad({ titulo: "Autoridad de sesión" });
    const respuesta = await request("POST", "/entregas", student, {
      assignmentId: actividad.id,
      codigo: "Algoritmo B",
      alumnoId: "4",
      seccionId: "2",
      calificada_por: "2",
    });
    assert.equal(respuesta.statusCode, 201, respuesta.body);
    assert.equal(respuesta.json().alumnoId, "3");
    const guardada = await request("PUT", `/entregas/${respuesta.json().id}/calificacion`, teacher, {
      detalleRubrica: actividad.rubrica.map((criterio) => ({ criterioId: criterio.id, puntaje: 1 })),
      calificada_por: "2",
    });
    assert.equal(guardada.statusCode, 200, guardada.body);
    const { rows } = await pool.query(
      "select e.alumno_id, c.calificada_por from entregas e join calificaciones c on c.entrega_id = e.id where e.id = $1",
      [respuesta.json().id],
    );
    assert.equal(String(rows[0].alumno_id), "3");
    assert.equal(String(rows[0].calificada_por), "1");
  });
});
