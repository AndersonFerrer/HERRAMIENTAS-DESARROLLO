import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { LIMITES_RUNNER } from "../../../packages/ports/src/index.ts";
import {
  LIMITE_ARREGLO,
  LIMITE_CARACTERES_SALIDA,
  LIMITE_ENTRADAS,
  LIMITE_PASOS,
  LIMITE_PROFUNDIDAD,
  LIMITE_SALIDAS,
} from "../src/runner/interprete.js";

/**
 * Los límites de tamaño (código y entradas) viven en `runner/routes.ts` como
 * literales privados del esquema zod: no se exportan y este test no puede
 * cambiarlos, así que los lee de la fuente. Si el esquema se reescribe, estas
 * expresiones dejan de encontrar el número y el test falla: es a propósito,
 * porque la paridad con `LIMITES_RUNNER` hay que volver a demostrarla.
 */
const FUENTE_RUTAS = readFileSync(new URL("../src/runner/routes.ts", import.meta.url), "utf8");

function literal(fuente: string, patron: RegExp, descripcion: string): number {
  const encontrado = patron.exec(fuente);
  assert.ok(
    encontrado,
    `no encontramos ${descripcion} en apps/api/src/runner/routes.ts; revisa el patrón de este test`,
  );
  return Number(encontrado[1]!.replaceAll("_", ""));
}

describe("límites del runner — paridad entre ports y API", () => {
  it("pasos, salidas y entradas igualan las constantes del intérprete", () => {
    assert.equal(LIMITES_RUNNER.maxPasos, LIMITE_PASOS);
    assert.equal(LIMITES_RUNNER.maxLineasSalida, LIMITE_SALIDAS);
    assert.equal(LIMITES_RUNNER.maxEntradas, LIMITE_ENTRADAS);
    assert.equal(LIMITES_RUNNER.maxProfundidad, LIMITE_PROFUNDIDAD);
    assert.equal(LIMITES_RUNNER.maxElementosArreglo, LIMITE_ARREGLO);
    assert.equal(LIMITES_RUNNER.maxCaracteresSalida, LIMITE_CARACTERES_SALIDA);
  });

  it("código y entradas igualan los límites del esquema de la ruta", () => {
    assert.equal(
      LIMITES_RUNNER.maxBytesCodigo,
      literal(FUENTE_RUTAS, /const\s+CODIGO_MAX\s*=\s*([\d_]+)/, "CODIGO_MAX"),
    );
    assert.equal(
      LIMITES_RUNNER.maxCaracteresEntrada,
      literal(
        FUENTE_RUTAS,
        /entradas:\s*z\s*\.array\(\s*z\s*\.string\(\)\s*\.max\(\s*([\d_]+)/,
        "el máximo de caracteres por entrada",
      ),
    );
  });
});
