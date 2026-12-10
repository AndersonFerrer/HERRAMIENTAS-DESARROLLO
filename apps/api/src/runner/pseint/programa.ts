/**
 * Parser del pseudocódigo: separa líneas y sentencias, extrae los subprocesos
 * y construye el AST. La validación de declaraciones y llamadas vive aparte.
 */

import type { Destino, Expr, Linea, Nodo, NombreTipo, Parametro, Programa, Subproceso } from "./ast.js";
import { ErrorPrograma } from "./errores.js";
import { parsearExpresion } from "./expresiones.js";

const IDENT = "[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_]*";
const IDENT_RE = new RegExp(`^${IDENT}$`);
const IDENT_CON_INDICE = new RegExp(`^(${IDENT})\\s*\\[([\\s\\S]*)\\]$`);

const TIPOS: Readonly<Record<string, NombreTipo>> = {
  entero: "entero",
  real: "real",
  cadena: "cadena",
  logico: "logico",
  lógico: "logico",
  booleano: "logico",
  caracter: "caracter",
  carácter: "caracter",
};

function normalizarTipo(texto: string): NombreTipo | null {
  return TIPOS[texto.toLowerCase()] ?? null;
}

/** Quita `//` fuera de cadenas, respetando comillas simples y dobles. */
function quitarComentario(linea: string): string {
  let comilla: string | null = null;
  for (let i = 0; i < linea.length; i += 1) {
    const c = linea[i]!;
    if (comilla) {
      if (c === comilla) comilla = null;
      continue;
    }
    if (c === '"' || c === "'") {
      comilla = c;
      continue;
    }
    if (c === "/" && linea[i + 1] === "/") return linea.slice(0, i);
  }
  return linea;
}

/** Varias instrucciones por línea separadas por `;` fuera de cadenas. */
function dividirSentencias(texto: string): string[] {
  const partes: string[] = [];
  let actual = "";
  let comilla: string | null = null;
  for (const c of texto) {
    if (comilla) {
      actual += c;
      if (c === comilla) comilla = null;
      continue;
    }
    if (c === '"' || c === "'") {
      comilla = c;
      actual += c;
      continue;
    }
    if (c === ";") {
      partes.push(actual);
      actual = "";
      continue;
    }
    actual += c;
  }
  partes.push(actual);
  return partes;
}

/** Divide por comas de nivel superior, respetando paréntesis, corchetes y cadenas. */
export function dividirArgumentos(texto: string): string[] {
  const partes: string[] = [];
  let actual = "";
  let profundidad = 0;
  let comilla: string | null = null;

  for (const c of texto) {
    if (comilla) {
      actual += c;
      if (c === comilla) comilla = null;
      continue;
    }
    if (c === '"' || c === "'") {
      comilla = c;
      actual += c;
      continue;
    }
    if (c === "(" || c === "[") profundidad += 1;
    if (c === ")" || c === "]") profundidad -= 1;
    if (c === "," && profundidad === 0) {
      partes.push(actual);
      actual = "";
      continue;
    }
    actual += c;
  }
  partes.push(actual);
  return partes.map((parte) => parte.trim()).filter((parte) => parte !== "");
}

function prepararLineas(codigo: string): Linea[] {
  const lineas: Linea[] = [];
  codigo.split(/\r?\n/).forEach((cruda, indice) => {
    for (const sentencia of dividirSentencias(quitarComentario(cruda))) {
      const texto = sentencia.trim();
      if (texto !== "") lineas.push({ numero: indice + 1, texto });
    }
  });
  return lineas;
}

type Matcher = (low: string) => string | null;

const exacto = (...nombres: string[]): Matcher => {
  return (low) => (nombres.includes(low) ? low : null);
};

function cierreDeCaso(low: string): string | null {
  if (low === "finsegun") return "finsegun";
  if (/^caso\s+.+:$/.test(low)) return "caso";
  if (/^de otro modo\s*:$/.test(low)) return "de otro modo";
  return null;
}

function cierreDeRepetir(low: string): string | null {
  if (low === "hasta que" || low.startsWith("hasta que ")) return "hasta que";
  return null;
}

/**
 * Cierres que pertenecen a otro bloque. Si aparecen dentro de un bloque que no
 * los reclama, ese bloque quedó abierto.
 */
function cierreAjeno(low: string): string | null {
  if (
    low === "finalgoritmo" ||
    low === "sino" ||
    low === "finsi" ||
    low === "finmientras" ||
    low === "finpara" ||
    low === "finsegun" ||
    low === "finsubproceso" ||
    low === "finfuncion"
  ) {
    return low;
  }
  if (low === "hasta que" || low.startsWith("hasta que ")) return "hasta que";
  if (/^caso\s+.+:$/.test(low)) return "caso";
  if (/^de otro modo\s*:$/.test(low)) return "de otro modo";
  return null;
}

function parsearParametros(texto: string, linea: number): Parametro[] {
  if (texto.trim() === "") return [];
  const parametros: Parametro[] = [];
  const vistos = new Set<string>();
  for (const parte of dividirArgumentos(texto)) {
    const match = new RegExp(
      `^(${IDENT})(?:\\s+por\\s+(valor|referencia))?$`,
      "i",
    ).exec(parte);
    if (!match) {
      throw new ErrorPrograma(
        linea,
        `Parámetro inválido: ${parte}. Usa nombre o nombre Por Valor / Por Referencia.`,
      );
    }
    const nombre = match[1]!;
    if (vistos.has(nombre.toLowerCase())) {
      throw new ErrorPrograma(linea, `El parámetro "${nombre}" está repetido.`);
    }
    vistos.add(nombre.toLowerCase());
    parametros.push({
      nombre,
      porReferencia: match[2]?.toLowerCase() === "referencia",
      linea,
    });
  }
  return parametros;
}

function parsearCabecera(linea: Linea): Subproceso {
  const funcion = new RegExp(
    `^funcion\\s+(${IDENT})\\s*<-\\s*(${IDENT})\\s*(?:\\((.*)\\))?$`,
    "i",
  ).exec(linea.texto);
  if (funcion) {
    return {
      nombre: funcion[2]!,
      resultado: funcion[1]!,
      parametros: parsearParametros(funcion[3] ?? "", linea.numero),
      cuerpo: [],
      linea: linea.numero,
    };
  }

  const subproceso = new RegExp(
    `^subproceso\\s+(${IDENT})\\s*(?:\\((.*)\\))?$`,
    "i",
  ).exec(linea.texto);
  if (subproceso) {
    return {
      nombre: subproceso[1]!,
      resultado: null,
      parametros: parsearParametros(subproceso[2] ?? "", linea.numero),
      cuerpo: [],
      linea: linea.numero,
    };
  }

  throw new ErrorPrograma(
    linea.numero,
    "Cabecera inválida. Usa: SubProceso nombre(parametros) o Funcion resultado <- nombre(parametros).",
  );
}

function extraerSubprocesos(lineas: Linea[]): {
  subprocesos: Map<string, Subproceso>;
  restantes: Linea[];
} {
  const subprocesos = new Map<string, Subproceso>();
  const consumidas = new Set<number>();

  for (let i = 0; i < lineas.length; i += 1) {
    if (!/^(subproceso|funcion)\b/i.test(lineas[i]!.texto)) continue;
    const cabecera = parsearCabecera(lineas[i]!);
    const cierre = cabecera.resultado === null ? "finsubproceso" : "finfuncion";
    let fin = -1;

    for (let j = i + 1; j < lineas.length; j += 1) {
      const low = lineas[j]!.texto.toLowerCase();
      if (/^algoritmo\b/.test(low)) {
        throw new ErrorPrograma(
          lineas[j]!.numero,
          "El Algoritmo principal no puede ir dentro de un SubProceso.",
        );
      }
      if (/^(subproceso|funcion)\b/.test(low)) {
        throw new ErrorPrograma(
          lineas[j]!.numero,
          "No se pueden anidar SubProcesos: cierra el anterior con FinSubProceso o FinFuncion.",
        );
      }
      if (low === cierre) {
        fin = j;
        break;
      }
      if (low === "finsubproceso" || low === "finfuncion") {
        throw new ErrorPrograma(
          lineas[j]!.numero,
          `Se esperaba ${cierre === "finfuncion" ? "FinFuncion" : "FinSubProceso"} y se encontró "${lineas[j]!.texto}".`,
        );
      }
    }

    if (fin === -1) {
      throw new ErrorPrograma(
        cabecera.linea,
        `Falta cerrar el SubProceso con ${cierre === "finfuncion" ? "FinFuncion" : "FinSubProceso"}.`,
      );
    }

    const cuerpoLineas = lineas.slice(i + 1, fin);
    const bloque = parsearBloque(cuerpoLineas, 0, () => null);
    if (bloque.ajeno !== null || bloque.i !== cuerpoLineas.length) {
      const sobrante = cuerpoLineas[bloque.i];
      throw new ErrorPrograma(
        sobrante?.numero ?? cabecera.linea,
        sobrante
          ? `"${sobrante.texto}" cierra un bloque que no está abierto.`
          : "El SubProceso tiene un bloque sin cerrar.",
      );
    }
    cabecera.cuerpo = bloque.nodos;

    const claveSub = cabecera.nombre.toLowerCase();
    if (subprocesos.has(claveSub)) {
      throw new ErrorPrograma(
        cabecera.linea,
        `El subproceso "${cabecera.nombre}" está definido dos veces.`,
      );
    }
    subprocesos.set(claveSub, cabecera);

    for (let k = i; k <= fin; k += 1) consumidas.add(k);
    i = fin;
  }

  return {
    subprocesos,
    restantes: lineas.filter((_, indice) => !consumidas.has(indice)),
  };
}

export function parsearDestino(texto: string, linea: number): Destino {
  const limpio = texto.trim();
  const conIndice = IDENT_CON_INDICE.exec(limpio);
  if (conIndice) {
    const indices = dividirArgumentos(conIndice[2]!).map((parte) =>
      parsearExpresion(parte, linea),
    );
    if (indices.length === 0) {
      throw new ErrorPrograma(linea, `Falta el índice de ${conIndice[1]}.`);
    }
    return { nombre: conIndice[1]!, indices };
  }
  if (!IDENT_RE.test(limpio)) {
    throw new ErrorPrograma(linea, `Destino inválido: ${limpio}.`);
  }
  return { nombre: limpio, indices: [] };
}

/** Encuentra `<-` fuera de cadenas y corchetes y separa la asignación. */
function partirAsignacion(
  texto: string,
): { izquierda: string; derecha: string } | null {
  let comilla: string | null = null;
  let corchetes = 0;
  for (let i = 0; i < texto.length; i += 1) {
    const c = texto[i]!;
    if (comilla) {
      if (c === comilla) comilla = null;
      continue;
    }
    if (c === '"' || c === "'") {
      comilla = c;
      continue;
    }
    if (c === "[") corchetes += 1;
    else if (c === "]") corchetes -= 1;
    else if (c === "<" && texto[i + 1] === "-" && corchetes === 0) {
      return {
        izquierda: texto.slice(0, i).trim(),
        derecha: texto.slice(i + 2).trim(),
      };
    }
  }
  return null;
}

export function parsearBloque(
  lineas: Linea[],
  desde: number,
  esTerminador: Matcher,
): {
  nodos: Nodo[];
  i: number;
  terminador: string | null;
  ajeno: string | null;
} {
  const nodos: Nodo[] = [];
  let i = desde;

  while (i < lineas.length) {
    const { numero, texto } = lineas[i]!;
    const low = texto.toLowerCase();

    const cierre = esTerminador(low);
    if (cierre) return { nodos, i, terminador: cierre, ajeno: null };
    const ajeno = cierreAjeno(low);
    if (ajeno) return { nodos, i, terminador: null, ajeno };

    if (/^algoritmo\b/i.test(texto)) {
      throw new ErrorPrograma(numero, "Algoritmo anidado no permitido.");
    }

    if (/^definir\b/i.test(texto)) {
      const match = new RegExp(
        `^definir\\s+(.+?)\\s+como\\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)$`,
        "i",
      ).exec(texto);
      if (!match) {
        throw new ErrorPrograma(
          numero,
          "Declaración inválida. Usa: Definir nombre Como Tipo.",
        );
      }
      const tipoDato = normalizarTipo(match[2]!);
      if (tipoDato === null) {
        throw new ErrorPrograma(numero, `Tipo de dato no soportado: ${match[2]}.`);
      }
      for (const nombre of dividirArgumentos(match[1]!)) {
        if (!IDENT_RE.test(nombre)) {
          throw new ErrorPrograma(numero, `Nombre de variable inválido: ${nombre}.`);
        }
        nodos.push({ tipo: "declarar", nombre, tipoDato, linea: numero });
      }
      i += 1;
      continue;
    }

    if (/^dimension\b/i.test(texto)) {
      const match = new RegExp(`^dimension\\s+(${IDENT})\\s*\\[([\\s\\S]*)\\]$`, "i").exec(
        texto,
      );
      if (!match) {
        throw new ErrorPrograma(
          numero,
          "Dimensión inválida. Usa: Dimension nombre[tamaño] o Dimension nombre[filas, columnas].",
        );
      }
      const dimensiones = dividirArgumentos(match[2]!).map((parte) =>
        parsearExpresion(parte, numero),
      );
      if (dimensiones.length === 0) {
        throw new ErrorPrograma(numero, "Dimension necesita al menos un tamaño.");
      }
      nodos.push({ tipo: "dimensionar", nombre: match[1]!, dimensiones, linea: numero });
      i += 1;
      continue;
    }

    if (/^escribir\b/i.test(texto)) {
      let resto = texto.replace(/^escribir\b/i, "").trim();
      const sinSaltar = /\s+sin\s+saltar\s*$/i.test(resto);
      if (sinSaltar) {
        resto = resto.replace(/\s+sin\s+saltar\s*$/i, "").trim();
      }
      if (resto === "") {
        throw new ErrorPrograma(numero, "Escribir necesita al menos un valor.");
      }
      nodos.push({
        tipo: "escribir",
        args: dividirArgumentos(resto).map((parte) => parsearExpresion(parte, numero)),
        sinSaltar,
        linea: numero,
      });
      i += 1;
      continue;
    }

    if (/^leer\b/i.test(texto)) {
      const resto = texto.replace(/^leer\b/i, "").trim();
      const destinos = dividirArgumentos(resto).map((parte) =>
        parsearDestino(parte, numero),
      );
      if (destinos.length === 0) {
        throw new ErrorPrograma(numero, "Leer necesita una variable. Ej: Leer nota.");
      }
      nodos.push({ tipo: "leer", destinos, linea: numero });
      i += 1;
      continue;
    }

    if (/^si\b/i.test(texto)) {
      const match = /^si\s+(.+?)\s+entonces$/i.exec(texto);
      if (!match) {
        throw new ErrorPrograma(numero, "Usa: Si <condición> Entonces.");
      }
      const cond = parsearExpresion(match[1]!, numero);
      const rama = parsearBloque(lineas, i + 1, exacto("sino", "finsi"));
      let sino: Nodo[] = [];
      let siguiente = rama.i;
      let terminador = rama.terminador;

      if (terminador === "sino") {
        const otra = parsearBloque(lineas, rama.i + 1, exacto("finsi"));
        sino = otra.nodos;
        siguiente = otra.i;
        terminador = otra.terminador;
      }

      if (terminador !== "finsi") {
        throw new ErrorPrograma(numero, "Falta cerrar el Si con FinSi.");
      }

      nodos.push({ tipo: "si", cond, entonces: rama.nodos, sino, linea: numero });
      i = siguiente + 1;
      continue;
    }

    if (/^mientras\b/i.test(texto)) {
      const match = /^mientras\s+(.+?)\s+hacer$/i.exec(texto);
      if (!match) {
        throw new ErrorPrograma(numero, "Usa: Mientras <condición> Hacer.");
      }
      const cond = parsearExpresion(match[1]!, numero);
      const cuerpo = parsearBloque(lineas, i + 1, exacto("finmientras"));
      if (cuerpo.terminador !== "finmientras") {
        throw new ErrorPrograma(numero, "Falta cerrar el Mientras con FinMientras.");
      }
      nodos.push({ tipo: "mientras", cond, cuerpo: cuerpo.nodos, linea: numero });
      i = cuerpo.i + 1;
      continue;
    }

    if (/^para\b/i.test(texto)) {
      const match = new RegExp(
        `^para\\s+(${IDENT})\\s*<-\\s*(.+?)\\s+hasta\\s+(.+?)(?:\\s+con\\s+paso\\s+(.+?))?\\s+hacer$`,
        "i",
      ).exec(texto);
      if (!match) {
        throw new ErrorPrograma(numero, "Usa: Para i <- inicio Hasta fin Hacer.");
      }
      const cuerpo = parsearBloque(lineas, i + 1, exacto("finpara"));
      if (cuerpo.terminador !== "finpara") {
        throw new ErrorPrograma(numero, "Falta cerrar el Para con FinPara.");
      }
      nodos.push({
        tipo: "para",
        variable: match[1]!,
        desde: parsearExpresion(match[2]!, numero),
        hasta: parsearExpresion(match[3]!, numero),
        paso: match[4]
          ? parsearExpresion(match[4], numero)
          : { tipo: "literal", valor: 1 },
        cuerpo: cuerpo.nodos,
        linea: numero,
      });
      i = cuerpo.i + 1;
      continue;
    }

    if (/^repetir$/i.test(texto)) {
      const cuerpo = parsearBloque(lineas, i + 1, cierreDeRepetir);
      if (cuerpo.terminador !== "hasta que") {
        throw new ErrorPrograma(
          numero,
          "Falta cerrar el Repetir con Hasta Que <condición>.",
        );
      }
      const lineaCierre = lineas[cuerpo.i]!;
      const cond = parsearExpresion(
        lineaCierre.texto.replace(/^hasta\s+que\s+/i, ""),
        lineaCierre.numero,
      );
      nodos.push({ tipo: "repetir", cuerpo: cuerpo.nodos, cond, linea: numero });
      i = cuerpo.i + 1;
      continue;
    }

    if (/^segun\b/i.test(texto)) {
      const match = /^segun\s+(.+?)\s+hacer$/i.exec(texto);
      if (!match) {
        throw new ErrorPrograma(numero, "Usa: Segun <expresión> Hacer.");
      }
      const expr = parsearExpresion(match[1]!, numero);
      const casos: Array<{ valores: Expr[]; cuerpo: Nodo[] }> = [];
      let otroModo: Nodo[] = [];
      let j = i + 1;
      let cerrado = false;

      while (j < lineas.length) {
        const actual = lineas[j]!;
        const actualLow = actual.texto.toLowerCase();

        if (actualLow === "finsegun") {
          cerrado = true;
          break;
        }

        const caso = /^caso\s+(.+?)\s*:$/i.exec(actual.texto);
        if (caso) {
          const bloque = parsearBloque(lineas, j + 1, cierreDeCaso);
          if (bloque.ajeno === "finalgoritmo") {
            throw new ErrorPrograma(numero, "Falta cerrar el Segun con FinSegun.");
          }
          casos.push({
            valores: dividirArgumentos(caso[1]!).map((parte) =>
              parsearExpresion(parte, actual.numero),
            ),
            cuerpo: bloque.nodos,
          });
          j = bloque.i;
          continue;
        }

        if (/^de otro modo\s*:$/i.test(actual.texto)) {
          const bloque = parsearBloque(lineas, j + 1, exacto("finsegun"));
          if (bloque.ajeno === "finalgoritmo") {
            throw new ErrorPrograma(numero, "Falta cerrar el Segun con FinSegun.");
          }
          otroModo = bloque.nodos;
          j = bloque.i;
          continue;
        }

        throw new ErrorPrograma(
          actual.numero,
          "Dentro de Segun solo van Caso <valor>:, De Otro Modo: o FinSegun.",
        );
      }

      if (!cerrado) {
        throw new ErrorPrograma(numero, "Falta cerrar el Segun con FinSegun.");
      }

      nodos.push({ tipo: "segun", expr, casos, otroModo, linea: numero });
      i = j + 1;
      continue;
    }

    if (/^retornar\b/i.test(texto)) {
      const resto = texto.replace(/^retornar\b/i, "").trim();
      nodos.push({
        tipo: "retornar",
        valor: resto === "" ? null : parsearExpresion(resto, numero),
        linea: numero,
      });
      i += 1;
      continue;
    }

    if (
      /^(borrar|limpiar)(\s+pantalla)?$/i.test(texto) ||
      /^esperar(?!\s*<-)(\s+.*)?$/i.test(texto)
    ) {
      // No hay pantalla ni reloj reales en el runner: la instrucción no hace nada.
      // El lookahead, antes del espacio, deja pasar `Esperar <- valor` como asignación
      // incluso con varios espacios o tabuladores.
      i += 1;
      continue;
    }

    if (/^sino\b/i.test(texto)) {
      throw new ErrorPrograma(
        numero,
        "SiNo va en su propia línea; escribe el cuerpo en la siguiente línea.",
      );
    }

    const asignacion = partirAsignacion(texto);
    if (asignacion !== null) {
      if (asignacion.derecha === "") {
        throw new ErrorPrograma(numero, "Asignación sin valor a la derecha de <-.");
      }
      nodos.push({
        tipo: "asignar",
        destino: parsearDestino(asignacion.izquierda, numero),
        valor: parsearExpresion(asignacion.derecha, numero),
        linea: numero,
      });
      i += 1;
      continue;
    }

    if (new RegExp(`^${IDENT}\\s*\\(`, "i").test(texto)) {
      const expr = parsearExpresion(texto, numero);
      if (expr.tipo !== "llamada") {
        throw new ErrorPrograma(numero, "Llamada a subproceso inválida.");
      }
      nodos.push({ tipo: "llamar", nombre: expr.nombre, args: expr.args, linea: numero });
      i += 1;
      continue;
    }

    // PSeInt permite invocar un subproceso sin paréntesis cuando no recibe
    // parámetros; la validación comprueba que exista y que su aridad sea cero.
    if (IDENT_RE.test(texto)) {
      nodos.push({ tipo: "llamar", nombre: texto, args: [], linea: numero });
      i += 1;
      continue;
    }

    throw new ErrorPrograma(
      numero,
      `Instrucción no soportada: ${texto}. Usa Definir, Dimension, Escribir, Leer, Si, Mientras, Para, Repetir, Segun, asignación o un subproceso.`,
    );
  }

  return { nodos, i, terminador: null, ajeno: null };
}

export function parsearPrograma(codigo: string): Programa {
  const lineas = prepararLineas(codigo);
  const { subprocesos, restantes } = extraerSubprocesos(lineas);
  const utiles = restantes.filter((linea) => linea.texto !== "");

  if (utiles.length === 0) {
    if (subprocesos.size > 0) {
      throw new ErrorPrograma(
        1,
        "Falta el Algoritmo principal: los subprocesos necesitan un Algoritmo que los invoque.",
      );
    }
    throw new ErrorPrograma(1, "El programa está vacío.");
  }

  const inicio = utiles.findIndex((linea) => /^algoritmo\b/i.test(linea.texto));
  if (inicio === -1) {
    if (subprocesos.size > 0) {
      throw new ErrorPrograma(
        utiles[0]!.numero,
        "Falta el Algoritmo principal: los subprocesos necesitan un Algoritmo que los invoque.",
      );
    }
    throw new ErrorPrograma(
      utiles[0]!.numero,
      "El programa debe iniciar con Algoritmo <nombre>.",
    );
  }

  if (inicio > 0) {
    throw new ErrorPrograma(
      utiles[0]!.numero,
      "Antes de Algoritmo solo pueden ir definiciones de SubProceso o Función.",
    );
  }

  const cabecera = /^algoritmo\b\s*(.*)$/i.exec(utiles[inicio]!.texto);
  const nombre = cabecera?.[1]?.trim() || "Algoritmo";
  const cuerpoLineas = utiles.slice(inicio + 1);
  const fin = cuerpoLineas.findIndex(
    (linea) => linea.texto.toLowerCase() === "finalgoritmo",
  );
  if (fin === -1) {
    throw new ErrorPrograma(
      utiles[inicio]!.numero,
      "Falta cerrar el programa con FinAlgoritmo.",
    );
  }

  const sobrantes = cuerpoLineas.slice(fin + 1);
  if (sobrantes.length > 0) {
    throw new ErrorPrograma(
      sobrantes[0]!.numero,
      `"${sobrantes[0]!.texto}" está después de FinAlgoritmo.`,
    );
  }

  const bloque = parsearBloque(cuerpoLineas.slice(0, fin), 0, () => null);
  if (bloque.ajeno !== null || bloque.i !== fin) {
    throw new ErrorPrograma(
      cuerpoLineas[bloque.i]?.numero ?? utiles[inicio]!.numero,
      `"${cuerpoLineas[bloque.i]?.texto ?? ""}" cierra un bloque que no está abierto.`,
    );
  }

  return { nombre, cuerpo: bloque.nodos, subprocesos };
}
