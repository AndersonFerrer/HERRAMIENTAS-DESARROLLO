import assert from "node:assert/strict";
import { inspect } from "node:util";
import { afterEach, describe, it } from "node:test";
import { crearTutorOpenAI, type TutorPrompt } from "../src/tutor/provider.js";

// El SDK de OpenAI, con OPENAI_LOG=debug, imprime el cuerpo crudo del proveedor.
// Un 502 en HTML puede repetir la cabecera con la clave: el cliente se construye
// con logLevel "off" y esta prueba lo fija.
const CLAVE = "sk-log-no-filtrar-1234567890";

const prompt: TutorPrompt = {
  pregunta: "hola",
  modo: "estudio",
  materiales: [],
  sinCoincidencia: true,
};

const NIVELES = ["info", "warn", "error", "debug"] as const;
const fetchOriginal = globalThis.fetch;
const logOriginal = process.env.OPENAI_LOG;

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  if (logOriginal === undefined) delete process.env.OPENAI_LOG;
  else process.env.OPENAI_LOG = logOriginal;
});

describe("proveedor OpenAI — logs del SDK sin credenciales", () => {
  it("con OPENAI_LOG=debug no imprime la clave que el proveedor repite en un 502", async () => {
    process.env.OPENAI_LOG = "debug";
    const salida: string[] = [];
    const consola = NIVELES.map((nivel) => [nivel, console[nivel]] as const);
    for (const nivel of NIVELES) {
      console[nivel] = (...args: unknown[]) => {
        salida.push(inspect(args, { depth: 6 }));
      };
    }

    globalThis.fetch = (async () =>
      new Response(`<html><p>authorization: Bearer ${CLAVE}</p></html>`, {
        status: 502,
        headers: { "content-type": "text/html" },
      })) as unknown as typeof fetch;

    try {
      await assert.rejects(
        crearTutorOpenAI({
          apiKey: CLAVE,
          model: "gpt-6-luna",
          baseUrl: "http://127.0.0.1:9/v1",
          timeoutMs: 1_000,
        }).responder(prompt),
        (error: unknown) => {
          assert.equal((error as { statusCode: number }).statusCode, 503);
          return true;
        },
      );
      assert.ok(
        !salida.join("\n").includes(CLAVE),
        "la clave no puede quedar en los logs del proveedor",
      );
    } finally {
      for (const [nivel, original] of consola) console[nivel] = original;
    }
  });
});
