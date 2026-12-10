import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  crearEmbedderOpenAI,
  DIMENSIONES_EMBEDDING,
} from "../src/tutor/embeddings.js";

// Contrato del proveedor de embeddings sobre el SDK oficial: endpoint, formato
// float explícito (el SDK pide base64 por defecto), orden por `index` y saneo
// de errores sin filtrar la clave.
const CLAVE = "sk-embed-no-filtrar-1234567890";
const MODELO = "text-embedding-3-small";
const original = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = original;
});

interface Llamada {
  url: string;
  cuerpo: Record<string, unknown>;
  cabeceras: Record<string, string>;
}

function vector(valor: number): number[] {
  return Array.from({ length: DIMENSIONES_EMBEDDING }, () => valor);
}

function responderCon(
  respuesta: () => Response,
  llamadas: Llamada[] = [],
): Llamada[] {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const cabeceras: Record<string, string> = {};
    new Headers(init?.headers).forEach((valor, nombre) => {
      cabeceras[nombre] = valor;
    });
    llamadas.push({
      url: String(url),
      cuerpo: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      cabeceras,
    });
    return respuesta();
  }) as unknown as typeof fetch;
  return llamadas;
}

function embedder() {
  return crearEmbedderOpenAI({
    apiKey: CLAVE,
    model: MODELO,
    baseUrl: "http://127.0.0.1:9/v1",
    timeoutMs: 1_000,
  });
}

describe("proveedor de embeddings: contrato del SDK", () => {
  it("usa /embeddings con encoding_format float y devuelve los vectores", async () => {
    const llamadas = responderCon(() =>
      Response.json({
        object: "list",
        model: MODELO,
        data: [
          { object: "embedding", index: 1, embedding: vector(0.25) },
          { object: "embedding", index: 0, embedding: vector(0.5) },
        ],
      }),
    );

    const vectores = await embedder().embeber(["uno", "dos"]);

    assert.equal(vectores.length, 2);
    assert.equal(vectores[0]![0], 0.5, "se ordena por index");
    assert.equal(vectores[1]![0], 0.25);
    assert.equal(vectores[0]!.length, DIMENSIONES_EMBEDDING);

    const llamada = llamadas[0]!;
    assert.equal(llamada.url, "http://127.0.0.1:9/v1/embeddings");
    assert.equal(llamada.cuerpo.model, MODELO);
    assert.deepEqual(llamada.cuerpo.input, ["uno", "dos"]);
    assert.equal(
      llamada.cuerpo.encoding_format,
      "float",
      "el SDK pide base64 por defecto; aquí se fuerza float",
    );
    assert.equal(llamada.cabeceras.authorization, `Bearer ${CLAVE}`);
  });

  it("traduce un 401 a 503 sin filtrar la clave", async () => {
    responderCon(() =>
      Response.json(
        {
          error: {
            message: `Incorrect API key provided: ${CLAVE}`,
            code: "invalid_api_key",
            type: "invalid_request_error",
          },
        },
        { status: 401 },
      ),
    );

    await assert.rejects(embedder().embeber(["uno"]), (error: unknown) => {
      const fallo = error as { statusCode: number; codigo: string; message: string };
      assert.equal(fallo.statusCode, 503);
      assert.equal(fallo.codigo, "servicio_no_disponible");
      assert.match(fallo.message, /401/);
      assert.match(fallo.message, /invalid_api_key/);
      assert.ok(!fallo.message.includes(CLAVE), fallo.message);
      assert.ok(!/bearer\s+sk-/i.test(fallo.message), fallo.message);
      return true;
    });
  });

  it("rechaza un vector con dimensión distinta antes de guardar nada", async () => {
    responderCon(() =>
      Response.json({
        object: "list",
        model: MODELO,
        data: [{ object: "embedding", index: 0, embedding: [0.1, 0.2] }],
      }),
    );

    await assert.rejects(embedder().embeber(["uno"]), /dimensiones/);
  });

  it("no llama al proveedor cuando no hay textos", async () => {
    let tocado = false;
    globalThis.fetch = (async () => {
      tocado = true;
      return Response.json({ data: [] });
    }) as unknown as typeof fetch;

    assert.deepEqual(await embedder().embeber([]), []);
    assert.equal(tocado, false);
  });

  it("no reintenta cuando el proveedor de embeddings responde 500", async () => {
    const llamadas = responderCon(() =>
      Response.json({ error: { message: "boom" } }, { status: 500 }),
    );

    await assert.rejects(embedder().embeber(["uno"]), (error: unknown) => {
      assert.equal((error as { statusCode: number }).statusCode, 503);
      return true;
    });
    assert.equal(llamadas.length, 1, "sin reintentos ocultos");
  });

  it("traduce un 200 malformado a 503 sin filtrar la clave", async () => {
    responderCon(() =>
      new Response(`<html>${CLAVE}</html>`, {
        status: 200,
        headers: { "content-type": "text/html" },
      }),
    );
    await assert.rejects(embedder().embeber(["uno"]), (error: unknown) => {
      const fallo = error as { statusCode?: number; codigo?: string; message: string };
      assert.equal(fallo.statusCode, 503);
      assert.equal(fallo.codigo, "servicio_no_disponible");
      assert.ok(!fallo.message.includes(CLAVE), fallo.message);
      return true;
    });

    responderCon(() => Response.json({ object: "list" }));
    await assert.rejects(embedder().embeber(["uno"]), (error: unknown) => {
      assert.equal((error as { statusCode?: number }).statusCode, 503);
      return true;
    });

    responderCon(() => Response.json({ data: [{ index: 0, embedding: null }] }));
    await assert.rejects(embedder().embeber(["uno"]), (error: unknown) => {
      assert.equal((error as { statusCode?: number }).statusCode, 503);
      return true;
    });
  });
});
