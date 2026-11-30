import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { buildServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";

// El frontend llama a la API desde el servidor de Vite con cookie y Bearer.
// Un PUT/DELETE sin preflight permitido falla en el navegador antes de llegar
// al servidor, aunque la ruta exista en Fastify.
const ORIGIN = "http://localhost:5173";

let app: FastifyInstance;

function preflight(method: string, url: string) {
  return app.inject({
    method: "OPTIONS",
    url,
    headers: {
      origin: ORIGIN,
      "access-control-request-method": method,
      "access-control-request-headers": "authorization,content-type",
    },
  });
}

before(async () => {
  // El preflight se responde en el hook de CORS: ninguna ruta debe tocar la base.
  const pool = {
    query: () => Promise.reject(new Error("el preflight no debe consultar la base")),
  } as unknown as Pool;
  app = await buildServer({ pool, config: loadConfig({ NODE_ENV: "test" }) });
  await app.ready();
});
after(async () => {
  if (app) await app.close();
});

describe("CORS preflight for browser calls from the dev server", () => {
  it("allows every method the API exposes", async () => {
    const casos: Array<[string, string]> = [
      ["GET", "/entregas/mias"],
      ["POST", "/entregas"],
      ["PUT", "/entregas/3/calificacion"],
      ["PUT", "/actividades/3"],
      ["PUT", "/secciones/1"],
      ["PUT", "/clases/5/materiales/4"],
      ["DELETE", "/actividades/3"],
    ];
    for (const [method, url] of casos) {
      const response = await preflight(method, url);
      assert.equal(response.statusCode, 204, `${method} ${url}: ${response.statusCode}`);
      const permitidos = String(response.headers["access-control-allow-methods"])
        .split(",")
        .map((valor) => valor.trim());
      assert.ok(
        permitidos.includes(method),
        `${method} falta en Access-Control-Allow-Methods ("${permitidos.join(",")}")`,
      );
    }
  });

  it("keeps the configured origin, credentials and requested headers", async () => {
    const response = await preflight("PUT", "/entregas/3/calificacion");
    assert.equal(response.headers["access-control-allow-origin"], ORIGIN);
    assert.equal(response.headers["access-control-allow-credentials"], "true");
    assert.equal(response.headers["access-control-allow-headers"], "authorization,content-type");
  });

  it("never grants a foreign origin", async () => {
    const response = await app.inject({
      method: "OPTIONS",
      url: "/entregas/3/calificacion",
      headers: { origin: "http://evil.test", "access-control-request-method": "PUT" },
    });
    // Con un origen fijo, @fastify/cors devuelve siempre el configurado: el
    // navegador del origen ajeno lo compara y bloquea. Nunca refleja el ajeno.
    assert.equal(response.headers["access-control-allow-origin"], ORIGIN);
  });

  it("advertises exactly the methods the API exposes", async () => {
    const response = await preflight("PUT", "/entregas/3/calificacion");
    const permitidos = String(response.headers["access-control-allow-methods"])
      .split(",")
      .map((valor) => valor.trim())
      .sort();
    assert.deepEqual(permitidos, ["DELETE", "GET", "HEAD", "POST", "PUT"]);
    const trace = await app.inject({
      method: "OPTIONS",
      url: "/entregas/3/calificacion",
      headers: { origin: ORIGIN, "access-control-request-method": "TRACE" },
    });
    assert.ok(
      !String(trace.headers["access-control-allow-methods"]).includes("TRACE"),
      "TRACE no debe quedar habilitado",
    );
  });

  it("does not grant a second origin when CORS_ORIGIN names another", async () => {
    const otro = await buildServer({
      pool: { query: () => Promise.reject(new Error("preflight no toca la base")) } as unknown as Pool,
      config: loadConfig({ NODE_ENV: "test", CORS_ORIGIN: "http://localhost:4173" }),
    });
    await otro.ready();
    try {
      const response = await otro.inject({
        method: "OPTIONS",
        url: "/entregas/3/calificacion",
        headers: { origin: ORIGIN, "access-control-request-method": "PUT" },
      });
      assert.equal(response.headers["access-control-allow-origin"], "http://localhost:4173");
    } finally {
      await otro.close();
    }
  });

  it("keeps CORS headers on real responses, not only preflights", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health",
      headers: { origin: ORIGIN },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["access-control-allow-origin"], ORIGIN);
    assert.equal(response.headers["access-control-allow-credentials"], "true");
  });

  it("rejects a preflight without an origin or a requested method", async () => {
    assert.equal(
      (await app.inject({ method: "OPTIONS", url: "/entregas/3/calificacion" })).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "OPTIONS",
          url: "/entregas/3/calificacion",
          headers: { origin: ORIGIN },
        })
      ).statusCode,
      400,
    );
  });
});
