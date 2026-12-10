import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

const DB = "algo_plataforma_entregas_test";
let pool: Pool;
let app: FastifyInstance;
let teacher: string;
let other: string;
let student: string;

async function login(email: string): Promise<string> {
  const response = await app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email, password: "utp1234" },
  });
  assert.equal(response.statusCode, 200, response.body);
  return response.json().token;
}

function request(
  method: "GET" | "POST" | "PUT" | "DELETE",
  url: string,
  token = teacher,
  payload?: unknown,
) {
  return app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${token}` },
    ...(payload === undefined ? {} : { payload: payload as object }),
  });
}

function ahora(margenHoras = 1): { ventanaInicio: string; ventanaFin: string } {
  return {
    ventanaInicio: new Date(Date.now() - margenHoras * 3_600_000).toISOString(),
    ventanaFin: new Date(Date.now() + margenHoras * 3_600_000).toISOString(),
  };
}

async function crearActividad(overrides: Record<string, unknown> = {}) {
  const response = await request("POST", "/actividades", teacher, {
    tipo: "tarea",
    estado: "publicada",
    titulo: "Actividad con entregas",
    seccionId: "1",
    instrucciones: "Resuelve el algoritmo indicado.",
    ...ahora(),
    rubrica: [
      { nombre: "Lógica", maxPuntos: 7, descripcion: "Resuelve el caso" },
      { nombre: "Estilo", maxPuntos: 3, descripcion: "Legibilidad PSeInt" },
    ],
    ...overrides,
  });
  assert.equal(response.statusCode, 201, response.body);
  return response.json() as { id: string; rubrica: Array<{ id: string; nombre: string; maxPuntos: number }> };
}

async function entregar(assignmentId: string, codigo: string, incidencias?: unknown[], token = student) {
  return request("POST", "/entregas", token, {
    assignmentId,
    codigo,
    ...(incidencias === undefined ? {} : { incidencias }),
  });
}

before(async () => {
  pool = await resetTestDatabase(DB);
  app = await buildServer({
    pool,
    config: loadConfig({ NODE_ENV: "test", DATABASE_URL: testDatabaseUrl(DB) }),
  });
  await app.ready();
  teacher = await login("docente@utp.edu");
  other = await login("lucia.ramos@utp.edu");
  student = await login("alumno@utp.edu");
});
after(async () => {
  if (app) await app.close();
  if (pool) await pool.end();
});

describe("real entregas, calificaciones e incidencias", () => {
  it("persists a delivery with visibility incidents and scopes reads to the session", async () => {
    const actividad = await crearActividad();
    const en = new Date().toISOString();

    const entrega = await entregar(actividad.id, "Algoritmo A\n  Escribir 1\nFinAlgoritmo", [
      { tipo: "tab-hide", en },
      { tipo: "blur", en },
    ]);
    assert.equal(entrega.statusCode, 201, entrega.body);
    const guardada = entrega.json();
    assert.match(guardada.id, /^\d+$/);
    assert.equal(guardada.alumnoId, "3");
    assert.equal(guardada.seccionId, "1");
    assert.equal(guardada.assignmentTitulo, "Actividad con entregas");
    assert.equal(guardada.calificada, false);
    assert.equal(guardada.incidencias, 2);
    assert.equal(guardada.notaFinal, undefined);

    const mias = await request("GET", "/entregas/mias", student);
    assert.equal(mias.statusCode, 200, mias.body);
    assert.ok(mias.json().some((e: { id: string }) => e.id === guardada.id));
    assert.ok(mias.json().every((e: { alumnoId: string }) => e.alumnoId === "3"));

    const docente = await request("GET", "/entregas?seccionId=1", teacher);
    assert.equal(docente.statusCode, 200, docente.body);
    assert.ok(docente.json().some((e: { id: string }) => e.id === guardada.id));

    assert.equal((await request("GET", "/entregas?seccionId=1", other)).statusCode, 403);
    assert.equal((await request("GET", "/entregas?seccionId=1", student)).statusCode, 403);
    assert.equal((await request("GET", "/entregas/mias", teacher)).statusCode, 403);
    assert.equal((await request("GET", "/entregas", teacher)).statusCode, 400);
    assert.equal((await request("GET", `/entregas/${guardada.id}`, other)).statusCode, 404);
    assert.equal((await app.inject({ method: "GET", url: "/entregas/mias" })).statusCode, 401);
  });

  it("takes the alumnus from the session, not from the payload", async () => {
    const actividad = await crearActividad({ titulo: "Autoridad de sesión" });
    const respuesta = await request("POST", "/entregas", student, {
      assignmentId: actividad.id,
      codigo: "Algoritmo B\nFinAlgoritmo",
      alumnoId: "4",
    });
    assert.equal(respuesta.statusCode, 201, respuesta.body);
    assert.equal(respuesta.json().alumnoId, "3");
  });

  it("allows one replacement before grading and rejects it afterwards", async () => {
    const actividad = await crearActividad({ titulo: "Re-entrega" });
    const en = new Date().toISOString();
    const primera = await entregar(actividad.id, "Algoritmo Primera\nFinAlgoritmo", [{ tipo: "blur", en }]);
    assert.equal(primera.statusCode, 201, primera.body);
    const id = primera.json().id;

    const segunda = await entregar(actividad.id, "Algoritmo Segunda\nFinAlgoritmo", [{ tipo: "tab-hide", en }]);
    assert.equal(segunda.statusCode, 201, segunda.body);
    assert.equal(segunda.json().id, id, "la re-entrega reutiliza la misma fila");
    assert.equal(segunda.json().codigo, "Algoritmo Segunda\nFinAlgoritmo");
    assert.equal(segunda.json().incidencias, 1, "las incidencias se reemplazan, no se acumulan");

    const calificada = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: actividad.rubrica.map((criterio) => ({
        criterioId: criterio.id,
        puntaje: criterio.maxPuntos,
      })),
    });
    assert.equal(calificada.statusCode, 200, calificada.body);
    assert.equal(calificada.json().notaFinal, 10);
    assert.equal(calificada.json().calificada, true);

    const antes = (await request("GET", `/entregas/${id}`, student)).json();
    const rechazada = await entregar(actividad.id, "Algoritmo Tercera\nFinAlgoritmo");
    assert.equal(rechazada.statusCode, 409, rechazada.body);
    assert.match(rechazada.json().error.mensaje, /ya fue calificada/);
    assert.deepEqual((await request("GET", `/entregas/${id}`, student)).json(), antes);
  });

  it("requires the full rubric and rejects out-of-range scores without touching data", async () => {
    const actividad = await crearActividad({ titulo: "Rúbrica completa" });
    const entrega = await entregar(actividad.id, "Algoritmo R\nFinAlgoritmo");
    assert.equal(entrega.statusCode, 201, entrega.body);
    const id = entrega.json().id;
    const antes = (await request("GET", `/entregas/${id}`, teacher)).json();

    const incompleta = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: [{ criterioId: actividad.rubrica[0].id, puntaje: 7 }],
    });
    assert.equal(incompleta.statusCode, 400, incompleta.body);

    const fueraDeRango = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: [
        { criterioId: actividad.rubrica[0].id, puntaje: 8 },
        { criterioId: actividad.rubrica[1].id, puntaje: 3 },
      ],
    });
    assert.equal(fueraDeRango.statusCode, 400, fueraDeRango.body);
    assert.match(fueraDeRango.json().error.mensaje, /Lógica/);
    assert.deepEqual((await request("GET", `/entregas/${id}`, teacher)).json(), antes);

    const completa = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: [
        { criterioId: actividad.rubrica[0].id, puntaje: 6 },
        { criterioId: actividad.rubrica[1].id, puntaje: 2.5 },
      ],
      feedback: "Buen trabajo",
    });
    assert.equal(completa.statusCode, 200, completa.body);
    assert.equal(completa.json().notaFinal, 8.5);
    assert.equal(completa.json().notaManual, undefined);
    assert.equal(completa.json().feedback, "Buen trabajo");
    assert.deepEqual(
      completa.json().detalleRubrica.map((fila: { puntaje: number }) => fila.puntaje),
      [6, 2.5],
    );
  });

  it("requires a direct 0-20 note when the activity has no rubric and allows regrading", async () => {
    const actividad = await crearActividad({ titulo: "Nota directa", rubrica: [] });
    const entrega = await entregar(actividad.id, "Algoritmo N\nFinAlgoritmo");
    assert.equal(entrega.statusCode, 201, entrega.body);
    const id = entrega.json().id;

    const sinNota = await request("PUT", `/entregas/${id}/calificacion`, teacher, { feedback: "Falta nota" });
    assert.equal(sinNota.statusCode, 400, sinNota.body);

    const imposible = await request("PUT", `/entregas/${id}/calificacion`, teacher, { notaManual: 25 });
    assert.equal(imposible.statusCode, 400, imposible.body);

    const nota = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      notaManual: 15.5,
      feedback: "Correcto",
    });
    assert.equal(nota.statusCode, 200, nota.body);
    assert.equal(nota.json().notaManual, 15.5);
    assert.equal(nota.json().notaFinal, 15.5);

    const recalificada = await request("PUT", `/entregas/${id}/calificacion`, teacher, { notaManual: 18 });
    assert.equal(recalificada.statusCode, 200, recalificada.body);
    assert.equal(recalificada.json().notaFinal, 18);
    assert.equal(recalificada.json().feedback, undefined);
  });

  it("only grades within the teacher's own section and only enrolled students deliver", async () => {
    const actividad = await crearActividad({ titulo: "Solo sección propia" });
    const entrega = await entregar(actividad.id, "Algoritmo S\nFinAlgoritmo");
    assert.equal(entrega.statusCode, 201, entrega.body);
    const id = entrega.json().id;
    const nota = { detalleRubrica: actividad.rubrica.map((c) => ({ criterioId: c.id, puntaje: 1 })) };

    assert.equal((await request("PUT", `/entregas/${id}/calificacion`, student, nota)).statusCode, 403);
    assert.equal((await request("PUT", `/entregas/${id}/calificacion`, other, nota)).statusCode, 404);
    assert.equal((await request("PUT", "/entregas/999999/calificacion", teacher, nota)).statusCode, 404);

    const ajena = await crearActividad({ titulo: "Actividad de otra sección", seccionId: "2" });
    const noMatriculado = await entregar(ajena.id, "Algoritmo X\nFinAlgoritmo");
    assert.equal(noMatriculado.statusCode, 403, noMatriculado.body);
    assert.equal((await entregar(ajena.id, "Algoritmo X\nFinAlgoritmo", undefined, other)).statusCode, 403);
  });

  it("rejects drafts and closed windows without creating deliveries", async () => {
    const antes = (await request("GET", "/entregas/mias", student)).json().length;

    const borrador = await crearActividad({ titulo: "Borrador", estado: "borrador" });
    const enBorrador = await entregar(borrador.id, "Algoritmo D\nFinAlgoritmo");
    assert.equal(enBorrador.statusCode, 400, enBorrador.body);
    assert.match(enBorrador.json().error.mensaje, /no está publicada/);

    const vencida = await crearActividad({
      titulo: "Ventana cerrada",
      ventanaInicio: new Date(Date.now() - 7_200_000).toISOString(),
      ventanaFin: new Date(Date.now() - 3_600_000).toISOString(),
    });
    const cerrada = await entregar(vencida.id, "Algoritmo V\nFinAlgoritmo");
    assert.equal(cerrada.statusCode, 409, cerrada.body);
    assert.match(cerrada.json().error.mensaje, /ventana/);

    const futura = await crearActividad({
      titulo: "Ventana futura",
      ventanaInicio: new Date(Date.now() + 3_600_000).toISOString(),
      ventanaFin: new Date(Date.now() + 7_200_000).toISOString(),
    });
    assert.equal((await entregar(futura.id, "Algoritmo F\nFinAlgoritmo")).statusCode, 409);
    assert.equal((await entregar("999999", "Algoritmo G\nFinAlgoritmo")).statusCode, 404);
    assert.equal((await entregar("no-es-id", "Algoritmo G\nFinAlgoritmo")).statusCode, 400);

    assert.equal((await request("GET", "/entregas/mias", student)).json().length, antes);
  });

  it("lets the browser preflight through and grades after it", async () => {
    const actividad = await crearActividad({ titulo: "Preflight de calificación" });
    const entrega = await entregar(actividad.id, "Algoritmo P\nFinAlgoritmo");
    assert.equal(entrega.statusCode, 201, entrega.body);
    const id = entrega.json().id as string;
    const origin = "http://localhost:5173";

    const preflight = await app.inject({
      method: "OPTIONS",
      url: `/entregas/${id}/calificacion`,
      headers: {
        origin,
        "access-control-request-method": "PUT",
        "access-control-request-headers": "authorization,content-type",
      },
    });
    assert.equal(preflight.statusCode, 204);
    assert.ok(
      String(preflight.headers["access-control-allow-methods"]).split(",").map((v) => v.trim()).includes("PUT"),
      `el navegador bloquearía el PUT: "${preflight.headers["access-control-allow-methods"]}"`,
    );

    const nota = await app.inject({
      method: "PUT",
      url: `/entregas/${id}/calificacion`,
      headers: { authorization: `Bearer ${teacher}`, origin },
      payload: {
        detalleRubrica: actividad.rubrica.map((criterio) => ({
          criterioId: criterio.id,
          puntaje: 1,
        })),
      },
    });
    assert.equal(nota.statusCode, 200, nota.body);
    assert.equal(nota.json().notaFinal, 2);
  });

  it("guarda y devuelve el código byte a byte en todas las lecturas", async () => {
    const actividad = await crearActividad({ titulo: "Ida y vuelta del código" });
    // Multilínea, CRLF, tabulador, tildes, emoji, comillas, <, >, & y espacios finales.
    const codigo = [
      "Algoritmo IdaVuelta",
      "  Definir nombre Como Cadena",
      "\tDefinir nota Como Real // pestaña y comentario",
      "  nombre <- \"Ana & <Luis>\"",
      "  nota <- 18.5",
      "  Escribir 'Hola ', nombre, \" -> \", nota",
      "  // áéíóú ñ 😀   ",
      "FinAlgoritmo",
      "",
    ].join("\r\n");
    const codigoNuevo = codigo.replace("18.5", "20").replace("IdaVuelta", "IdaVuelta2");

    const creada = await entregar(actividad.id, codigo);
    assert.equal(creada.statusCode, 201, creada.body);
    const guardada = creada.json();
    const id = guardada.id as string;
    assert.equal(guardada.codigo, codigo, "la respuesta del POST conserva el código");

    const mias = await request("GET", "/entregas/mias", student);
    assert.equal(mias.statusCode, 200, mias.body);
    assert.equal(
      (mias.json() as Array<{ id: string; codigo: string }>).find((e) => e.id === id)?.codigo,
      codigo,
      "la lista del alumno conserva el código",
    );

    const detalleAlumno = await request("GET", `/entregas/${id}`, student);
    assert.equal(detalleAlumno.statusCode, 200, detalleAlumno.body);
    assert.equal(detalleAlumno.json().codigo, codigo, "el detalle del alumno conserva el código");

    const listaDocente = await request("GET", "/entregas?seccionId=1", teacher);
    assert.equal(listaDocente.statusCode, 200, listaDocente.body);
    assert.equal(
      (listaDocente.json() as Array<{ id: string; codigo: string }>).find((e) => e.id === id)?.codigo,
      codigo,
      "la lista del docente conserva el código",
    );

    const detalleDocente = await request("GET", `/entregas/${id}`, teacher);
    assert.equal(detalleDocente.statusCode, 200, detalleDocente.body);
    assert.equal(detalleDocente.json().codigo, codigo, "el detalle del docente conserva el código");

    const { rows } = await pool.query<{ codigo: string }>(
      "select codigo from entregas where id = $1",
      [id],
    );
    assert.equal(rows[0]?.codigo, codigo, "la base guarda el texto exacto");

    const reentrega = await entregar(actividad.id, codigoNuevo);
    assert.equal(reentrega.statusCode, 201, reentrega.body);
    assert.equal(reentrega.json().id, id, "la re-entrega reutiliza la misma fila");
    assert.equal(reentrega.json().codigo, codigoNuevo);

    const calificada = await request("PUT", `/entregas/${id}/calificacion`, teacher, {
      detalleRubrica: actividad.rubrica.map((criterio) => ({
        criterioId: criterio.id,
        puntaje: 1,
      })),
    });
    assert.equal(calificada.statusCode, 200, calificada.body);
    assert.equal(calificada.json().codigo, codigoNuevo, "calificar no toca el código");

    const despues = await request("GET", `/entregas/${id}`, student);
    assert.equal(despues.statusCode, 200, despues.body);
    assert.equal(despues.json().codigo, codigoNuevo, "la lectura posterior conserva el código");
  });
});
