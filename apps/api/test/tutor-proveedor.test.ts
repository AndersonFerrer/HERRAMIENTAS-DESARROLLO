import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { crearTutorOpenAI, type TutorPrompt } from "../src/tutor/provider.js";

// Sondeos del verificador independiente (T5) más el contrato de la Responses API:
// la clave de OpenAI no puede salir en un mensaje, el error del proveedor no debe
// arrastrar su marcado, y la petición no puede llevar parámetros que el modelo
// rechaza (temperature) ni usar el endpoint viejo de Chat Completions.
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

interface Llamada {
  url: string;
  cuerpo: Record<string, unknown>;
  cabeceras: Record<string, string>;
}

function responderCon(
  respuesta: () => Response,
  llamadas: Llamada[] = [],
): Llamada[] {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    llamadas.push({
      url: String(url),
      cuerpo: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      cabeceras: cabecerasDe(init),
    });
    return respuesta();
  }) as unknown as typeof fetch;
  return llamadas;
}

/** El SDK envía un `Headers`, no un objeto plano. */
function cabecerasDe(init?: RequestInit): Record<string, string> {
  const salida: Record<string, string> = {};
  new Headers(init?.headers).forEach((valor, nombre) => {
    salida[nombre] = valor;
  });
  return salida;
}

function exito(texto: string): Response {
  return Response.json({
    id: "resp_123",
    object: "response",
    status: "completed",
    output: [
      { type: "reasoning", id: "rs_1", summary: [] },
      {
        type: "message",
        role: "assistant",
        content: [{ type: "output_text", text: texto, annotations: [] }],
      },
    ],
  });
}

describe("proveedor del tutor: contrato y saneo", () => {
  it("usa la Responses API con instrucciones e input, sin temperature", async () => {
    const llamadas = responderCon(() => exito("Valida antes del Si."));
    const texto = await proveedor().responder(prompt);

    assert.equal(texto, "Valida antes del Si.");
    const llamada = llamadas[0]!;
    assert.equal(llamada.url, "http://127.0.0.1:9/v1/responses");
    assert.ok(!llamada.url.includes("chat/completions"), llamada.url);
    assert.equal(llamada.cuerpo.model, "gpt-6-luna");
    assert.ok(
      typeof llamada.cuerpo.instructions === "string" &&
        (llamada.cuerpo.instructions as string).includes("tutor"),
      "las reglas del sistema viajan como instructions",
    );
    const entrada = String(llamada.cuerpo.input);
    assert.ok(entrada.includes("¿cómo valido la entrada?"), entrada);
    assert.ok(entrada.includes("Valida la entrada antes del Si."), entrada);
    assert.ok(!("temperature" in llamada.cuerpo), "el modelo rechaza temperature");
    assert.equal(llamada.cuerpo.store, false, "no guardar el material del curso en el proveedor");
    assert.equal(llamada.cabeceras.authorization, `Bearer ${CLAVE}`);
  });

  it("toma sólo el texto de salida e ignora el razonamiento del modelo", async () => {
    responderCon(() =>
      Response.json({
        output: [
          { type: "reasoning", summary: [{ type: "summary_text", text: "pensando…" }] },
          {
            type: "message",
            content: [
              { type: "output_text", text: "Primera parte." },
              { type: "output_text", text: "Segunda parte." },
            ],
          },
        ],
      }),
    );
    const texto = await proveedor().responder(prompt);
    assert.equal(texto, "Primera parte.\nSegunda parte.");
    assert.ok(!texto.includes("pensando"));
  });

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

  it("rechaza un 200 sin output_text utilizable", async () => {
    responderCon(() => new Response("<html>gateway</html>", { status: 200 }));
    await assert.rejects(proveedor().responder(prompt), /sin contenido utilizable/);
    responderCon(() => new Response('{"output":', { status: 200 }));
    await assert.rejects(proveedor().responder(prompt), /sin contenido utilizable/);
    responderCon(() => Response.json({ output: [{ type: "reasoning", summary: [] }] }));
    await assert.rejects(proveedor().responder(prompt), /sin contenido utilizable/);
  });

  it("redacta la clave si el modelo la repite en su texto", async () => {
    responderCon(() => exito(`Tu clave es ${CLAVE}`));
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

  it("no reintenta cuando el proveedor responde 500 (maxRetries 0)", async () => {
    const llamadas = responderCon(() =>
      Response.json(
        { error: { message: "boom", code: "server_error" } },
        { status: 500 },
      ),
    );

    await assert.rejects(proveedor().responder(prompt), (error: unknown) => {
      assert.equal((error as { statusCode: number }).statusCode, 503);
      return true;
    });
    assert.equal(llamadas.length, 1, "sin reintentos ocultos");
  });
});
