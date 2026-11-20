import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { resetTestDatabase, testDatabaseUrl } from "./helpers/db.js";
import { resolveSectionId } from "../../web/src/app/section-selection.js";

const DB = "algo_plataforma_academic_integrity_test";
type Method = "GET" | "POST" | "PUT" | "DELETE";
interface SectionResponse { id: string }
interface ActivityResponse {
  id: string;
  estado: string;
  seccionId: string;
  titulo: string;
  instrucciones: string;
  rubrica: Array<{ id: string }>;
}

// These probes originated in independent verification and were already green there.
test("academic boundaries, concurrency and persisted rollback", async (t) => {
  assert.equal(
    new URL(testDatabaseUrl(DB)).pathname,
    `/${DB}`,
    "TEST_DATABASE_URL must target this test's disposable database",
  );
  const pool = await resetTestDatabase(DB);
  const app = await buildServer({
    pool,
    config: loadConfig({ NODE_ENV: "test", DATABASE_URL: testDatabaseUrl(DB) }),
  });
  await app.ready();

  try {
    async function login(email: string): Promise<string> {
      const response = await app.inject({
        method: "POST",
        url: "/auth/login",
        payload: { email, password: "utp1234" },
      });
      assert.equal(response.statusCode, 200, response.body);
      return response.json<{ token: string }>().token;
    }
    const teacher = await login("docente@utp.edu");
    const foreign = await login("lucia.ramos@utp.edu");
    const student = await login("alumno@utp.edu");

    function request(method: Method, url: string, token = teacher, payload?: unknown) {
      return app.inject({
        method,
        url,
        headers: { authorization: `Bearer ${token}` },
        ...(payload === undefined ? {} : { payload: payload as object }),
      });
    }
    const tables = [
      "usuarios", "secciones", "matriculas", "actividades",
      "rubrica_criterios", "entregas", "entrega_rubrica",
    ];
    async function snapshot(): Promise<Record<string, string>> {
      const result: Record<string, string> = {};
      for (const table of tables) {
        const { rows } = await pool.query<{ data: unknown }>(
          `select coalesce(jsonb_agg(x order by x::text), '[]') as data
             from (select to_jsonb(t) x from ${table} t) a`,
        );
        result[table] = createHash("sha256")
          .update(JSON.stringify(rows[0]!.data))
          .digest("hex");
      }
      return result;
    }
    async function rejects(
      method: Method, url: string, token: string, payload: unknown, status: number,
    ): Promise<void> {
      const before = await snapshot();
      const response = await request(method, url, token, payload);
      assert.equal(response.statusCode, status, response.body);
      assert.deepEqual(await snapshot(), before, `${method} ${url} changed data after rejection`);
    }
    function input(section = "1") {
      return {
        tipo: "tarea",
        estado: "borrador",
        titulo: "Verifier task",
        seccionId: section,
        instrucciones: "Describe an algorithm precisely.",
        ventanaInicio: "2026-11-20T10:03:00Z",
        ventanaFin: "2026-11-21T10:03:00Z",
        duracionMin: 60,
        rubrica: [{ nombre: "Correctness", descripcion: "Works", maxPuntos: 20 }],
      };
    }
    let original: ActivityResponse;

    await t.test("owned sections, roster allowlist and rejected mutations preserve stored data", async () => {
      const mine = (await request("GET", "/secciones/mias")).json<SectionResponse[]>();
      assert.deepEqual(mine.map((section) => section.id), ["1", "2"]);
      assert.equal(resolveSectionId("3", mine), "1");
      assert.equal(resolveSectionId("2", mine), "2");
      assert.equal(resolveSectionId("1", []), "");
      for (const section of mine) {
        const roster = await request("GET", `/secciones/${section.id}/alumnos`);
        assert.equal(roster.statusCode, 200);
        for (const row of roster.json<Record<string, unknown>[]>()) {
          assert.deepEqual(Object.keys(row).sort(), ["email", "id", "nombre"]);
        }
      }
      for (const token of [foreign, student]) {
        await rejects("PUT", "/secciones/1", token, { codigo: "XYZ" }, 403);
        await rejects("POST", "/actividades", token, input(), 403);
        assert.equal((await request("GET", "/secciones/1/alumnos", token)).statusCode, 403);
      }
      await rejects("PUT", "/secciones/1", teacher, { codigo: "B2", horario: "Must not persist" }, 409);
      await rejects("PUT", "/secciones/1", teacher, { codigo: "V1", horario: "" }, 400);
      await rejects("POST", "/actividades", teacher, input("3"), 403);
    });

    await t.test("draft visibility, publication and duplication respect explicit owned destinations", async () => {
      const response = await request("POST", "/actividades", teacher, input());
      assert.equal(response.statusCode, 201, response.body);
      original = response.json<ActivityResponse>();
      const url = `/actividades/${original.id}`;
      assert.equal((await request("GET", url, student)).statusCode, 404);
      assert.ok(
        !(await request("GET", "/actividades", student))
          .json<ActivityResponse[]>().some((activity) => activity.id === original.id),
      );
      await rejects("POST", `${url}/duplicar`, teacher, { seccionDestinoId: "3" }, 403);
      await rejects("POST", `${url}/duplicar`, foreign, { seccionDestinoId: "3" }, 404);
      await rejects("POST", `${url}/duplicar`, teacher, {}, 400);
      assert.equal((await request("PUT", url, teacher, { estado: "publicada" })).statusCode, 200);
      assert.equal((await request("GET", url, student)).statusCode, 200);
      const copy = await request("POST", `${url}/duplicar`, teacher, { seccionDestinoId: "2" });
      assert.equal(copy.statusCode, 201, copy.body);
      const duplicated = copy.json<ActivityResponse>();
      assert.equal(duplicated.estado, "borrador");
      assert.equal(duplicated.seccionId, "2");
      assert.notEqual(duplicated.rubrica[0]!.id, original.rubrica[0]!.id);
      for (const sectionId of ["1", "2"]) {
        const activities = (await request("GET", `/actividades?seccionId=${sectionId}`))
          .json<ActivityResponse[]>();
        assert.ok(activities.every((activity) => activity.seccionId === sectionId));
      }
      await rejects("PUT", url, foreign, { titulo: "Hijacked" }, 404);
      await rejects("DELETE", url, student, undefined, 403);
    });

    await t.test("a SQL failure midway through activity and rubric writes rolls back all rows", async () => {
      await pool.query(`
        CREATE FUNCTION reject_probe_criterion() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.nombre = 'Force rollback' THEN
            RAISE EXCEPTION 'test injected storage failure';
          END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER verify_criterion BEFORE INSERT ON rubrica_criterios
        FOR EACH ROW EXECUTE FUNCTION reject_probe_criterion()
      `);
      try {
        const rubric = [{ nombre: "Force rollback", maxPuntos: 20 }];
        await rejects("PUT", `/actividades/${original.id}`, teacher, {
          titulo: "Must rollback", rubrica: rubric,
        }, 500);
        await rejects("POST", "/actividades", teacher, { ...input(), rubrica: rubric }, 500);
      } finally {
        await pool.query("DROP TRIGGER verify_criterion ON rubrica_criterios; DROP FUNCTION reject_probe_criterion()");
      }
    });

    await t.test("submitted activities and grading links survive rejected or full-form edits", async () => {
      const old = (await request("GET", "/actividades/2")).json<ActivityResponse>();
      await rejects("DELETE", "/actividades/2", teacher, undefined, 409);
      await rejects("PUT", "/actividades/2", teacher, { seccionId: "2", titulo: "Must not move" }, 409);
      await rejects("PUT", "/actividades/2", teacher, { rubrica: [], titulo: "Must not change" }, 409);
      const changed = await request("PUT", "/actividades/2", teacher, {
        ...old, titulo: "Verifier corrected title",
      });
      assert.equal(changed.statusCode, 200, changed.body);
      assert.deepEqual(changed.json<ActivityResponse>().rubrica, old.rubrica);
    });

    await t.test("concurrent disjoint updates serialize without losing either field", async () => {
      const url = `/actividades/${original.id}`;
      const responses = await Promise.all([
        request("PUT", url, teacher, { titulo: "Concurrent title" }),
        request("PUT", url, teacher, { instrucciones: "Concurrent independently saved instructions." }),
      ]);
      for (const response of responses) assert.equal(response.statusCode, 200, response.body);
      const persisted = (await request("GET", url)).json<ActivityResponse>();
      assert.equal(persisted.titulo, "Concurrent title");
      assert.equal(persisted.instrucciones, "Concurrent independently saved instructions.");
    });

    await t.test("sections added after login can be selected and receive new activities", async () => {
      const { rows } = await pool.query<{ id: string }>(
        "insert into secciones(codigo,horario,docente_id) values('V9','Viernes 9:00',1) returning id",
      );
      const sectionId = rows[0]!.id;
      const owned = (await request("GET", "/secciones/mias")).json<SectionResponse[]>();
      assert.ok(owned.some((section) => section.id === sectionId));
      assert.equal(resolveSectionId(sectionId, owned), sectionId);
      const created = await request("POST", "/actividades", teacher, input(sectionId));
      assert.equal(created.statusCode, 201, created.body);
      assert.equal(created.json<ActivityResponse>().seccionId, sectionId);
      assert.deepEqual((await request("GET", `/secciones/${sectionId}/alumnos`)).json(), []);
      assert.equal((await request("GET", `/actividades?seccionId=${sectionId}`, student)).statusCode, 403);
    });
  } finally {
    await app.close();
    await pool.end();
  }
});
