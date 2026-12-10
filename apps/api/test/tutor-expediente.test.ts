import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import {
  construirExpediente,
  type Expediente,
} from "../src/tutor/expediente.js";
import {
  bloqueExpediente,
  crearTutorOpenAI,
  type MaterialContexto,
  type TutorPrompt,
  type TutorProvider,
} from "../src/tutor/provider.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

const DB = "algo_plataforma_expediente_test";
const CLAVE = "sk-expediente-no-filtrar-0123456789";
const MODELO = "gpt-6-luna";
const DOCENTE = 1;

/** Alumno con datos propios: 5 pendientes, 4 entregas y 4 prácticas. */
const PROPIO = { id: "901", email: "expediente.propio@utp.edu", seccion: "4" };
/** Alumno con más datos (secciones 4 y 5): sus filas no pueden aparecer en las del otro. */
const AJENO = { id: "902", email: "expediente.ajeno@utp.edu", seccion: "4" };
/** Alumno con 12 pendientes y 12 entregas: prueba los topes. */
const TOPES = { id: "903", email: "expediente.topes@utp.edu", seccion: "6" };
/** Alumno matriculado en una sección sin actividades ni entregas. */
const VACIO = { id: "904", email: "expediente.vacio@utp.edu", seccion: "7" };
/** Alumno con 12 prácticas: prueba el tope de prácticas. */
const PRACTICAS = { id: "905", email: "expediente.practicas@utp.edu", seccion: "8" };

/**
 * Fixture del expediente. Las fechas son relativas a `now()` para que
 * `vencida` y el orden por vencimiento sean deterministas en cualquier corrida.
 */
const FIXTURES = `
insert into usuarios (id, nombre, email, password_hash, rol) values
    (901, 'Alumno Propio', 'expediente.propio@utp.edu',
     crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (902, 'Alumno Ajeno', 'expediente.ajeno@utp.edu',
     crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (903, 'Alumno Topes', 'expediente.topes@utp.edu',
     crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (904, 'Alumno Vacío', 'expediente.vacio@utp.edu',
     crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (905, 'Alumno Prácticas', 'expediente.practicas@utp.edu',
     crypt('utp1234', gen_salt('bf', 8)), 'alumno');

insert into secciones (id, codigo, horario, docente_id) values
    (4, 'E4', 'Lun 07:00', ${DOCENTE}),
    (5, 'E5', 'Mar 07:00', ${DOCENTE}),
    (6, 'E6', 'Mié 07:00', ${DOCENTE}),
    (7, 'E7', 'Jue 07:00', ${DOCENTE}),
    (8, 'E8', 'Vie 07:00', ${DOCENTE});

insert into matriculas (usuario_id, seccion_id, estado, matriculado_en) values
    (901, 4, 'activo', now() - interval '60 days'),
    (902, 4, 'activo', now() - interval '60 days'),
    (902, 5, 'activo', now() - interval '61 days'),
    (903, 6, 'activo', now() - interval '60 days'),
    (904, 7, 'activo', now() - interval '60 days'),
    (905, 8, 'activo', now() - interval '60 days');

-- Sección 4: datos del alumno propio y una actividad entregada sólo por el ajeno.
insert into actividades
    (id, tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, creado_por)
values
    (1001, 'practica', 'publicada', 'Práctica 1: promedio', 4,
     'Lee tres notas y calcula el promedio.',
     now() - interval '30 days', now() + interval '10 days', ${DOCENTE}),
    (1002, 'practica', 'publicada', 'Práctica 2: condicionales', 4,
     'Clasifica un número con Si/SiNo.',
     now() - interval '30 days', now() + interval '2 days', ${DOCENTE}),
    (1003, 'practica', 'publicada', 'Práctica 3: bucles', 4,
     'Suma los primeros N números.',
     now() - interval '30 days', now() - interval '5 days', ${DOCENTE}),
    (1004, 'practica', 'publicada', 'Práctica 4: trabajo en parejas', 4,
     'Sólo la entregó el otro alumno.',
     now() - interval '30 days', now() + interval '12 days', ${DOCENTE}),
    (1005, 'practica', 'borrador', 'Práctica 5: sin publicar', 4,
     'Nunca visible para el alumno.',
     now() - interval '30 days', now() + interval '20 days', ${DOCENTE}),
    (1006, 'tarea', 'publicada', 'Tarea futura: arreglos', 4,
     'Recorre un arreglo de notas.',
     now() - interval '30 days', now() + interval '5 days', ${DOCENTE}),
    (1007, 'tarea', 'publicada', 'Tarea pasada: matrices', 4,
     'Recorre una matriz.',
     now() - interval '30 days', now() - interval '2 days', ${DOCENTE}),
    (1008, 'tarea', 'publicada', 'Tarea entregada: subalgoritmos', 4,
     'Función que devuelve el mayor.',
     now() - interval '30 days', now() + interval '7 days', ${DOCENTE}),
    (1009, 'examen', 'publicada', 'Examen parcial: secuencias', 4,
     'Examen en sala, sin tutor.',
     now() - interval '30 days', now() + interval '1 day', ${DOCENTE}),
    (1010, 'examen', 'cerrada', 'Examen final: condicionales', 4,
     'Examen en sala, sin tutor.',
     now() - interval '30 days', now() - interval '8 days', ${DOCENTE});

-- Sección 5: datos exclusivos del otro alumno.
insert into actividades
    (id, tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, creado_por)
values
    (1101, 'examen', 'publicada', 'Examen ajeno: redes', 5,
     'Sólo para el otro alumno.',
     now() - interval '30 days', now() + interval '3 days', ${DOCENTE}),
    (1102, 'tarea', 'publicada', 'Pendiente ajena 1', 5, 'Sólo para el otro alumno.',
     now() - interval '30 days', now() + interval '4 days', ${DOCENTE}),
    (1103, 'tarea', 'publicada', 'Pendiente ajena 2', 5, 'Sólo para el otro alumno.',
     now() - interval '30 days', now() + interval '5 days', ${DOCENTE}),
    (1104, 'tarea', 'publicada', 'Pendiente ajena 3', 5, 'Sólo para el otro alumno.',
     now() - interval '30 days', now() + interval '6 days', ${DOCENTE}),
    (1105, 'tarea', 'publicada', 'Pendiente ajena 4', 5, 'Sólo para el otro alumno.',
     now() - interval '30 days', now() + interval '7 days', ${DOCENTE}),
    (1106, 'tarea', 'publicada', 'Pendiente ajena 5', 5, 'Sólo para el otro alumno.',
     now() - interval '30 days', now() + interval '8 days', ${DOCENTE});

insert into entregas (id, actividad_id, alumno_id, codigo, entregado_en) values
    (2001, 1002, 901, 'Algoritmo Clasificar', now() - interval '3 hours'),
    (2002, 1003, 901, 'Algoritmo Sumar', now() - interval '5 hours'),
    (2003, 1008, 901, 'Funcion Mayor', now() - interval '1 day'),
    (2004, 1010, 901, 'Algoritmo Examen', now() - interval '10 days'),
    (2005, 1004, 902, 'Algoritmo Parejas', now() - interval '2 days'),
    (2006, 1101, 902, 'Algoritmo Redes', now() - interval '4 days');

insert into calificaciones (entrega_id, nota_manual, feedback, calificada_por, calificada_en) values
    (2002, 16, 'Buen bucle.', ${DOCENTE}, now() - interval '4 hours'),
    (2004, 18, 'Correcto.', ${DOCENTE}, now() - interval '9 days'),
    (2005, 3.5, 'Falta trabajo.', ${DOCENTE}, now() - interval '1 day'),
    (2006, 7.25, 'Aprobado.', ${DOCENTE}, now() - interval '3 days');

-- Sección 6: 12 pendientes sin entrega y 12 entregas (6 calificadas).
insert into actividades
    (id, tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, creado_por)
select 1200 + i, 'tarea', 'publicada', 'Tarea pendiente ' || i, 6,
       'Enunciado de la tarea.',
       now() - interval '30 days', now() + (i || ' days')::interval, ${DOCENTE}
  from generate_series(1, 12) as i;

insert into actividades
    (id, tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, creado_por)
select 1300 + i, 'tarea', 'cerrada', 'Tarea entregada ' || i, 6,
       'Enunciado de la tarea.',
       now() - interval '30 days', now() - interval '10 days', ${DOCENTE}
  from generate_series(1, 12) as i;

insert into entregas (id, actividad_id, alumno_id, codigo, entregado_en)
select 2300 + i, 1300 + i, 903, 'Algoritmo Prueba', now() - (i || ' hours')::interval
  from generate_series(1, 12) as i;

insert into calificaciones (entrega_id, nota_manual, feedback, calificada_por, calificada_en)
select 2300 + i, 10 + i, 'Feedback de la entrega.', ${DOCENTE}, now() - interval '1 hour'
  from generate_series(1, 6) as i;

-- Sección 8: 12 prácticas para probar el tope de prácticas.
insert into actividades
    (id, tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, creado_por)
select 1500 + i, 'practica', 'publicada', 'Práctica tope ' || i, 8,
       'Enunciado de la práctica.',
       now() - interval '30 days', now() + (i || ' days')::interval, ${DOCENTE}
  from generate_series(1, 12) as i;
`;

let pool: Pool;
let app: FastifyInstance;
/** App con el pool espiado: registra (y puede hacer fallar) las queries del expediente. */
let appEspia: FastifyInstance;
let tokens: Record<string, string> = {};

const llamadas: TutorPrompt[] = [];
const consultasExpediente: string[] = [];
let fallarExpediente = false;

/** Proveedor falso: nunca toca la red y registra el prompt exacto que recibió. */
const proveedorFalso: TutorProvider = {
  async responder(prompt) {
    llamadas.push(prompt);
    return "respuesta de prueba";
  },
};

/** Detecta las consultas del expediente por las tablas que lee. */
const PATRON_EXPEDIENTE = /from\s+actividades|from\s+v_notas_entregas/i;

function poolEspia(real: Pool): Pool {
  return new Proxy(real, {
    get(objetivo, propiedad, receptor) {
      if (propiedad === "query") {
        return (texto: unknown, ...resto: unknown[]) => {
          const sql = typeof texto === "string" ? texto : "";
          if (PATRON_EXPEDIENTE.test(sql)) {
            consultasExpediente.push(sql);
            if (fallarExpediente) {
              throw new Error("fallo simulado al construir el expediente");
            }
          }
          const consultar = objetivo.query.bind(objetivo) as (
            ...args: unknown[]
          ) => Promise<unknown>;
          return consultar(texto, ...resto);
        };
      }
      const valor = Reflect.get(objetivo, propiedad, receptor);
      return typeof valor === "function" ? valor.bind(objetivo) : valor;
    },
  }) as unknown as Pool;
}

async function login(instancia: FastifyInstance, email: string): Promise<string> {
  const res = await instancia.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email, password: "utp1234" },
  });
  assert.equal(res.statusCode, 200, `login de ${email}: ${res.body}`);
  const token = (res.json() as { token?: unknown }).token;
  assert.equal(typeof token, "string", `token de sesión para ${email}`);
  return token as string;
}

function preguntar(
  instancia: FastifyInstance,
  token: string,
  payload: unknown,
) {
  return instancia.inject({
    method: "POST",
    url: "/tutor/ask",
    headers: { authorization: `Bearer ${token}` },
    payload: payload as object,
  });
}

function ultimaLlamada(): TutorPrompt {
  const prompt = llamadas.at(-1);
  assert.ok(prompt, "el proveedor recibió la consulta");
  return prompt;
}

function expedienteDe(prompt: TutorPrompt): Expediente {
  assert.ok(prompt.expediente, "la consulta lleva el expediente del alumno");
  return prompt.expediente;
}

/** Trozo del mensaje entre dos encabezados del bloque de situación. */
function seccion(input: string, desde: string, hasta: string): string {
  const inicio = input.indexOf(desde);
  assert.ok(inicio >= 0, `el bloque «${desde}» está en el mensaje`);
  const fin = input.indexOf(hasta, inicio);
  assert.ok(fin > inicio, `el bloque «${desde}» termina antes de «${hasta}»`);
  return input.slice(inicio, fin);
}

const MATERIALES: MaterialContexto[] = [
  {
    etiqueta: "S4-C1",
    semana: 4,
    claseId: "7",
    titulo: "Variables",
    texto: "Una variable se declara con Definir.",
  },
];

const fetchOriginal = globalThis.fetch;

/**
 * Renderiza el mensaje que viaja al proveedor sustituyendo `fetch`: la suite
 * verifica el texto del prompt sin tocar la red.
 */
async function renderizar(
  expediente: Expediente | undefined,
): Promise<{ instructions: string; input: string }> {
  const capturada = { instructions: "", input: "" };
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    const cuerpo = JSON.parse(String(init?.body ?? "{}")) as {
      instructions?: unknown;
      input?: unknown;
    };
    capturada.instructions =
      typeof cuerpo.instructions === "string" ? cuerpo.instructions : "";
    capturada.input = typeof cuerpo.input === "string" ? cuerpo.input : "";
    return Response.json({
      output: [
        { type: "message", content: [{ type: "output_text", text: "ok" }] },
      ],
    });
  }) as unknown as typeof fetch;

  const proveedor = crearTutorOpenAI({
    apiKey: CLAVE,
    model: MODELO,
    baseUrl: "http://127.0.0.1:9/v1",
    timeoutMs: 1000,
  });
  await proveedor.responder({
    pregunta: "¿cómo declaro una variable?",
    modo: "estudio",
    materiales: MATERIALES,
    sinCoincidencia: false,
    ...(expediente === undefined ? {} : { expediente }),
  });

  return { instructions: capturada.instructions, input: capturada.input };
}

before(async () => {
  pool = await resetTestDatabase(DB);
  await pool.query(FIXTURES);

  const config = loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: testDatabaseUrl(DB),
    OPENAI_API_KEY: CLAVE,
    OPENAI_MODEL: MODELO,
  });

  app = await buildServer({ config, pool, tutor: proveedorFalso });
  await app.ready();

  appEspia = await buildServer({
    config,
    pool: poolEspia(pool),
    tutor: proveedorFalso,
  });
  await appEspia.ready();

  tokens = {
    [PROPIO.id]: await login(app, PROPIO.email),
    [AJENO.id]: await login(app, AJENO.email),
    [VACIO.id]: await login(app, VACIO.email),
  };
});

after(async () => {
  await app.close();
  await appEspia.close();
  await pool.end();
});

beforeEach(() => {
  llamadas.length = 0;
  consultasExpediente.length = 0;
  fallarExpediente = false;
});

afterEach(() => {
  globalThis.fetch = fetchOriginal;
});


/** Mismo formato que `bloqueExpediente`: el bloque no debe llevar ISO. */
function legible(iso: string, conHora = false): string {
  const momento = new Date(iso);
  const dia = momento
    .toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" })
    .replace(/\./g, "");
  if (!conHora) return dia;
  const hora = momento.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  return `${dia}, ${hora}`;
}

describe("expediente del tutor — datos del propio alumno", () => {
  it("lista sus pendientes con vencimiento y excluye lo entregado", async () => {
    const res = await preguntar(app, tokens[PROPIO.id]!, {
      pregunta: "¿qué me falta entregar?",
      modo: "estudio",
      seccionId: PROPIO.seccion,
    });
    assert.equal(res.statusCode, 200, res.body);

    const expediente = expedienteDe(ultimaLlamada());
    assert.deepEqual(
      expediente.pendientes.map((fila) => fila.titulo),
      [
        "Tarea pasada: matrices",
        "Examen parcial: secuencias",
        "Tarea futura: arreglos",
        "Práctica 1: promedio",
        "Práctica 4: trabajo en parejas",
      ],
      "pendientes ordenadas por vencimiento más cercano",
    );
    assert.deepEqual(
      expediente.pendientes.map((fila) => fila.tipo),
      ["tarea", "examen", "tarea", "practica", "practica"],
    );
    assert.deepEqual(
      expediente.pendientes.map((fila) => fila.vencida),
      [true, false, false, false, false],
    );
    for (const fila of expediente.pendientes) {
      assert.equal(
        new Date(fila.ventanaFin).toISOString(),
        fila.ventanaFin,
        "la fecha de vencimiento viaja en ISO",
      );
    }
    assert.equal(expediente.resumen.pendientes, 5);

    // Lo entregado no es pendiente y el borrador nunca aparece.
    const pendientes = expediente.pendientes.map((fila) => fila.titulo);
    assert.ok(!pendientes.includes("Tarea entregada: subalgoritmos"));
    assert.ok(!pendientes.includes("Práctica 5: sin publicar"));
  });

  it("muestra sus notas con nota final y el caso por calificar", async () => {
    const res = await preguntar(app, tokens[PROPIO.id]!, {
      pregunta: "¿cómo van mis notas?",
      modo: "estudio",
      seccionId: PROPIO.seccion,
    });
    assert.equal(res.statusCode, 200, res.body);

    const expediente = expedienteDe(ultimaLlamada());
    assert.deepEqual(
      expediente.notas.map((fila) => fila.titulo),
      [
        "Práctica 2: condicionales",
        "Práctica 3: bucles",
        "Tarea entregada: subalgoritmos",
        "Examen final: condicionales",
      ],
      "notas ordenadas por entrega más reciente",
    );
    assert.deepEqual(
      expediente.notas.map((fila) => fila.notaFinal),
      [null, 16, null, 18],
    );
    assert.deepEqual(
      expediente.notas.map((fila) => fila.revisada),
      [false, true, false, true],
    );
    assert.equal(typeof expediente.notas[1]!.notaFinal, "number");
    for (const fila of expediente.notas) {
      assert.equal(new Date(fila.entregadoEn).toISOString(), fila.entregadoEn);
    }
    assert.equal(expediente.resumen.porCalificar, 2);
    assert.equal(expediente.resumen.calificadas, 2);
  });

  it("resume sus prácticas en sin_entrega, entregada y calificada", async () => {
    const res = await preguntar(app, tokens[PROPIO.id]!, {
      pregunta: "¿cómo van mis prácticas?",
      modo: "practica",
      seccionId: PROPIO.seccion,
    });
    assert.equal(res.statusCode, 200, res.body);

    const expediente = expedienteDe(ultimaLlamada());
    assert.deepEqual(
      expediente.practicas.map((fila) => [fila.titulo, fila.estado]),
      [
        ["Práctica 3: bucles", "calificada"],
        ["Práctica 2: condicionales", "entregada"],
        ["Práctica 1: promedio", "sin_entrega"],
        ["Práctica 4: trabajo en parejas", "sin_entrega"],
      ],
      "la entrega de otro alumno no marca la práctica como entregada",
    );
    assert.equal(expediente.resumen.practicas, 4);
  });

  it("no mezcla filas de otro alumno aunque ese alumno tenga más datos", async () => {
    const res = await preguntar(app, tokens[PROPIO.id]!, {
      pregunta: "¿qué tengo pendiente y cómo voy?",
      modo: "estudio",
      seccionId: PROPIO.seccion,
    });
    assert.equal(res.statusCode, 200, res.body);

    const propio = expedienteDe(ultimaLlamada());
    assert.deepEqual(propio.resumen, {
      pendientes: 5,
      porCalificar: 2,
      calificadas: 2,
      practicas: 4,
    });
    assert.ok(
      !propio.notas.some((fila) => fila.notaFinal === 3.5 || fila.notaFinal === 7.25),
      "las notas del otro alumno no entran",
    );

    const ajeno = await construirExpediente(pool, {
      usuarioId: AJENO.id,
      secciones: [AJENO.seccion, "5"],
    });
    assert.ok(
      ajeno.pendientes.length > propio.pendientes.length,
      "el otro alumno tiene más pendientes",
    );
    assert.deepEqual(
      ajeno.notas.map((fila) => fila.notaFinal),
      [3.5, 7.25],
      "y también sus propias notas",
    );
    assert.ok(
      !ajeno.notas.some((fila) => fila.notaFinal === 18),
      "la nota 18 del alumno propio no aparece en el ajeno",
    );
  });

  it("un alumno sin datos recibe respuesta con el expediente vacío", async () => {
    const res = await preguntar(app, tokens[VACIO.id]!, {
      pregunta: "¿qué tengo pendiente?",
      modo: "estudio",
      seccionId: VACIO.seccion,
    });
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(
      (res.json() as { respuesta?: unknown }).respuesta,
      "respuesta de prueba",
    );
    assert.equal(llamadas.length, 1);

    const expediente = expedienteDe(ultimaLlamada());
    assert.deepEqual(expediente, {
      pendientes: [],
      notas: [],
      practicas: [],
      resumen: { pendientes: 0, porCalificar: 0, calificadas: 0, practicas: 0 },
    });
  });
});

describe("expediente del tutor — topes de filas", () => {
  it("corta pendientes, notas y prácticas en 10 y cuenta el total real", async () => {
    const topes = await construirExpediente(pool, {
      usuarioId: TOPES.id,
      secciones: [TOPES.seccion],
    });
    assert.equal(topes.pendientes.length, 10);
    assert.deepEqual(
      topes.pendientes.map((fila) => fila.titulo),
      Array.from({ length: 10 }, (_, i) => `Tarea pendiente ${i + 1}`),
      "las 10 más urgentes por vencimiento",
    );
    assert.equal(topes.resumen.pendientes, 12);

    assert.equal(topes.notas.length, 10);
    assert.deepEqual(
      topes.notas.map((fila) => fila.titulo),
      Array.from({ length: 10 }, (_, i) => `Tarea entregada ${i + 1}`),
      "las 10 entregas más recientes",
    );
    assert.equal(topes.notas[0]!.notaFinal, 11);
    assert.equal(topes.notas[0]!.revisada, true);
    assert.equal(topes.notas[9]!.notaFinal, null);
    assert.equal(topes.resumen.porCalificar, 6);
    assert.equal(topes.resumen.calificadas, 6);

    const practicas = await construirExpediente(pool, {
      usuarioId: PRACTICAS.id,
      secciones: [PRACTICAS.seccion],
    });
    assert.equal(practicas.practicas.length, 10);
    assert.deepEqual(
      practicas.practicas.map((fila) => fila.titulo),
      Array.from({ length: 10 }, (_, i) => `Práctica tope ${i + 1}`),
    );
    assert.equal(practicas.resumen.practicas, 12);
  });
});

describe("POST /tutor/ask — rechazos y degradación", () => {
  it("una consulta rechazada no arma expediente ni llama al proveedor", async () => {
    const seccionAjena = await preguntar(appEspia, tokens[PROPIO.id]!, {
      pregunta: "¿qué me falta entregar?",
      modo: "estudio",
      seccionId: "5",
    });
    assert.equal(seccionAjena.statusCode, 403);
    assert.equal(seccionAjena.json().error.codigo, "no_autorizado");

    const evaluacion = await preguntar(appEspia, tokens[PROPIO.id]!, {
      pregunta: "¿qué me falta entregar?",
      modo: "evaluacion",
    });
    assert.equal(evaluacion.statusCode, 400);
    assert.equal(evaluacion.json().error.codigo, "validacion");

    assert.deepEqual(consultasExpediente, [], "no se consultó el expediente");
    assert.equal(llamadas.length, 0, "no se llamó al proveedor");
  });

  it("si el expediente falla la consulta responde sin bloque y sin datos", async () => {
    fallarExpediente = true;
    try {
      const res = await preguntar(appEspia, tokens[PROPIO.id]!, {
        pregunta: "¿cómo van mis notas?",
        modo: "estudio",
        seccionId: PROPIO.seccion,
      });
      assert.equal(res.statusCode, 200, res.body);
      const cuerpo = res.json() as Record<string, unknown>;
      assert.deepEqual(Object.keys(cuerpo).sort(), ["citas", "respuesta"]);
      assert.equal(cuerpo.respuesta, "respuesta de prueba");

      assert.ok(
        consultasExpediente.length > 0,
        "el expediente se intentó construir",
      );
      assert.equal(llamadas.length, 1);
      assert.equal(ultimaLlamada().expediente, undefined);

      const texto = JSON.stringify(cuerpo);
      for (const dato of ["nota 18", "Práctica 1", "calificada", "Tarea pasada"]) {
        assert.ok(!texto.includes(dato), `la respuesta no filtra «${dato}»`);
      }
    } finally {
      fallarExpediente = false;
    }
  });
});

describe("prompt del tutor — bloque de situación del alumno", () => {
  it("renderiza el bloque con el resumen, las notas y las prácticas", async () => {
    const expediente = await construirExpediente(pool, {
      usuarioId: PROPIO.id,
      secciones: [PROPIO.seccion],
    });
    const { instructions, input } = await renderizar(expediente);

    assert.ok(input.includes("SITUACIÓN DEL ALUMNO (solo sus datos):"));
    assert.ok(
      input.includes(
        "Resumen: 5 pendientes · 2 por calificar · 2 calificadas · 4 prácticas.",
      ),
      input,
    );

    for (const fila of expediente.pendientes) {
      assert.ok(
        input.includes(
          `- [${fila.tipo}] ${fila.titulo} — vence ${legible(fila.ventanaFin)}`,
        ),
        `el bloque lista «${fila.titulo}» con su vencimiento`,
      );
    }
    assert.ok(input.includes("(vencida)"), "marca lo que ya venció");
    const pendientes = seccion(input, "Pendientes (", "Notas (");
    assert.ok(
      !pendientes.includes("Tarea entregada: subalgoritmos"),
      "lo entregado no se lista como pendiente",
    );

    const notas = seccion(input, "Notas (", "Prácticas (");
    assert.ok(notas.includes(`— entregada ${legible(expediente.notas[1]!.entregadoEn, true)} — nota 16`));
    assert.ok(notas.includes("— por calificar"), "marca la entrega sin nota");

    const practicas = seccion(input, "Prácticas (", "Modo:");
    for (const fila of expediente.practicas) {
      assert.ok(
        practicas.includes(
          `- ${fila.titulo} — ${fila.estado} — vence ${legible(fila.ventanaFin)}`,
        ),
        `la práctica «${fila.titulo}» lleva su estado`,
      );
    }

    assert.ok(
      instructions.includes(
        "Las cifras y fechas propias (notas, pendientes, entregas) solo pueden venir del bloque «SITUACIÓN DEL ALUMNO»",
      ),
      "la regla de honestidad numérica viaja en el sistema",
    );
    assert.ok(
      instructions.includes("si un dato no está"),
      "y obliga a decir cuándo falta un dato",
    );
    assert.ok(
      instructions.includes("El ÚNICO contexto permitido"),
      "las reglas previas siguen intactas",
    );
  });

  it("sin expediente el mensaje del alumno conserva el formato anterior", async () => {
    const { input } = await renderizar(undefined);
    assert.equal(
      input,
      [
        "Materiales del curso (único contexto permitido):",
        "[S4-C1] semana 4 — Variables",
        "Una variable se declara con Definir.",
        "",
        "Modo: estudio",
        "Pregunta del alumno: ¿cómo declaro una variable?",
      ].join("\n"),
    );
    assert.ok(!input.includes("SITUACIÓN DEL ALUMNO"));
  });

  it("un expediente vacío lo dice dentro del bloque", async () => {
    const vacio = await construirExpediente(pool, {
      usuarioId: VACIO.id,
      secciones: [VACIO.seccion],
    });
    const { input } = await renderizar(vacio);
    assert.ok(input.includes("SITUACIÓN DEL ALUMNO (solo sus datos):"));
    assert.ok(
      input.includes(
        "Sin actividades pendientes, entregas ni prácticas registradas.",
      ),
      input,
    );
  });
});

describe("bloque del expediente en el prompt", () => {
  it("rotula el recorte para que el modelo no cuente filas de menos", async () => {
    const topes = await construirExpediente(pool, {
      usuarioId: TOPES.id,
      secciones: [TOPES.seccion],
    });
    const bloque = bloqueExpediente(topes);
    assert.match(bloque, /Pendientes \(12, se listan 10\)/);
    assert.match(bloque, /Notas \(12, se listan 10\)/);
  });
});

describe("citas de las respuestas sobre el expediente", () => {
  it("una pregunta por las notas cita las entregas y no las clases", async () => {
    const res = await preguntar(app, tokens[PROPIO.id]!, {
      pregunta: "¿cuáles son mis notas?",
      modo: "estudio",
      seccionId: PROPIO.seccion,
    });
    assert.equal(res.statusCode, 200, res.body);

    const citas = (res.json() as { citas: Array<Record<string, unknown>> }).citas;
    assert.ok(citas.length > 0, "la nota propia se cita");
    for (const cita of citas) {
      assert.equal(cita.tipo, "entrega");
      assert.equal(cita.href, "/entregas");
      assert.equal(typeof cita.detalle, "string");
      assert.ok(!("classId" in cita), "sin citas de clase");
    }
    assert.deepEqual(
      citas.map((cita) => cita.etiqueta),
      ["Sin calificar", "Nota 16", "Sin calificar"],
    );
    assert.deepEqual(
      citas.map((cita) => cita.detalle),
      [
        "Práctica 2: condicionales",
        "Práctica 3: bucles",
        "Tarea entregada: subalgoritmos",
      ],
      "las 3 entregas más recientes del alumno",
    );
  });

  it("una pregunta por pendientes cita cada actividad con su ruta", async () => {
    const res = await preguntar(app, tokens[PROPIO.id]!, {
      pregunta: "¿qué me falta entregar?",
      modo: "estudio",
      seccionId: PROPIO.seccion,
    });
    assert.equal(res.statusCode, 200, res.body);

    const citas = (res.json() as {
      citas: Array<{ tipo: string; etiqueta: string; detalle: string; href: string }>;
    }).citas;
    assert.equal(citas.length, 3, "máximo 3 citas");
    assert.ok(citas.every((cita) => cita.tipo === "actividad"));
    assert.deepEqual(
      citas.map((cita) => cita.href),
      ["/evaluacion/1007", "/evaluacion/1009", "/evaluacion/1006"],
      "los pendientes más próximos, cada uno en su vista",
    );
    assert.deepEqual(
      citas.map((cita) => cita.etiqueta),
      ["Tarea", "Examen", "Tarea"],
    );
    assert.ok(
      !citas.some((cita) => cita.detalle.includes("Práctica 1")),
      "no se citan actividades que no son de la pregunta",
    );
  });

  it("un alumno sin expediente no recibe citas de relleno", async () => {
    const res = await preguntar(app, tokens[VACIO.id]!, {
      pregunta: "¿cuáles son mis notas?",
      modo: "estudio",
      seccionId: VACIO.seccion,
    });
    assert.equal(res.statusCode, 200, res.body);
    assert.deepEqual((res.json() as { citas: unknown[] }).citas, []);
  });
});
