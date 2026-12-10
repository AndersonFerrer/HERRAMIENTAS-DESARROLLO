import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import {
  crearTutorOpenAI,
  type TutorPrompt,
  type TutorProvider,
} from "../src/tutor/provider.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

const DB = "algo_plataforma_tutor_test";
const COOKIE = "algo_session";
/** Clave ficticia: cualquier aparición en una respuesta es una fuga. */
const CLAVE = "sk-prueba-no-filtrar-0123456789";
const MODELO = "gpt-6-luna";

let pool: Pool;
let app: FastifyInstance;
let appSinClave: FastifyInstance;
let claseSoloSeccion2: string;

const llamadas: TutorPrompt[] = [];

/** El SDK envía un `Headers`, no un objeto plano; el test lo normaliza. */
function cabecerasDe(init?: RequestInit): Record<string, string> {
  const salida: Record<string, string> = {};
  new Headers(init?.headers).forEach((valor, nombre) => {
    salida[nombre] = valor;
  });
  return salida;
}

/** Proveedor falso: nunca toca la red y registra exactamente lo que recibió. */
const proveedorFalso: TutorProvider = {
  async responder(prompt) {
    llamadas.push(prompt);
    return `Respuesta de prueba para: ${prompt.pregunta}`;
  },
};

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

before(async () => {
  pool = await resetTestDatabase(DB);

  // Fixture: una clase con material solo en la sección B2 (id 2). Sirve para
  // comprobar el filtro por classId y el acotado por sección de la recuperación.
  const { rows } = await pool.query<{ id: string }>(
    `insert into clases (semana_numero, titulo, orden)
     values (18, 'Taller de repaso final', 99)
     returning id`,
  );
  claseSoloSeccion2 = rows[0]?.id ?? "";
  assert.ok(claseSoloSeccion2, "clase del fixture creada");
  await pool.query(
    `insert into materiales_clase
       (clase_id, seccion_id, titulo, resumen, cuerpo, orden, actualizado_por)
     values ($1, 2, 'Qué estudiar', 'Repaso final de la sección B2.',
             'El taller ordena sigmavalor las prioridades del proyecto final.', 1, 1)`,
    [claseSoloSeccion2],
  );

  app = await buildServer({
    config: loadConfig({
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl(DB),
      CORS_ORIGIN: "http://localhost:5173",
      SESSION_TTL_HOURS: "8",
      COOKIE_SECURE: "false",
      OPENAI_API_KEY: CLAVE,
      OPENAI_MODEL: MODELO,
    }),
    pool,
    tutor: proveedorFalso,
  });
  await app.ready();

  appSinClave = await buildServer({
    config: loadConfig({
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl(DB),
      CORS_ORIGIN: "http://localhost:5173",
      SESSION_TTL_HOURS: "8",
      COOKIE_SECURE: "false",
    }),
    pool,
  });
  await appSinClave.ready();
});

after(async () => {
  await app.close();
  await appSinClave.close();
  await pool.end();
});

beforeEach(() => {
  llamadas.length = 0;
});

describe("POST /tutor/ask — sesión y validación", () => {
  it("exige sesión", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/tutor/ask",
      payload: { pregunta: "¿Qué es un algoritmo?", modo: "estudio" },
    });
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.codigo, "no_autenticado");
    assert.equal(llamadas.length, 0);
  });

  it("rechaza el modo evaluacion con 400 sin llamar al proveedor", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");
    const res = await preguntar(app, cookie, {
      pregunta: "¿Qué es un algoritmo?",
      modo: "evaluacion",
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
    assert.equal(llamadas.length, 0);
  });

  it("valida pregunta, ids y modo antes de llamar al proveedor", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");
    const invalidos = [
      { pregunta: "abc", modo: "estudio" },
      { pregunta: "a".repeat(501), modo: "estudio" },
      { pregunta: "¿Qué es un algoritmo?", modo: "estudio", seccionId: "abc" },
      { pregunta: "¿Qué es un algoritmo?", modo: "estudio", classId: "-1" },
      { pregunta: "¿Qué es un algoritmo?", modo: "tutoria" },
      { pregunta: "¿Qué es un algoritmo?" },
    ];
    for (const payload of invalidos) {
      const res = await preguntar(app, cookie, payload);
      assert.equal(res.statusCode, 400, JSON.stringify(payload));
      assert.equal(res.json().error.codigo, "validacion");
    }
    assert.equal(llamadas.length, 0);
  });

  it("acepta una pregunta de exactamente 4 y de 500 caracteres", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");
    for (const pregunta of ["abcd", "a".repeat(500)]) {
      const res = await preguntar(app, cookie, { pregunta, modo: "estudio" });
      assert.equal(res.statusCode, 200, `longitud ${pregunta.length}`);
    }
  });
});

describe("POST /tutor/ask — autorización por sección", () => {
  it("rechaza la sección de otro docente para un alumno", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");
    const res = await preguntar(app, cookie, {
      pregunta: "¿Qué es un algoritmo?",
      modo: "estudio",
      seccionId: "3",
    });
    assert.equal(res.statusCode, 403);
    assert.equal(res.json().error.codigo, "no_autorizado");
    assert.equal(llamadas.length, 0);
  });

  it("rechaza la sección de otro docente para un docente", async () => {
    const cookie = await sesion(app, "docente@utp.edu");
    const res = await preguntar(app, cookie, {
      pregunta: "¿Qué es un algoritmo?",
      modo: "estudio",
      seccionId: "3",
    });
    assert.equal(res.statusCode, 403);
    assert.equal(res.json().error.codigo, "no_autorizado");
    assert.equal(llamadas.length, 0);
  });

  it("responde 404 cuando el classId no tiene material en la sección de la sesión", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");
    for (const classId of [claseSoloSeccion2, "999999"]) {
      const res = await preguntar(app, cookie, {
        pregunta: "¿Qué es un algoritmo?",
        modo: "estudio",
        classId,
      });
      assert.equal(res.statusCode, 404, `classId ${classId}`);
      assert.equal(res.json().error.codigo, "no_encontrado");
    }
    assert.equal(llamadas.length, 0);
  });
});

describe("POST /tutor/ask — configuración del proveedor", () => {
  it("responde 503 accionable cuando falta OPENAI_API_KEY", async () => {
    const cookie = await sesion(appSinClave, "alumno@utp.edu");
    const res = await preguntar(appSinClave, cookie, {
      pregunta: "¿Qué es un algoritmo?",
      modo: "estudio",
    });
    assert.equal(res.statusCode, 503);
    const cuerpo = res.json();
    assert.equal(cuerpo.error.codigo, "servicio_no_disponible");
    assert.match(cuerpo.error.mensaje, /OPENAI_API_KEY/);
    assert.equal(llamadas.length, 0);
  });

  it("responde 503 accionable cuando falta OPENAI_MODEL", async () => {
    const sinModelo = await buildServer({
      config: loadConfig({
        NODE_ENV: "test",
        DATABASE_URL: testDatabaseUrl(DB),
        OPENAI_API_KEY: CLAVE,
      }),
      pool,
    });
    await sinModelo.ready();
    try {
      const cookie = await sesion(sinModelo, "alumno@utp.edu");
      const res = await preguntar(sinModelo, cookie, {
        pregunta: "¿Qué es un algoritmo?",
        modo: "estudio",
      });
      assert.equal(res.statusCode, 503);
      assert.equal(res.json().error.codigo, "servicio_no_disponible");
      assert.match(res.json().error.mensaje, /OPENAI_MODEL/);
    } finally {
      await sinModelo.close();
    }
  });
});

describe("compatibilidad con lo existente", () => {
  it("loadConfig conserva los defaults previos sin variables OPENAI_*", () => {
    const config = loadConfig({});
    assert.equal(config.port, 3000);
    assert.equal(config.databaseUrl, "postgresql://localhost:5432/algo_plataforma");
    assert.equal(config.corsOrigin, "http://localhost:5173");
    assert.equal(config.sessionTtlHours, 8);
    assert.equal(config.cookieName, "algo_session");
    assert.equal(config.openaiApiKey, undefined);
    assert.equal(config.openaiModel, undefined);
    assert.equal(config.openaiBaseUrl, "https://api.openai.com/v1");
    assert.equal(config.openaiTimeoutMs, 20000);
  });

  it("sin OPENAI_API_KEY el resto de la API sigue funcionando", async () => {
    const cookie = await sesion(appSinClave, "alumno@utp.edu");
    const res = await appSinClave.inject({
      method: "GET",
      url: "/semanas",
      cookies: { [COOKIE]: cookie },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().length, 18);
  });
});

describe("POST /tutor/ask — recuperación y citas", () => {
  it("la migración 0002 crea el índice GIN de texto completo en español", async () => {
    const { rows } = await pool.query<{ indexdef: string }>(
      `select indexdef from pg_indexes
        where tablename = 'materiales_clase'
          and indexname = 'idx_materiales_busqueda_es'`,
    );
    assert.equal(rows.length, 1, "índice idx_materiales_busqueda_es");
    assert.match(rows[0]?.indexdef ?? "", /using gin/i);
    assert.match(rows[0]?.indexdef ?? "", /to_tsvector\('spanish'/i);
  });

  it("responde con material de la sección de la sesión y citas del material enviado", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");
    const res = await preguntar(app, cookie, {
      pregunta: "promedio final del curso",
      modo: "estudio",
    });

    assert.equal(res.statusCode, 200);
    const cuerpo = res.json();
    assert.equal(
      cuerpo.respuesta,
      "Respuesta de prueba para: promedio final del curso",
    );
    assert.ok(Array.isArray(cuerpo.citas), "citas es un arreglo");
    assert.ok(cuerpo.citas.length >= 1 && cuerpo.citas.length <= 3);
    for (const cita of cuerpo.citas) {
      assert.equal(typeof cita.classId, "string");
      assert.match(cita.classId, /^\d+$/);
      assert.equal(typeof cita.seccion, "string");
      assert.equal(typeof cita.week, "number");
      assert.match(cita.etiqueta, /^S\d+-C\d+$/);
    }
    const semana1 = cuerpo.citas.find(
      (cita: { week: number }) => cita.week === 1,
    );
    assert.ok(semana1, "cita de la semana 1 (material del seed)");

    assert.equal(llamadas.length, 1);
    const prompt = llamadas[0]!;
    assert.equal(prompt.pregunta, "promedio final del curso");
    assert.equal(prompt.modo, "estudio");
    assert.equal(prompt.sinCoincidencia, false);
    assert.ok(prompt.materiales.length >= 1 && prompt.materiales.length <= 3);
    assert.ok(
      prompt.materiales.some((material) =>
        material.texto.includes("0.20 * PC1"),
      ),
      "el proveedor recibe el cuerpo del material recuperado",
    );
    assert.ok(!JSON.stringify(cuerpo).includes(CLAVE), "sin la clave en la respuesta");
  });

  it("acota la recuperación a la sección de la sesión", async () => {
    const pregunta = "sigmavalor";

    const ajeno = await preguntar(app, await sesion(app, "alumno@utp.edu"), {
      pregunta,
      modo: "estudio",
    });
    assert.equal(ajeno.statusCode, 200);
    const promptAjeno = llamadas.at(-1)!;
    assert.equal(promptAjeno.sinCoincidencia, true);
    assert.equal(promptAjeno.materiales.length, 3);
    assert.ok(
      !promptAjeno.materiales.some((material) =>
        material.texto.includes("sigmavalor"),
      ),
      "el material de otra sección no entra al contexto",
    );
    assert.ok(
      !ajeno
        .json()
        .citas.some(
          (cita: { classId: string }) => cita.classId === claseSoloSeccion2,
        ),
      "el material de otra sección no se cita",
    );

    const propio = await preguntar(app, await sesion(app, "camila.rojas@utp.edu"), {
      pregunta,
      modo: "estudio",
    });
    assert.equal(propio.statusCode, 200);
    const promptPropio = llamadas.at(-1)!;
    assert.equal(promptPropio.sinCoincidencia, false);
    assert.ok(
      promptPropio.materiales.some((material) =>
        material.texto.includes("sigmavalor"),
      ),
      "la sección dueña sí recupera el material",
    );
    assert.ok(
      propio
        .json()
        .citas.some(
          (cita: { classId: string }) => cita.classId === claseSoloSeccion2,
        ),
      "la cita es de la clase del material recuperado",
    );
  });

  it("usa el filtro classId y el modo llega al proveedor", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");
    const res = await preguntar(app, cookie, {
      pregunta: "promedio final",
      modo: "practica",
      classId: "1",
    });
    assert.equal(res.statusCode, 200);
    const prompt = llamadas.at(-1)!;
    assert.equal(prompt.modo, "practica");
    for (const material of prompt.materiales) {
      assert.equal(material.claseId, "1");
    }
    for (const cita of res.json().citas) {
      assert.equal(cita.classId, "1");
    }
  });

  it("sin coincidencia léxica usa los primeros materiales de la sección y lo señala", async () => {
    const cookie = await sesion(app, "alumno@utp.edu");
    const res = await preguntar(app, cookie, {
      pregunta: "xilofonozimbalo",
      modo: "estudio",
    });
    assert.equal(res.statusCode, 200);
    const prompt = llamadas.at(-1)!;
    assert.equal(prompt.sinCoincidencia, true);
    assert.equal(prompt.materiales.length, 3);
    assert.equal(prompt.materiales[0]?.semana, 1);
    assert.equal(prompt.materiales[0]?.etiqueta, "S1-C1");
    assert.ok(
      prompt.materiales[0]?.texto.includes("Sistema de evaluación del curso"),
      "primer material de la sección en orden de lectura",
    );
    assert.equal(
      res.json().citas.length,
      0,
      "sin coincidencia no se citan clases de relleno",
    );
  });
});

describe("POST /tutor/ask — persistencia", () => {
  it("guarda la consulta y sus citas en las tablas del tutor", async () => {
    const antes = await pool.query<{ total: string }>(
      "select count(*)::text as total from consultas_tutor",
    );
    const cookie = await sesion(app, "alumno@utp.edu");
    const res = await preguntar(app, cookie, {
      pregunta: "¿Cómo funciona la condicional doble?",
      modo: "practica",
    });
    assert.equal(res.statusCode, 200);
    const { respuesta, citas } = res.json();

    const despues = await pool.query<{ total: string }>(
      "select count(*)::text as total from consultas_tutor",
    );
    assert.equal(
      Number(despues.rows[0]?.total) - Number(antes.rows[0]?.total),
      1,
      "una sola consulta guardada",
    );

    const { rows } = await pool.query<{
      id: string;
      usuarioId: string;
      seccionId: string;
      claseId: string | null;
      modo: string;
      pregunta: string;
      respuesta: string;
    }>(
      `select id, usuario_id::text as "usuarioId", seccion_id::text as "seccionId",
              clase_id::text as "claseId", modo, pregunta, respuesta
         from consultas_tutor
        order by id desc
        limit 1`,
    );
    const consulta = rows[0]!;
    assert.equal(consulta.usuarioId, "3", "alumno de la sesión");
    assert.equal(consulta.seccionId, "1", "primera sección visible de la sesión");
    assert.equal(consulta.claseId, null);
    assert.equal(consulta.modo, "practica");
    assert.equal(consulta.pregunta, "¿Cómo funciona la condicional doble?");
    assert.equal(consulta.respuesta, respuesta);

    const { rows: filas } = await pool.query<{
      semana: number;
      claseId: string;
      seccionId: string;
      etiqueta: string;
    }>(
      `select semana_numero as semana, clase_id::text as "claseId",
              seccion_id::text as "seccionId", etiqueta
         from citas_tutor
        where consulta_id = $1
        order by id`,
      [consulta.id],
    );
    assert.equal(filas.length, citas.length);
    filas.forEach((fila, indice) => {
      assert.equal(fila.seccionId, "1");
      assert.equal(fila.semana, citas[indice].week);
      assert.equal(fila.claseId, citas[indice].classId);
      assert.equal(fila.etiqueta, citas[indice].etiqueta);
    });
  });
});

describe("proveedor OpenAI — la clave nunca se filtra", () => {
  it("devuelve 503 saneado ante un 401 del proveedor", async () => {
    const original = globalThis.fetch;
    let capturado: { url: string; headers: Record<string, string>; body: string } | undefined;
    let senal: AbortSignal | undefined;
    globalThis.fetch = (async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      capturado = {
        url: String(input),
        headers: cabecerasDe(init),
        body: String(init?.body ?? ""),
      };
      senal = init?.signal ?? undefined;
      return new Response(
        JSON.stringify({
          error: {
            message: `Incorrect API key provided: ${CLAVE}. You can obtain an API key.`,
            type: "invalid_request_error",
            code: "invalid_api_key",
          },
        }),
        { status: 401, headers: { "content-type": "application/json" } },
      );
    }) as typeof fetch;

    const appConProveedor = await buildServer({
      config: loadConfig({
        NODE_ENV: "test",
        DATABASE_URL: testDatabaseUrl(DB),
        OPENAI_API_KEY: CLAVE,
        OPENAI_MODEL: MODELO,
        OPENAI_BASE_URL: "https://proveedor.invalid/v1",
        OPENAI_TIMEOUT_MS: "1234",
      }),
      pool,
      tutor: crearTutorOpenAI({
        apiKey: CLAVE,
        model: MODELO,
        baseUrl: "https://proveedor.invalid/v1",
        timeoutMs: 1234,
      }),
    });

    try {
      await appConProveedor.ready();
      const cookie = await sesion(appConProveedor, "alumno@utp.edu");
      const res = await preguntar(appConProveedor, cookie, {
        pregunta: "¿Qué es un algoritmo?",
        modo: "estudio",
      });

      assert.equal(res.statusCode, 503);
      const texto = res.body;
      assert.equal(res.json().error.codigo, "servicio_no_disponible");
      assert.match(texto, /401/);
      assert.match(texto, /invalid_api_key/);
      assert.ok(!texto.includes(CLAVE), "la clave no aparece en la respuesta");
      assert.ok(!/bearer/i.test(texto), "sin cabeceras del proveedor en la respuesta");

      assert.ok(capturado, "el proveedor recibió la petición");
      assert.equal(capturado.url, "https://proveedor.invalid/v1/responses");
      assert.equal(capturado.headers.authorization, `Bearer ${CLAVE}`);
      assert.match(capturado.body, new RegExp(`"model":"${MODELO}"`));
      assert.match(capturado.body, /"instructions":/);
      assert.match(capturado.body, /"input":/);
      assert.match(capturado.body, /"store":false/, "no guarda el material en el proveedor");
      assert.ok(
        !capturado.body.includes("temperature"),
        "el modelo rechaza temperature distinto del default",
      );
      assert.match(
        capturado.body,
        /único contexto permitido/i,
        "el prompt declara el único contexto permitido",
      );
      assert.match(
        capturado.body,
        /No inventes fuentes/i,
        "el prompt prohíbe inventar fuentes",
      );
      assert.match(
        capturado.body,
        /tutor cercano/i,
        "el prompt pide un tono cercano",
      );
      assert.match(
        capturado.body,
        /Markdown/i,
        "el prompt pide formato Markdown acotado",
      );
      assert.ok(senal instanceof AbortSignal, "usa AbortSignal.timeout");
    } finally {
      globalThis.fetch = original;
      await appConProveedor.close();
    }
  });

  it("devuelve 503 saneado cuando el proveedor responde sin contenido útil", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ choices: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;

    const tutor = crearTutorOpenAI({
      apiKey: CLAVE,
      model: MODELO,
      baseUrl: "https://proveedor.invalid/v1",
      timeoutMs: 1000,
    });

    try {
      await assert.rejects(
        () =>
          tutor.responder({
            pregunta: "¿Qué es un algoritmo?",
            modo: "estudio",
            materiales: [],
            sinCoincidencia: true,
          }),
        (error: unknown) => {
          const fallo = error as { statusCode?: number; codigo?: string; message: string };
          assert.equal(fallo.statusCode, 503);
          assert.equal(fallo.codigo, "servicio_no_disponible");
          assert.ok(!fallo.message.includes(CLAVE));
          return true;
        },
      );
    } finally {
      globalThis.fetch = original;
    }
  });
});
