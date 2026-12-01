import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { SIN_NOTA, promedio, promedioTexto } from "../src/lib/notas.ts";

describe("promedio", () => {
  test("promedia las notas que existen", () => {
    assert.equal(promedio([12, 16]), 14);
  });

  test("ignora null y undefined en vez de contarlos como cero", () => {
    assert.equal(promedio([10, null, 20]), 15);
    assert.equal(promedio([null, 18, undefined, 14]), 16);
  });

  test("sin ninguna nota devuelve null", () => {
    assert.equal(promedio([]), null);
    assert.equal(promedio([null, undefined]), null);
  });

  test("con una sola nota no hay media que redondear", () => {
    assert.equal(promedio([15.5]), 15.5);
  });

  test("una nota imposible no envenena la media", () => {
    assert.equal(promedio([Number.NaN, 10]), 10);
    assert.equal(promedio([10, Number.POSITIVE_INFINITY]), 10);
    assert.equal(promedio([Number.NaN, Number.POSITIVE_INFINITY]), null);
  });

  test("no modifica el arreglo original", () => {
    const notas = [10, null, 20];
    promedio(notas);
    assert.deepEqual(notas, [10, null, 20]);
  });
});

describe("promedioTexto", () => {
  test("muestra la media con un decimal", () => {
    assert.equal(promedioTexto([15, 16]), "15.5");
    assert.equal(promedioTexto([12, 13, 13]), "12.7");
    assert.equal(promedioTexto([14, 14]), "14.0");
  });

  test("una nota entera se muestra con su decimal", () => {
    assert.equal(promedioTexto([20]), "20.0");
  });

  test("sin notas muestra la raya", () => {
    assert.equal(promedioTexto([]), SIN_NOTA);
    assert.equal(promedioTexto([null, undefined]), SIN_NOTA);
    assert.equal(promedioTexto([Number.NaN]), SIN_NOTA);
  });
});
