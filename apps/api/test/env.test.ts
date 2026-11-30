import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { cargarEntornoLocal } from "../src/env.js";

const dir = mkdtempSync(join(tmpdir(), "algo-env-"));
after(() => rmSync(dir, { recursive: true, force: true }));

describe("carga del .env local de la API", () => {
  it("lee el archivo y deja ganar lo exportado en el shell", () => {
    const ruta = join(dir, "completo.env");
    writeFileSync(
      ruta,
      [
        "OPENAI_API_KEY=desde-archivo",
        "OPENAI_MODEL=gpt-6-luna",
        "# comentario que se ignora",
        'OPENAI_BASE_URL="https://api.openai.com/v1"',
        "OPENAI_TIMEOUT_MS=25000",
        "",
      ].join("\n"),
    );
    const entorno: NodeJS.ProcessEnv = { OPENAI_API_KEY: "desde-shell" };
    assert.equal(cargarEntornoLocal(ruta, entorno), true);
    assert.equal(entorno.OPENAI_API_KEY, "desde-shell", "el shell tiene prioridad");
    assert.equal(entorno.OPENAI_MODEL, "gpt-6-luna");
    assert.equal(entorno.OPENAI_BASE_URL, "https://api.openai.com/v1");
    assert.equal(entorno.OPENAI_TIMEOUT_MS, "25000");
  });

  it("no hace nada cuando el archivo no existe", () => {
    const entorno: NodeJS.ProcessEnv = {};
    assert.equal(cargarEntornoLocal(join(dir, "no-existe.env"), entorno), false);
    assert.deepEqual(entorno, {});
  });

  it("no inventa variables con un archivo que sólo tiene comentarios", () => {
    const ruta = join(dir, "comentarios.env");
    writeFileSync(ruta, "\n# sólo comentarios\n\n");
    const entorno: NodeJS.ProcessEnv = {};
    assert.equal(cargarEntornoLocal(ruta, entorno), false);
    assert.deepEqual(entorno, {});
  });
});
