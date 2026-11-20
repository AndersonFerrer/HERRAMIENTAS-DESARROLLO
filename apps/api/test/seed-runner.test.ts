import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import { ejecutar } from "../src/runner/interprete.js";

const SEED = new URL("../../../db/02_seed.sql", import.meta.url);

/**
 * Todos los bloques `$txt$...$txt$` del seed: cuerpo de cada material.
 * Los que contienen `Algoritmo` son los "Ejemplo ejecutable" y definen el
 * subconjunto obligatorio del intérprete.
 */
async function ejemplosDelSeed(): Promise<string[]> {
  const sql = await readFile(SEED, "utf8");
  const bloques: string[] = [];
  const re = /\$txt\$([\s\S]*?)\$txt\$/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(sql)) !== null) {
    const cuerpo = match[1]!.trim();
    if (/^Algoritmo\b/.test(cuerpo)) bloques.push(cuerpo);
  }
  return bloques;
}

describe("contenido del seed ↔ intérprete", () => {
  it("cada Ejemplo ejecutable del sílabo se ejecuta sin errores", async () => {
    const ejemplos = await ejemplosDelSeed();
    assert.ok(
      ejemplos.length >= 15,
      `esperaba al menos 15 ejemplos, encontré ${ejemplos.length}`,
    );

    // Entradas variadas: los ejemplos piden a lo sumo 3 valores y uno corta con 0.
    const entradas = [
      "15", "10", "1", "0", "2", "3", "4", "5", "6", "7",
      "8", "9", "11", "12", "13", "14", "16", "17", "18", "19",
    ];

    for (const codigo of ejemplos) {
      // NotaMaxima ends on -1; other examples use fixed counts or 0.
      const valores = codigo.startsWith("Algoritmo NotaMaxima")
        ? ["15", "25", "18", "-1"]
        : entradas;
      const resultado = ejecutar(codigo, valores);
      assert.deepEqual(
        resultado.errores,
        [],
        `el ejemplo falló:\n${codigo}\n---\n${resultado.errores.join("\n")}`,
      );
      assert.equal(resultado.exitCode, 0);
      if (codigo.startsWith("Algoritmo NotaMaxima")) {
        assert.deepEqual(resultado.salidas, ["Nota mas alta: 18"]);
      }
      assert.ok(resultado.salidas.length > 0, `sin salida:\n${codigo}`);
    }
  });

  it("todos los ejemplos empiezan en Algoritmo y cierran en FinAlgoritmo", async () => {
    for (const codigo of await ejemplosDelSeed()) {
      const lineas = codigo.split("\n").map((linea) => linea.trim()).filter(Boolean);
      assert.equal(lineas[0]!.toLowerCase().startsWith("algoritmo "), true);
      assert.equal(lineas[lineas.length - 1]!.toLowerCase(), "finalgoritmo");
    }
  });
});
