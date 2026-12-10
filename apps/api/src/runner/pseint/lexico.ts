/**
 * Léxico de expresiones del pseudocódigo. No interpreta: solo separa tokens de
 * una línea de expresión. Las cadenas aceptan comillas dobles o simples.
 */

import { ErrorPrograma } from "./errores.js";

export type Token =
  | { tipo: "numero"; valor: number }
  | { tipo: "cadena"; valor: string }
  | { tipo: "ident"; valor: string }
  | { tipo: "op"; valor: string };

const OPERADORES = [
  "<=",
  ">=",
  "<>",
  "=",
  "<",
  ">",
  "+",
  "-",
  "*",
  "/",
  "%",
  "^",
  "(",
  ")",
  "[",
  "]",
  ",",
];

const IDENTIFICADOR = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_]*/;
const NUMERO = /^[0-9]+(\.[0-9]+)?/;
const INICIO_IDENTIFICADOR = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_]/;

export function tokenizar(texto: string, linea: number): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < texto.length) {
    const c = texto[i]!;
    if (c === " " || c === "\t") {
      i += 1;
      continue;
    }
    if (c === '"' || c === "'") {
      const fin = texto.indexOf(c, i + 1);
      if (fin === -1) {
        throw new ErrorPrograma(linea, "Falta cerrar la cadena de texto.");
      }
      tokens.push({ tipo: "cadena", valor: texto.slice(i + 1, fin) });
      i = fin + 1;
      continue;
    }
    if (/[0-9]/.test(c)) {
      const crudo = NUMERO.exec(texto.slice(i))?.[0] ?? "0";
      tokens.push({ tipo: "numero", valor: Number(crudo) });
      i += crudo.length;
      continue;
    }
    if (INICIO_IDENTIFICADOR.test(c)) {
      const crudo = IDENTIFICADOR.exec(texto.slice(i))?.[0] ?? c;
      tokens.push({ tipo: "ident", valor: crudo });
      i += crudo.length;
      continue;
    }
    const op = OPERADORES.find((candidato) => texto.startsWith(candidato, i));
    if (!op) {
      throw new ErrorPrograma(
        linea,
        `Carácter no reconocido en la expresión: ${c}`,
      );
    }
    tokens.push({ tipo: "op", valor: op });
    i += op.length;
  }

  return tokens;
}
