import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { crearAlumno } from "../src/auth/repository.js";
import { loadConfig } from "../src/config.js";
import { puedeVerSeccion } from "../src/auth/scopes.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";

let pool: Pool;
let app: FastifyInstance;

const COOKIE = "algo_session";

function cookieFrom(headers: Record<string, unknown>): string | undefined {
  const raw = headers["set-cookie"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return undefined;
  const match = value.match(new RegExp(`${COOKIE}=([^;]+)`));
  return match?.[1];
}

function fechaHaceAnios(anios: number): string {
  const d = new Date();
  const anio = d.getFullYear() - anios;
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  const candidata = `${anio}-${mes}-${dia}`;
  // El 29 de febrero no existe en años no bisiestos: usa el 28 para que el
  // borde de "cumple 17 hoy" siga siendo válido.
  return Number.isNaN(Date.parse(candidata)) ? `${anio}-${mes}-28` : candidata;
}

function login(email: string, password: string) {
  return app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email, password },
  });
}

before(async () => {
  pool = await resetTestDatabase();
  app = await buildServer({
    config: loadConfig({
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl(),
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

describe("GET /secciones", () => {
  it("lista las secciones con su docente sin requerir sesión", async () => {
    const res = await app.inject({ method: "GET", url: "/secciones" });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.length, 3);
    assert.equal(body[0].codigo, "A1");
    assert.equal(body[0].docente, "Prof. Anderson Ferrer");
    assert.equal(body[0].horario, "Lun/Mié 08:00");
  });
});

describe("POST /auth/login", () => {
  it("inicia sesión con credenciales correctas y persiste el token", async () => {
    const res = await login("alumno@utp.edu", "utp1234");
    assert.equal(res.statusCode, 200);

    const body = res.json();
    assert.equal(body.user.email, "alumno@utp.edu");
    assert.equal(body.user.rol, "alumno");
    assert.equal(body.user.nombre, "Valeria Quispe");
    assert.ok(body.token);
    assert.ok(Date.parse(body.expiraEn) > Date.now());

    const setCookie = String(res.headers["set-cookie"]);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);

    const { rows } = await pool.query(
      "select usuario_id, cerrada_en, expira_en from sesiones where token = $1",
      [body.token],
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].usuario_id, "3");
    assert.equal(rows[0].cerrada_en, null);
    assert.ok(rows[0].expira_en > new Date());
  });

  it("normaliza el correo a minúsculas", async () => {
    const res = await login("ALUMNO@UTP.EDU", "utp1234");
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().user.email, "alumno@utp.edu");
  });

  it("rechaza contraseña incorrecta sin filtrar si el correo existe", async () => {
    const res = await login("alumno@utp.edu", "incorrecta");
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.codigo, "credenciales_invalidas");
  });

  it("rechaza un correo inexistente con el mismo mensaje", async () => {
    const res = await login("nadie@utp.edu", "utp1234");
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.codigo, "credenciales_invalidas");
  });

  it("rechaza una cuenta desactivada", async () => {
    await pool.query("update usuarios set activo = false where id = 4");
    const res = await login("diego.human@utp.edu", "utp1234");
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.codigo, "credenciales_invalidas");
    await pool.query("update usuarios set activo = true where id = 4");
  });

  it("valida el formato del cuerpo", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "no-es-correo", password: "x" },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
  });
});

describe("POST /auth/register", () => {
  it("crea solo alumnos con hash bcrypt y los matricula en la sección", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Ana Prueba",
        email: "ana.prueba@utp.edu",
        password: "secreto123",
        seccionId: "1",
        sexo: "femenino",
        fechaNacimiento: fechaHaceAnios(18),
      },
    });
    assert.equal(res.statusCode, 201);

    const body = res.json();
    assert.equal(body.user.rol, "alumno");
    assert.equal(body.user.seccionIds.includes("1"), true);

    const { rows } = await pool.query(
      "select id, password_hash, rol, activo from usuarios where email = $1",
      ["ana.prueba@utp.edu"],
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].rol, "alumno");
    assert.equal(rows[0].activo, true);
    assert.match(String(rows[0].password_hash), /^\$2[aby]\$/);
    assert.notEqual(rows[0].password_hash, "secreto123");

    const matricula = await pool.query(
      "select estado from matriculas where usuario_id = $1 and seccion_id = 1",
      [rows[0].id],
    );
    assert.equal(matricula.rows[0]?.estado, "activo");

    const token = cookieFrom(res.headers);
    assert.ok(token);
    const me = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [COOKIE]: token },
    });
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().email, "ana.prueba@utp.edu");
  });

  it("ignora un rol enviado por el cliente", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Intruso Docente",
        email: "intruso@utp.edu",
        password: "secreto123",
        seccionId: "1",
        sexo: "otro",
        fechaNacimiento: fechaHaceAnios(20),
        rol: "docente",
      },
    });
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().user.rol, "alumno");

    const { rows } = await pool.query(
      "select rol from usuarios where email = $1",
      ["intruso@utp.edu"],
    );
    assert.equal(rows[0].rol, "alumno");
  });

  it("rechaza un correo ya registrado sin distinguir mayúsculas", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Otra Persona",
        email: "ALUMNO@UTP.EDU",
        password: "secreto123",
        seccionId: "1",
        sexo: "masculino",
        fechaNacimiento: fechaHaceAnios(19),
      },
    });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().error.codigo, "email_en_uso");
  });

  it("rechaza una sección inexistente", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Sin Seccion",
        email: "sin.seccion@utp.edu",
        password: "secreto123",
        seccionId: "9999",
        sexo: "masculino",
        fechaNacimiento: fechaHaceAnios(19),
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "seccion_invalida");
  });

  it("rechaza contraseñas cortas", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Clave Corta",
        email: "corta@utp.edu",
        password: "1234",
        seccionId: "1",
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
  });
});

describe("GET /auth/me", () => {
  it("devuelve las secciones del alumno desde sus matrículas activas", async () => {
    const res = await login("alumno@utp.edu", "utp1234");
    const token = cookieFrom(res.headers);
    assert.ok(token);

    const me = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [COOKIE]: token },
    });
    assert.equal(me.statusCode, 200);
    assert.deepEqual(me.json().seccionIds, ["1"]);
  });

  it("devuelve las secciones que el docente tiene asignadas", async () => {
    const res = await login("docente@utp.edu", "utp1234");
    const token = cookieFrom(res.headers);
    assert.ok(token);

    const me = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [COOKIE]: token },
    });
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().rol, "docente");
    assert.deepEqual([...me.json().seccionIds].sort(), ["1", "2"]);
  });

  it("rechaza una petición sin cookie", async () => {
    const res = await app.inject({ method: "GET", url: "/auth/me" });
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.codigo, "no_autenticado");
  });

  it("rechaza un token expirado", async () => {
    const { rows } = await pool.query(
      `insert into sesiones (usuario_id, creada_en, expira_en)
       values (3, now() - interval '9 hours', now() - interval '1 hour')
       returning token`,
    );
    const res = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [COOKIE]: rows[0].token },
    });
    assert.equal(res.statusCode, 401);
  });

  it("rechaza una sesión cerrada", async () => {
    const loginRes = await login("alumno@utp.edu", "utp1234");
    const token = cookieFrom(loginRes.headers);
    await pool.query(
      "update sesiones set cerrada_en = now() where token = $1",
      [token],
    );
    const res = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [COOKIE]: token },
    });
    assert.equal(res.statusCode, 401);
  });
});

describe("POST /auth/logout", () => {
  it("cierra la sesión en la base y borra la cookie", async () => {
    const loginRes = await login("alumno@utp.edu", "utp1234");
    const token = cookieFrom(loginRes.headers);
    assert.ok(token);

    const res = await app.inject({
      method: "POST",
      url: "/auth/logout",
      cookies: { [COOKIE]: token },
    });
    assert.equal(res.statusCode, 204);
    assert.match(String(res.headers["set-cookie"]), new RegExp(`${COOKIE}=;`));

    const { rows } = await pool.query(
      "select cerrada_en from sesiones where token = $1",
      [token],
    );
    assert.ok(rows[0].cerrada_en instanceof Date);

    const me = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [COOKIE]: token },
    });
    assert.equal(me.statusCode, 401);
  });
});

describe("aislamiento por sección", () => {
  it("el docente solo puede ver las secciones donde está asignado", async () => {
    assert.equal(await puedeVerSeccion(pool, "1", "docente", "1"), true);
    assert.equal(await puedeVerSeccion(pool, "1", "docente", "2"), true);
    assert.equal(await puedeVerSeccion(pool, "1", "docente", "3"), false);
    assert.equal(await puedeVerSeccion(pool, "2", "docente", "1"), false);
  });

  it("el alumno solo ve secciones con matrícula activa", async () => {
    assert.equal(await puedeVerSeccion(pool, "3", "alumno", "1"), true);
    assert.equal(await puedeVerSeccion(pool, "3", "alumno", "2"), false);
    assert.equal(await puedeVerSeccion(pool, "4", "alumno", "1"), true);
    assert.equal(await puedeVerSeccion(pool, "4", "alumno", "2"), false);
  });

  it("GET /secciones/mias devuelve solo las secciones de la sesión", async () => {
    const docente = await login("docente@utp.edu", "utp1234");
    const docenteMias = await app.inject({
      method: "GET",
      url: "/secciones/mias",
      cookies: { [COOKIE]: cookieFrom(docente.headers) },
    });
    assert.equal(docenteMias.statusCode, 200);
    assert.deepEqual(
      docenteMias.json().map((s: { codigo: string }) => s.codigo),
      ["A1", "B2"],
    );

    const alumno = await login("alumno@utp.edu", "utp1234");
    const alumnoMias = await app.inject({
      method: "GET",
      url: "/secciones/mias",
      cookies: { [COOKIE]: cookieFrom(alumno.headers) },
    });
    assert.equal(alumnoMias.statusCode, 200);
    assert.deepEqual(
      alumnoMias.json().map((s: { codigo: string }) => s.codigo),
      ["A1"],
    );
  });
});

describe("regresiones de verificación", () => {
  it("rechaza un correo de 161 caracteres con 400, no con 500", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Boundary",
        email: `${"a".repeat(153)}@utp.edu`,
        password: "secreto123",
        seccionId: "1",
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
  });

  it("rechaza un seccionId fuera del rango bigint con 400", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Boundary",
        email: "bigint@utp.edu",
        password: "secreto123",
        seccionId: "999999999999999999999",
        sexo: "otro",
        fechaNacimiento: fechaHaceAnios(18),
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "seccion_invalida");
  });

  it("no trunca contraseñas de más de 72 bytes", async () => {
    const larga = "á".repeat(40);
    const registro = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Bytes",
        email: "bytes@utp.edu",
        password: larga,
        seccionId: "1",
      },
    });
    assert.equal(registro.statusCode, 400);
    assert.equal(registro.json().error.codigo, "validacion");

    const login = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "bytes@utp.edu", password: larga },
    });
    assert.equal(login.statusCode, 400);
  });

  it("CORS permite credenciales desde el origen configurado", async () => {
    const res = await app.inject({
      method: "OPTIONS",
      url: "/auth/login",
      headers: {
        origin: "http://localhost:5173",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
    assert.equal(res.statusCode, 204);
    assert.equal(
      res.headers["access-control-allow-origin"],
      "http://localhost:5173",
    );
    assert.equal(res.headers["access-control-allow-credentials"], "true");
  });
});

describe("perfil de usuario", () => {
  it("guarda sexo y fecha de nacimiento y los devuelve en login y me", async () => {
    const registro = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Perfil Completo",
        email: "perfil@utp.edu",
        password: "secreto123",
        seccionId: "1",
        sexo: "femenino",
        fechaNacimiento: fechaHaceAnios(18),
      },
    });
    assert.equal(registro.statusCode, 201);
    assert.equal(registro.json().user.sexo, "femenino");
    assert.equal(registro.json().user.fechaNacimiento, fechaHaceAnios(18));

    const loginRes = await login("perfil@utp.edu", "secreto123");
    assert.equal(loginRes.statusCode, 200);
    assert.equal(loginRes.json().user.sexo, "femenino");

    const me = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [COOKIE]: cookieFrom(loginRes.headers) },
    });
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().sexo, "femenino");
    assert.equal(me.json().fechaNacimiento, fechaHaceAnios(18));
  });

  it("rechaza a quien todavía tiene 16 años", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Menor de Edad",
        email: "menor@utp.edu",
        password: "secreto123",
        seccionId: "1",
        sexo: "masculino",
        fechaNacimiento: fechaHaceAnios(16),
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");

    const { rowCount } = await pool.query(
      "select 1 from usuarios where email = $1",
      ["menor@utp.edu"],
    );
    assert.equal(rowCount, 0);
  });

  it("acepta a quien cumple 17 justo hoy", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Cumple Hoy",
        email: "cumple.hoy@utp.edu",
        password: "secreto123",
        seccionId: "1",
        sexo: "otro",
        fechaNacimiento: fechaHaceAnios(17),
      },
    });
    assert.equal(res.statusCode, 201);
  });

  it("la base rechaza menores aunque se salte la API", async () => {
    await assert.rejects(
      pool.query(
        `insert into usuarios (nombre, email, password_hash, rol, sexo, fecha_nacimiento)
         values ('Directo', 'directo@utp.edu', '$2b$10$placeholder', 'alumno', 'otro',
                 (current_date - interval '16 years')::date)`,
      ),
      (error: { code?: string }) => error.code === "23514",
    );
  });

  it("mapea el rechazo del trigger a 400 validacion y no a 500", async () => {
    await assert.rejects(
      crearAlumno(pool, {
        nombre: "Directo Trigger",
        email: "directo.trigger@utp.edu",
        passwordHash: "$2b$10$placeholder",
        seccionId: "1",
        sexo: "otro",
        fechaNacimiento: fechaHaceAnios(15),
      }),
      (error: { statusCode?: number; codigo?: string }) =>
        error.statusCode === 400 && error.codigo === "validacion",
    );

    const { rowCount } = await pool.query(
      "select 1 from usuarios where email = $1",
      ["directo.trigger@utp.edu"],
    );
    assert.equal(rowCount, 0);
  });

  it("rechaza un sexo fuera del catálogo", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Sexo Raro",
        email: "sexo.raro@utp.edu",
        password: "secreto123",
        seccionId: "1",
        sexo: "desconocido",
        fechaNacimiento: fechaHaceAnios(18),
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
  });

  it("exige sexo y fecha de nacimiento", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        nombre: "Sin Perfil",
        email: "sin.perfil@utp.edu",
        password: "secreto123",
        seccionId: "1",
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.codigo, "validacion");
  });
});
