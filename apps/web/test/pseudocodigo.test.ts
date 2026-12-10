import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { tokenizar, type TipoToken } from "../src/lib/pseudocodigo.ts";

/** Concatena los tokens: el resaltado nunca puede cambiar el texto del editor. */
function plano(tokens: Array<{ texto: string }>): string {
  return tokens.map((token) => token.texto).join("");
}

function tipos(tokens: Array<{ tipo: TipoToken; texto: string }>): string[] {
  return tokens
    .filter((token) => token.tipo !== "llano")
    .map((token) => `${token.tipo}:${token.texto}`);
}

describe("tokenizador de pseudocódigo PSeInt", () => {
  test("marca las palabras reservadas sin importar mayúsculas", () => {
    const tokens = tokenizar("Algoritmo MiPrograma\n  SI x Entonces\nFinAlgoritmo");
    assert.deepEqual(tipos(tokens), [
      "palabra:Algoritmo",
      "palabra:SI",
      "palabra:Entonces",
      "palabra:FinAlgoritmo",
    ]);
  });

  test("distingue cadenas, números y comentarios", () => {
    const tokens = tokenizar('Escribir "Hola 3"\nLeer x // nota 2\nDefinir n Como Real\nn <- 3.14');
    assert.deepEqual(tipos(tokens), [
      "palabra:Escribir",
      "cadena:\"Hola 3\"",
      "palabra:Leer",
      "comentario:// nota 2",
      "palabra:Definir",
      "palabra:Como",
      "palabra:Real",
      "numero:3.14",
    ]);
  });

  test("una palabra reservada dentro de una cadena no se resalta", () => {
    const tokens = tokenizar('Escribir "Si Mientras Para"');
    assert.deepEqual(
      tokens.filter((token) => token.tipo === "palabra").map((token) => token.texto),
      ["Escribir"],
    );
    assert.ok(tokens.some((token) => token.tipo === "cadena" && token.texto === '"Si Mientras Para"'));
  });

  test("un // dentro de una cadena no abre un comentario", () => {
    const tokens = tokenizar('Escribir "http://ejemplo" // real');
    const comentarios = tokens.filter((token) => token.tipo === "comentario");
    assert.deepEqual(comentarios.map((token) => token.texto), ["// real"]);
  });

  test("reconoce funciones integradas en cualquier caja", () => {
    const tokens = tokenizar("Longitud(x) + LONGITUD(y) + subcadena(s, 1, 2)");
    assert.deepEqual(
      tokens.filter((token) => token.tipo === "funcion").map((token) => token.texto),
      ["Longitud", "LONGITUD", "subcadena"],
    );
  });

  test("resalta la parte avanzada: Retornar, Por Referencia y las funciones nuevas", () => {
    const tokens = tokenizar(
      'Retornar ConvertirANumero("7") + Abs(-1) + Sen(0)\nSubProceso f(x Por Referencia)',
    );
    assert.deepEqual(
      tokens.filter((token) => token.tipo === "funcion").map((token) => token.texto),
      ["ConvertirANumero", "Abs", "Sen"],
    );
    assert.deepEqual(
      tokens.filter((token) => token.tipo === "palabra").map((token) => token.texto),
      ["Retornar", "SubProceso", "Por", "Referencia"],
    );
  });

  test("el texto concatenado es exactamente el código original", () => {
    const codigo = [
      "Algoritmo Promedio",
      '  Escribir "Ingresa nota"',
      "  Leer n1 // primera",
      "  Si n1 >= 11 Entonces",
      '    Escribir "Aprobado"',
      "  Sino",
      "    Escribir 'Desaprobado'",
      "  FinSi",
      "FinAlgoritmo",
    ].join("\n");
    assert.equal(plano(tokenizar(codigo)), codigo);
  });

  test("una cadena sin cerrar llega hasta el final de la línea y no rompe el resto", () => {
    const tokens = tokenizar('Escribir "sin cerrar\nLeer x');
    assert.ok(tokens.some((token) => token.tipo === "cadena" && token.texto === '"sin cerrar'));
    assert.deepEqual(
      tokens.filter((token) => token.tipo === "palabra").map((token) => token.texto),
      ["Escribir", "Leer"],
    );
  });

  test("un código vacío no produce tokens", () => {
    assert.deepEqual(tokenizar(""), []);
  });
});
