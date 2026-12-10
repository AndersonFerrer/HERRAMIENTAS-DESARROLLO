import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { enviaConEnter } from "../src/features/tutor/entrada.ts";

/** Tecla mínima: el helper solo mira `key`, `shiftKey` y `preventDefault`. */
function tecla(key: string, shiftKey = false) {
  let prevenido = false;
  return {
    key,
    shiftKey,
    preventDefault: () => {
      prevenido = true;
    },
    get prevenido() {
      return prevenido;
    },
  };
}

describe("Enter en el campo de pregunta del tutor", () => {
  test("Enter envía y cancela el salto de línea", () => {
    const t = tecla("Enter");
    assert.equal(enviaConEnter(t), true);
    assert.equal(t.prevenido, true);
  });

  test("Shift+Enter inserta un salto de línea", () => {
    const t = tecla("Enter", true);
    assert.equal(enviaConEnter(t), false);
    assert.equal(t.prevenido, false);
  });

  test("cualquier otra tecla no envía", () => {
    const t = tecla("a");
    assert.equal(enviaConEnter(t), false);
    assert.equal(t.prevenido, false);
  });
});
