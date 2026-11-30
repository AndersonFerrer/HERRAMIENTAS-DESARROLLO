import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { crearTutorOpenAI, type TutorPrompt } from "../src/tutor/provider.js";

// Sondeos del verificador independiente (T5): la clave de OpenAI no puede salir
// en un mensaje, y un error del proveedor no debe arrastrar su marcado al cliente.
const CLAVE = "sk-verif-no-filtrar-987654321";

const prompt: TutorPrompt = {
  pregunta: "¿cómo valido la entrada?",
  modo: "estudio",
  materiales: [
    {
      etiqueta: "S1-C1",
      semana: 1,
      claseId: "1",
      titulo: "Qué estudiar",
      texto: "Valida la entrada antes del Si.",
    },
  ],
  sinCoincidencia: false,
};

const original = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = original;
});

function proveedor() {
  return crearTutorOpenAI({
    apiKey: CLAVE,
    model: "gpt-6-luna",
    baseUrl: "http://127.0.0.1:9/v1",
    timeoutMs: 1_000,
  });
}

function responderCon(respuesta: () => Response) {
  globalThis.fetch = (async () => respuesta()) as typeof fetch;
}

describe("proveedor del tutor: clave y mensajes", () => {
  it("recorta el eco de la clave cuando el proveedor responde 401", async () => {
    responderCon(() =>
      Response.json(
        { error: { message: `Incorrect API key provided: Bearer ${CLAVE}`, code: "invalid_api_key" } },
        { status: 401 },
      ),
    );
    await assert.rejects(proveedor().responder(prompt), (error: unknown) => {
      const fallo = error as { statusCode: number; message: string };
      assert.equal(fallo.statusCode, 503);
      assert.ok(!fallo.message.includes(CLAVE), fallo.message);
      assert.ok(!/Bearer\s+sk-/i.test(fallo.message), fallo.message);
      assert.match(fallo.message, /401/);
      return true;
    });
  });

  it("descarta el marcado de un 502 sin arrastrar la clave", async () => {
    responderCon(
      () =>
        new Response(
          `<html><body><h1>Bad gateway</h1><p>authorization: Bearer ${CLAVE}</p></body></html>`,
          { status: 502 },
        ),
    );
    await assert.rejects(proveedor().responder(prompt), (error: unknown) => {
      const fallo = error as { message: string };
      assert.ok(!fallo.message.includes(CLAVE), fallo.message);
      assert.ok(!fallo.message.includes("<"), `el mensaje no debe llevar marcado: ${fallo.message}`);
      assert.ok(!/Bearer\s+sk-/i.test(fallo.message), fallo.message);
      assert.match(fallo.message, /502/);
      return true;
    });
  });

  it("rechaza un 200 que no es JSON o no trae contenido", async () => {
    responderCon(() => new Response("<html>gateway</html>", { status: 200 }));
    await assert.rejects(proveedor().responder(prompt), /sin contenido utilizable/);
    responderCon(() => new Response('{"choices":', { status: 200 }));
    await assert.rejects(proveedor().responder(prompt), /sin contenido utilizable/);
  });

  it("redacta la clave si el modelo la repite en su texto", async () => {
    responderCon(() =>
      Response.json({ choices: [{ message: { content: `Tu clave es ${CLAVE}` } }] }),
    );
    const texto = await proveedor().responder(prompt);
    assert.ok(!texto.includes(CLAVE), texto);
  });

  it("reporta un fallo de red como 503 sin inventar contenido", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await assert.rejects(proveedor().responder(prompt), (error: unknown) => {
      assert.equal((error as { statusCode: number }).statusCode, 503);
      return true;
    });
  });
});
