/**
 * Tokenizador del pseudocódigo del curso (perfil PSeInt) para el resaltado del
 * editor. No interpreta el programa ni valida sintaxis: solo clasifica tramos
 * para pintarlos. La concatenación de los tokens es siempre el texto original.
 */

export type TipoToken =
  | "llano"
  | "palabra"
  | "cadena"
  | "numero"
  | "comentario"
  | "funcion";

export interface Token {
  tipo: TipoToken;
  texto: string;
}

/** Palabras reservadas de PSeInt (sin distinguir mayúsculas). */
const PALABRAS = new Set([
  "algoritmo",
  "finalgoritmo",
  "subproceso",
  "subalgoritmo",
  "finsubproceso",
  "funcion",
  "finfuncion",
  "definir",
  "como",
  "entero",
  "real",
  "caracter",
  "logico",
  "logica",
  "cadena",
  "leer",
  "escribir",
  "si",
  "entonces",
  "sino",
  "finsi",
  "mientras",
  "hacer",
  "finmientras",
  "para",
  "hasta",
  "con",
  "paso",
  "finpara",
  "repetir",
  "hastaque",
  "segun",
  "de",
  "otro",
  "finsegun",
  "y",
  "o",
  "no",
  "mod",
  "verdadero",
  "falso",
  "retornar",
  "por",
  "referencia",
  "dimension",
  "borrar",
  "pantalla",
  "esperar",
  "limpiar",
  "sin",
  "saltar",
]);

/** Funciones integradas que el curso usa con frecuencia. */
const FUNCIONES = new Set([
  "abs",
  "longitud",
  "subcadena",
  "mayusculas",
  "minusculas",
  "convertiranumero",
  "convertiratexto",
  "aleatorio",
  "azar",
  "sen",
  "cos",
  "tan",
  "exp",
  "log",
  "trunc",
  "redon",
  "rc",
]);

const IDENTIFICADOR = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_]*/y;
const NUMERO = /\d+(?:\.\d+)?/y;

function normalizar(texto: string): string {
  return texto.toLowerCase();
}

/**
 * Clasifica el código de punta a punta. Los espacios, operadores y signos van
 * como `llano` y se agrupan en un solo token para no generar miles de spans.
 */
export function tokenizar(codigo: string): Token[] {
  const tokens: Token[] = [];
  let llano = "";
  let i = 0;

  const cerrarLlano = () => {
    if (llano.length > 0) {
      tokens.push({ tipo: "llano", texto: llano });
      llano = "";
    }
  };

  const empujar = (tipo: TipoToken, texto: string) => {
    cerrarLlano();
    tokens.push({ tipo, texto });
  };

  while (i < codigo.length) {
    const resto = codigo.slice(i);

    // Comentario de una línea.
    if (resto.startsWith("//")) {
      const fin = codigo.indexOf("\n", i);
      const texto = fin === -1 ? codigo.slice(i) : codigo.slice(i, fin);
      empujar("comentario", texto);
      i += texto.length;
      continue;
    }

    // Cadena con comillas dobles o simples. Sin cierre, termina en el salto.
    const comilla = codigo[i];
    if (comilla === '"' || comilla === "'") {
      const finLinea = codigo.indexOf("\n", i);
      const limite = finLinea === -1 ? codigo.length : finLinea;
      const cierre = codigo.indexOf(comilla, i + 1);
      const fin = cierre !== -1 && cierre < limite ? cierre + 1 : limite;
      const texto = codigo.slice(i, fin);
      empujar("cadena", texto);
      i += texto.length;
      continue;
    }

    NUMERO.lastIndex = i;
    const numero = NUMERO.exec(codigo);
    if (numero !== null) {
      empujar("numero", numero[0]);
      i += numero[0].length;
      continue;
    }

    IDENTIFICADOR.lastIndex = i;
    const identificador = IDENTIFICADOR.exec(codigo);
    if (identificador !== null) {
      const texto = identificador[0];
      const clave = normalizar(texto);
      if (PALABRAS.has(clave)) empujar("palabra", texto);
      else if (FUNCIONES.has(clave)) empujar("funcion", texto);
      else llano += texto;
      i += texto.length;
      continue;
    }

    llano += codigo[i];
    i += 1;
  }

  cerrarLlano();
  return tokens;
}
