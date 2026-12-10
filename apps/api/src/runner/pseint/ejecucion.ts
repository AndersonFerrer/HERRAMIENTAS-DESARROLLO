/**
 * Ejecución del pseudocódigo. Modo estricto: los tipos declarados se aplican al
 * asignar y al Leer; las variables viven en el marco de su proceso y los
 * arreglos son 1-based, como en PSeInt.
 */

import type {
  Arreglo,
  Destino,
  Expr,
  Nodo,
  NombreTipo,
  Parametro,
  Programa,
  Subproceso,
  TipoSlot,
  Valor,
  ValorRuntime,
} from "./ast.js";
import { clave } from "./ast.js";
import { ErrorPrograma } from "./errores.js";
import { ARIDAD_FUNCIONES } from "./funciones.js";
import {
  LIMITE_ARREGLO,
  LIMITE_CARACTERES_SALIDA,
  LIMITE_PASOS,
  LIMITE_PROFUNDIDAD,
  LIMITE_SALIDAS,
} from "./limites.js";
import { parsearPrograma } from "./programa.js";
import { validarPrograma } from "./validacion.js";

export interface ResultadoEjecucion {
  salidas: string[];
  errores: string[];
  exitCode: number;
}

interface Slot {
  tipo: TipoSlot;
  arreglo: boolean;
  dimensiones?: number[];
  valor?: ValorRuntime;
}

interface Marco {
  variables: Map<string, Slot>;
  resultado: string | null;
}

interface Estado {
  entradas: string[];
  indiceEntrada: number;
  salidas: string[];
  cursorAbierto: boolean;
  caracteresSalida: number;
  pasos: number;
  profundidad: number;
  programa: Programa;
}

/** Salida temprana de un subproceso o función. */
class Retorno {
  constructor(readonly valor: ValorRuntime | undefined) {}
}

const TIPO_ESPERADO: Record<NombreTipo, string> = {
  entero: "un número entero",
  real: "un número",
  cadena: "texto",
  logico: "Verdadero o Falso",
  caracter: "un carácter",
};

function esArreglo(valor: ValorRuntime): valor is Arreglo {
  return typeof valor === "object";
}

function numero(valor: ValorRuntime, linea: number, contexto: string): number {
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) {
      throw new ErrorPrograma(linea, `Resultado numérico no válido en ${contexto}.`);
    }
    return valor;
  }
  if (esArreglo(valor)) {
    throw new ErrorPrograma(
      linea,
      `Se esperaba un número en ${contexto} y se recibió un arreglo completo.`,
    );
  }
  throw new ErrorPrograma(
    linea,
    `Se esperaba un número en ${contexto} y se recibió ${formatear(valor)}.`,
  );
}

function logico(valor: ValorRuntime, linea: number, contexto: string): boolean {
  if (typeof valor === "boolean") return valor;
  throw new ErrorPrograma(
    linea,
    `Se esperaba una condición Verdadero o Falso en ${contexto}.`,
  );
}

function formatear(valor: Valor): string {
  if (typeof valor === "boolean") return valor ? "Verdadero" : "Falso";
  if (typeof valor === "number") {
    if (Number.isInteger(valor)) return String(valor);
    return String(Math.round(valor * 1e10) / 1e10);
  }
  return valor;
}

function valorInicial(tipo: TipoSlot): Valor {
  if (tipo === "logico") return false;
  if (tipo === "cadena" || tipo === "caracter") return "";
  return 0;
}

function valorResumen(valor: ValorRuntime): string {
  return esArreglo(valor) ? `arreglo de ${valor.datos.length} elementos` : formatear(valor);
}

function crearSlots(nodos: Nodo[], variables: Map<string, Slot>): void {
  for (const nodo of nodos) {
    if (nodo.tipo === "declarar") {
      variables.set(clave(nodo.nombre), { tipo: nodo.tipoDato, arreglo: false });
    }
    if (nodo.tipo === "si") {
      crearSlots(nodo.entonces, variables);
      crearSlots(nodo.sino, variables);
    }
    if (nodo.tipo === "mientras" || nodo.tipo === "para" || nodo.tipo === "repetir") {
      crearSlots(nodo.cuerpo, variables);
    }
    if (nodo.tipo === "segun") {
      for (const caso of nodo.casos) crearSlots(caso.cuerpo, variables);
      crearSlots(nodo.otroModo, variables);
    }
  }
}

function crearMarco(
  nodos: Nodo[],
  parametros: Parametro[],
  resultado: string | null,
): Marco {
  const variables = new Map<string, Slot>();
  for (const parametro of parametros) {
    variables.set(clave(parametro.nombre), { tipo: "parametro", arreglo: false });
  }
  if (resultado !== null) {
    variables.set(clave(resultado), { tipo: "parametro", arreglo: false });
  }
  crearSlots(nodos, variables);
  return { variables, resultado: resultado === null ? null : clave(resultado) };
}

function buscarSlot(marco: Marco, nombre: string, linea: number): Slot {
  const slot = marco.variables.get(clave(nombre));
  if (!slot) {
    throw new ErrorPrograma(
      linea,
      `La variable "${nombre}" no está declarada. Agrégala con "Definir ${nombre} Como Real" antes de usarla.`,
    );
  }
  return slot;
}

function valorDeSlot(slot: Slot, nombre: string, linea: number): Valor {
  if (slot.arreglo) {
    throw new ErrorPrograma(
      linea,
      `El arreglo "${nombre}" no se usa completo; indica un índice, por ejemplo ${nombre}[1].`,
    );
  }
  if (slot.valor === undefined || esArreglo(slot.valor)) {
    throw new ErrorPrograma(
      linea,
      `La variable "${nombre}" no tiene valor. Asígnala antes de usarla.`,
    );
  }
  return slot.valor;
}

function datosDeArreglo(slot: Slot, nombre: string, linea: number): Arreglo {
  if (!slot.arreglo) {
    throw new ErrorPrograma(linea, `"${nombre}" no es un arreglo.`);
  }
  const valor = slot.valor;
  if (valor === undefined || !esArreglo(valor)) {
    throw new ErrorPrograma(
      linea,
      `El arreglo "${nombre}" no tiene dimensiones. Usa Dimension ${nombre}[...] antes de usarlo.`,
    );
  }
  return valor;
}

function posicion(
  arreglo: Arreglo,
  indices: number[],
  nombre: string,
  linea: number,
): number {
  if (indices.length !== arreglo.dimensiones.length) {
    throw new ErrorPrograma(
      linea,
      `El arreglo "${nombre}" tiene ${arreglo.dimensiones.length} dimensión(es) y se indexó con ${indices.length}.`,
    );
  }
  let posicionFinal = 0;
  for (let i = 0; i < indices.length; i += 1) {
    const indice = indices[i]!;
    const tamano = arreglo.dimensiones[i]!;
    if (!Number.isInteger(indice) || indice < 1 || indice > tamano) {
      throw new ErrorPrograma(
        linea,
        `Índice ${indice} fuera de rango en "${nombre}" (1..${tamano}).`,
      );
    }
    posicionFinal = posicionFinal * tamano + (indice - 1);
  }
  return posicionFinal;
}

function coercionar(
  valor: ValorRuntime,
  tipo: TipoSlot,
  nombre: string,
  linea: number,
): Valor {
  if (esArreglo(valor)) {
    throw new ErrorPrograma(
      linea,
      `No se puede asignar un arreglo completo a "${nombre}"; asigna un elemento.`,
    );
  }
  if (tipo === "parametro") return valor;
  const esperado = TIPO_ESPERADO[tipo];
  if (tipo === "entero" || tipo === "real") {
    if (typeof valor !== "number") {
      throw new ErrorPrograma(
        linea,
        `"${nombre}" espera ${esperado} y se recibió ${formatear(valor)}.`,
      );
    }
    return tipo === "entero" ? Math.trunc(valor) : valor;
  }
  if (tipo === "logico") {
    if (typeof valor !== "boolean") {
      throw new ErrorPrograma(
        linea,
        `"${nombre}" espera ${esperado} y se recibió ${formatear(valor)}.`,
      );
    }
    return valor;
  }
  if (typeof valor !== "string") {
    throw new ErrorPrograma(
      linea,
      `"${nombre}" espera ${esperado} y se recibió ${formatear(valor)}.`,
    );
  }
  if (tipo === "caracter" && Array.from(valor).length !== 1) {
    throw new ErrorPrograma(
      linea,
      `"${nombre}" es un Caracter y necesita exactamente un carácter; se recibió "${valor}".`,
    );
  }
  return valor;
}

function asignarSlot(
  slot: Slot,
  valor: ValorRuntime,
  nombre: string,
  linea: number,
): void {
  if (slot.arreglo) {
    throw new ErrorPrograma(
      linea,
      `No se puede asignar un valor suelto al arreglo "${nombre}"; asigna un elemento con ${nombre}[...].`,
    );
  }
  slot.valor = coercionar(valor, slot.tipo, nombre, linea);
}

function leerIndices(
  indices: Expr[],
  estado: Estado,
  marco: Marco,
  linea: number,
): number[] {
  return indices.map((indice) =>
    numero(evaluar(indice, estado, marco, linea), linea, "un índice"),
  );
}

function leerElemento(
  slot: Slot,
  indices: Expr[],
  nombre: string,
  estado: Estado,
  marco: Marco,
  linea: number,
): Valor {
  const arreglo = datosDeArreglo(slot, nombre, linea);
  const pos = posicion(arreglo, leerIndices(indices, estado, marco, linea), nombre, linea);
  return arreglo.datos[pos]!;
}

function escribirElemento(
  slot: Slot,
  indices: Expr[],
  valor: ValorRuntime,
  nombre: string,
  estado: Estado,
  marco: Marco,
  linea: number,
): void {
  const arreglo = datosDeArreglo(slot, nombre, linea);
  const pos = posicion(arreglo, leerIndices(indices, estado, marco, linea), nombre, linea);
  arreglo.datos[pos] = coercionar(valor, slot.tipo, nombre, linea);
}

function inferirEntrada(crudo: string): Valor {
  const limpio = crudo.trim();
  if (/^-?[0-9]+(\.[0-9]+)?$/.test(limpio)) return Number(limpio);
  if (/^(verdadero|falso)$/i.test(limpio)) {
    return limpio.toLowerCase() === "verdadero";
  }
  return limpio;
}

function interpretarEntrada(
  crudo: string,
  tipo: TipoSlot,
  nombre: string,
  linea: number,
): Valor {
  const limpio = crudo.trim();
  if (tipo === "parametro") return inferirEntrada(crudo);
  if (tipo === "entero" || tipo === "real") {
    if (!/^-?[0-9]+(\.[0-9]+)?$/.test(limpio)) {
      throw new ErrorPrograma(
        linea,
        `Leer ${nombre}: se esperaba ${TIPO_ESPERADO[tipo]} y llegó "${crudo}".`,
      );
    }
    const valor = Number(limpio);
    return tipo === "entero" ? Math.trunc(valor) : valor;
  }
  if (tipo === "logico") {
    if (!/^(verdadero|falso)$/i.test(limpio)) {
      throw new ErrorPrograma(
        linea,
        `Leer ${nombre}: se esperaba Verdadero o Falso y llegó "${crudo}".`,
      );
    }
    return limpio.toLowerCase() === "verdadero";
  }
  if (tipo === "caracter" && Array.from(limpio).length !== 1) {
    throw new ErrorPrograma(
      linea,
      `Leer ${nombre}: se esperaba un carácter y llegó "${crudo}".`,
    );
  }
  return limpio;
}

function paso(estado: Estado, linea: number): void {
  estado.pasos += 1;
  if (estado.pasos > LIMITE_PASOS) {
    throw new ErrorPrograma(
      linea,
      `El programa superó ${LIMITE_PASOS} pasos. Revisa si un bucle termina de verdad.`,
    );
  }
}

function escribirSalida(
  estado: Estado,
  texto: string,
  sinSaltar: boolean,
  linea: number,
): void {
  if (estado.caracteresSalida + texto.length > LIMITE_CARACTERES_SALIDA) {
    throw new ErrorPrograma(
      linea,
      `La salida superó ${LIMITE_CARACTERES_SALIDA} caracteres.`,
    );
  }
  if (sinSaltar) {
    if (!estado.cursorAbierto) {
      if (estado.salidas.length >= LIMITE_SALIDAS) {
        throw new ErrorPrograma(linea, `La salida superó ${LIMITE_SALIDAS} líneas.`);
      }
      estado.salidas.push("");
      estado.cursorAbierto = true;
    }
    const ultimo = estado.salidas.length - 1;
    estado.salidas[ultimo] = (estado.salidas[ultimo] ?? "") + texto;
  } else {
    if (estado.cursorAbierto) {
      const ultimo = estado.salidas.length - 1;
      estado.salidas[ultimo] = (estado.salidas[ultimo] ?? "") + texto;
      estado.cursorAbierto = false;
    } else {
      if (estado.salidas.length >= LIMITE_SALIDAS) {
        throw new ErrorPrograma(linea, `La salida superó ${LIMITE_SALIDAS} líneas.`);
      }
      estado.salidas.push(texto);
    }
  }
  estado.caracteresSalida += texto.length;
}

function comparar(
  op: "=" | "<>",
  izq: ValorRuntime,
  der: ValorRuntime,
  linea: number,
): boolean {
  if (esArreglo(izq) || esArreglo(der) || typeof izq !== typeof der) {
    throw new ErrorPrograma(
      linea,
      `No se pueden comparar ${valorResumen(izq)} con ${valorResumen(der)} usando ${op}.`,
    );
  }
  return op === "=" ? izq === der : izq !== der;
}

function evaluar(expr: Expr, estado: Estado, marco: Marco, linea: number): Valor {
  switch (expr.tipo) {
    case "literal":
      return expr.valor;

    case "variable":
      return valorDeSlot(buscarSlot(marco, expr.nombre, linea), expr.nombre, linea);

    case "indice": {
      const slot = buscarSlot(marco, expr.nombre, linea);
      return leerElemento(slot, expr.indices, expr.nombre, estado, marco, linea);
    }

    case "unario": {
      const valor = evaluar(expr.expr, estado, marco, linea);
      if (expr.op === "NO") return !logico(valor, linea, "NO");
      return -numero(valor, linea, "el signo negativo");
    }

    case "llamada":
      return llamar(expr.nombre, expr.args, estado, marco, linea);

    case "binario": {
      if (expr.op === "Y") {
        const izq = logico(evaluar(expr.izq, estado, marco, linea), linea, "Y");
        const der = logico(evaluar(expr.der, estado, marco, linea), linea, "Y");
        return izq && der;
      }
      if (expr.op === "O") {
        const izq = logico(evaluar(expr.izq, estado, marco, linea), linea, "O");
        const der = logico(evaluar(expr.der, estado, marco, linea), linea, "O");
        return izq || der;
      }

      const izq = evaluar(expr.izq, estado, marco, linea);
      const der = evaluar(expr.der, estado, marco, linea);

      if (expr.op === "=" || expr.op === "<>") {
        return comparar(expr.op, izq, der, linea);
      }

      if (expr.op === "+" && (typeof izq === "string" || typeof der === "string")) {
        return `${valorResumen(izq)}${valorResumen(der)}`;
      }

      const a = numero(izq, linea, `el operador ${expr.op}`);
      const b = numero(der, linea, `el operador ${expr.op}`);

      switch (expr.op) {
        case "+":
          return a + b;
        case "-":
          return a - b;
        case "*":
          return a * b;
        case "/":
          if (b === 0) throw new ErrorPrograma(linea, "División por cero.");
          return a / b;
        case "%":
          if (b === 0) throw new ErrorPrograma(linea, "Módulo por cero.");
          return a % b;
        case "^":
          return a ** b;
        case "<":
          return a < b;
        case ">":
          return a > b;
        case "<=":
          return a <= b;
        case ">=":
          return a >= b;
        default:
          throw new ErrorPrograma(linea, `Operador no soportado: ${expr.op}.`);
      }
    }
  }
}

function argumento(
  args: Expr[],
  indice: number,
  estado: Estado,
  marco: Marco,
  linea: number,
): Valor {
  const arg = args[indice];
  if (!arg) throw new ErrorPrograma(linea, "Faltan argumentos.");
  return evaluar(arg, estado, marco, linea);
}

function texto(valor: ValorRuntime): string {
  return esArreglo(valor) ? valorResumen(valor) : formatear(valor);
}

function llamar(
  nombre: string,
  args: Expr[],
  estado: Estado,
  marco: Marco,
  linea: number,
): Valor {
  const low = nombre.toLowerCase();
  const aridad = ARIDAD_FUNCIONES[low];
  if (aridad === undefined) {
    const sub = estado.programa.subprocesos.get(low);
    if (!sub) {
      throw new ErrorPrograma(linea, `No existe la función o subproceso "${nombre}".`);
    }
    if (sub.resultado === null) {
      throw new ErrorPrograma(
        linea,
        `"${sub.nombre}" no devuelve un valor; úsala como instrucción.`,
      );
    }
    const resultado = invocar(sub, args, estado, marco, linea);
    if (resultado === undefined || esArreglo(resultado)) {
      throw new ErrorPrograma(
        linea,
        `La función "${sub.nombre}" terminó sin devolver un valor simple.`,
      );
    }
    return resultado;
  }
  if (args.length !== aridad) {
    throw new ErrorPrograma(
      linea,
      `"${nombre}" espera ${aridad} argumento${aridad === 1 ? "" : "s"} y recibió ${args.length}.`,
    );
  }

  switch (low) {
    case "abs":
      return Math.abs(numero(argumento(args, 0, estado, marco, linea), linea, "Abs"));
    case "rc": {
      const valor = numero(argumento(args, 0, estado, marco, linea), linea, "RC");
      if (valor < 0) {
        throw new ErrorPrograma(linea, "RC necesita un número no negativo.");
      }
      return Math.sqrt(valor);
    }
    case "trunc":
      return Math.trunc(numero(argumento(args, 0, estado, marco, linea), linea, "Trunc"));
    case "redon":
      return Math.round(numero(argumento(args, 0, estado, marco, linea), linea, "Redon"));
    case "longitud": {
      const arg = args[0]!;
      if (arg.tipo === "variable") {
        const slot = buscarSlot(marco, arg.nombre, linea);
        if (slot.arreglo) {
          return datosDeArreglo(slot, arg.nombre, linea).datos.length;
        }
        return Array.from(valorDeSlot(slot, arg.nombre, linea).toString()).length;
      }
      return Array.from(texto(evaluar(arg, estado, marco, linea))).length;
    }
    case "mayusculas":
      return texto(argumento(args, 0, estado, marco, linea)).toUpperCase();
    case "minusculas":
      return texto(argumento(args, 0, estado, marco, linea)).toLowerCase();
    case "subcadena": {
      const cadena = Array.from(texto(argumento(args, 0, estado, marco, linea)));
      const inicio = numero(argumento(args, 1, estado, marco, linea), linea, "SubCadena");
      const fin = numero(argumento(args, 2, estado, marco, linea), linea, "SubCadena");
      if (!Number.isInteger(inicio) || !Number.isInteger(fin)) {
        throw new ErrorPrograma(linea, "SubCadena necesita índices enteros.");
      }
      if (inicio < 1 || fin < inicio || fin > cadena.length) {
        throw new ErrorPrograma(
          linea,
          `SubCadena fuera de rango: la cadena tiene ${cadena.length} caracteres y se pidió ${inicio}..${fin}.`,
        );
      }
      return cadena.slice(inicio - 1, fin).join("");
    }
    case "convertiranumero": {
      const valor = argumento(args, 0, estado, marco, linea);
      if (typeof valor === "number") return valor;
      if (typeof valor === "boolean") {
        throw new ErrorPrograma(linea, "ConvertirANumero no acepta Verdadero o Falso.");
      }
      const limpio = valor.trim();
      if (!/^-?[0-9]+(\.[0-9]+)?$/.test(limpio)) {
        throw new ErrorPrograma(
          linea,
          `ConvertirANumero no pudo convertir "${valor}".`,
        );
      }
      return Number(limpio);
    }
    case "convertiratexto":
      return texto(argumento(args, 0, estado, marco, linea));
    case "aleatorio": {
      const minimo = numero(argumento(args, 0, estado, marco, linea), linea, "Aleatorio");
      const maximo = numero(argumento(args, 1, estado, marco, linea), linea, "Aleatorio");
      if (!Number.isInteger(minimo) || !Number.isInteger(maximo) || minimo > maximo) {
        throw new ErrorPrograma(
          linea,
          `Aleatorio(${minimo}, ${maximo}) necesita enteros con mínimo <= máximo.`,
        );
      }
      return minimo + Math.floor(Math.random() * (maximo - minimo + 1));
    }
    case "azar": {
      const limite = numero(argumento(args, 0, estado, marco, linea), linea, "Azar");
      if (!Number.isInteger(limite) || limite < 1) {
        throw new ErrorPrograma(linea, "Azar necesita un entero mayor o igual a 1.");
      }
      return Math.floor(Math.random() * limite);
    }
    case "sen":
      return Math.sin(numero(argumento(args, 0, estado, marco, linea), linea, "Sen"));
    case "cos":
      return Math.cos(numero(argumento(args, 0, estado, marco, linea), linea, "Cos"));
    case "tan":
      return Math.tan(numero(argumento(args, 0, estado, marco, linea), linea, "Tan"));
    case "exp":
      return Math.exp(numero(argumento(args, 0, estado, marco, linea), linea, "Exp"));
    case "log": {
      const valor = numero(argumento(args, 0, estado, marco, linea), linea, "Log");
      if (valor <= 0) {
        throw new ErrorPrograma(linea, "Log necesita un número mayor que cero.");
      }
      return Math.log(valor);
    }
    default:
      throw new ErrorPrograma(linea, `Función no soportada: ${nombre}.`);
  }
}

function copiarArreglo(arreglo: Arreglo): Arreglo {
  return {
    tipo: "arreglo",
    dimensiones: [...arreglo.dimensiones],
    datos: [...arreglo.datos],
  };
}

function invocar(
  sub: Subproceso,
  args: Expr[],
  estado: Estado,
  marco: Marco,
  linea: number,
): ValorRuntime | undefined {
  estado.profundidad += 1;
  if (estado.profundidad > LIMITE_PROFUNDIDAD) {
    estado.profundidad -= 1;
    throw new ErrorPrograma(
      linea,
      `La recursividad superó ${LIMITE_PROFUNDIDAD} llamadas. Revisa el caso base.`,
    );
  }

  try {
    const marcoHijo: Marco = { variables: new Map(), resultado: null };
    crearSlots(sub.cuerpo, marcoHijo.variables);
    if (sub.resultado !== null) {
      marcoHijo.variables.set(clave(sub.resultado), { tipo: "parametro", arreglo: false });
      marcoHijo.resultado = clave(sub.resultado);
    }

    sub.parametros.forEach((parametro, indice) => {
      const arg = args[indice]!;
      const nombreParametro = clave(parametro.nombre);
      if (parametro.porReferencia) {
        if (arg.tipo !== "variable") {
          throw new ErrorPrograma(
            linea,
            `El parámetro "${parametro.nombre}" es Por Referencia y necesita una variable, no una expresión.`,
          );
        }
        marcoHijo.variables.set(nombreParametro, buscarSlot(marco, arg.nombre, linea));
        return;
      }

      if (arg.tipo === "variable") {
        const slot = buscarSlot(marco, arg.nombre, linea);
        if (slot.arreglo) {
          const arreglo = datosDeArreglo(slot, arg.nombre, linea);
          marcoHijo.variables.set(nombreParametro, {
            tipo: slot.tipo,
            arreglo: true,
            dimensiones: [...arreglo.dimensiones],
            valor: copiarArreglo(arreglo),
          });
          return;
        }
        marcoHijo.variables.set(nombreParametro, {
          tipo: "parametro",
          arreglo: false,
          valor: valorDeSlot(slot, arg.nombre, linea),
        });
        return;
      }

      marcoHijo.variables.set(nombreParametro, {
        tipo: "parametro",
        arreglo: false,
        valor: evaluar(arg, estado, marco, linea),
      });
    });

    try {
      ejecutarNodos(sub.cuerpo, estado, marcoHijo);
    } catch (error) {
      if (error instanceof Retorno) {
        if (sub.resultado === null) return undefined;
        if (error.valor === undefined || esArreglo(error.valor)) {
          throw new ErrorPrograma(
            linea,
            `La función "${sub.nombre}" debe devolver un valor simple con Retornar.`,
          );
        }
        return error.valor;
      }
      throw error;
    }

    if (sub.resultado === null) return undefined;
    const slotResultado = marcoHijo.variables.get(marcoHijo.resultado!)!;
    if (slotResultado.valor === undefined) {
      throw new ErrorPrograma(
        sub.linea,
        `La función "${sub.nombre}" terminó sin devolver un valor: asigna "${sub.resultado}" o usa Retornar.`,
      );
    }
    if (esArreglo(slotResultado.valor)) {
      throw new ErrorPrograma(
        sub.linea,
        `La función "${sub.nombre}" no puede devolver un arreglo completo.`,
      );
    }
    return slotResultado.valor;
  } finally {
    estado.profundidad -= 1;
  }
}

function ejecutarNodos(nodos: Nodo[], estado: Estado, marco: Marco): void {
  for (const nodo of nodos) {
    paso(estado, nodo.linea);
    ejecutarNodo(nodo, estado, marco);
  }
}

function ejecutarNodo(nodo: Nodo, estado: Estado, marco: Marco): void {
  switch (nodo.tipo) {
    case "escribir": {
      const total = nodo.args
        .map((arg) => formatear(evaluar(arg, estado, marco, nodo.linea)))
        .join("");
      escribirSalida(estado, total, nodo.sinSaltar, nodo.linea);
      return;
    }

    case "declarar":
      // Los slots se crean al entrar al proceso; declarar no asigna.
      return;

    case "dimensionar": {
      const slot = buscarSlot(marco, nodo.nombre, nodo.linea);
      const dimensiones = nodo.dimensiones.map((expr) =>
        numero(evaluar(expr, estado, marco, nodo.linea), nodo.linea, "Dimension"),
      );
      if (dimensiones.some((dim) => !Number.isInteger(dim) || dim < 1)) {
        throw new ErrorPrograma(
          nodo.linea,
          `Las dimensiones de "${nodo.nombre}" deben ser enteros positivos.`,
        );
      }
      const total = dimensiones.reduce((a, b) => a * b, 1);
      if (total > LIMITE_ARREGLO) {
        throw new ErrorPrograma(
          nodo.linea,
          `El arreglo "${nodo.nombre}" supera ${LIMITE_ARREGLO} elementos.`,
        );
      }
      slot.arreglo = true;
      slot.dimensiones = dimensiones;
      slot.valor = {
        tipo: "arreglo",
        dimensiones,
        datos: Array.from({ length: total }, () => valorInicial(slot.tipo)),
      };
      return;
    }

    case "leer": {
      for (const destino of nodo.destinos) {
        const crudo = estado.entradas[estado.indiceEntrada];
        if (crudo === undefined) {
          throw new ErrorPrograma(
            nodo.linea,
            `Falta una entrada para Leer ${destino.nombre}. Agrega valores en Entradas.`,
          );
        }
        estado.indiceEntrada += 1;
        const slot = buscarSlot(marco, destino.nombre, nodo.linea);
        const valor = interpretarEntrada(crudo, slot.tipo, destino.nombre, nodo.linea);
        if (destino.indices.length > 0) {
          escribirElemento(slot, destino.indices, valor, destino.nombre, estado, marco, nodo.linea);
        } else {
          asignarSlot(slot, valor, destino.nombre, nodo.linea);
        }
      }
      return;
    }

    case "asignar": {
      const slot = buscarSlot(marco, nodo.destino.nombre, nodo.linea);
      const valor = evaluar(nodo.valor, estado, marco, nodo.linea);
      if (nodo.destino.indices.length > 0) {
        escribirElemento(
          slot,
          nodo.destino.indices,
          valor,
          nodo.destino.nombre,
          estado,
          marco,
          nodo.linea,
        );
      } else {
        asignarSlot(slot, valor, nodo.destino.nombre, nodo.linea);
      }
      return;
    }

    case "llamar": {
      const sub = estado.programa.subprocesos.get(nodo.nombre.toLowerCase());
      if (!sub) {
        throw new ErrorPrograma(nodo.linea, `No existe el subproceso "${nodo.nombre}".`);
      }
      invocar(sub, nodo.args, estado, marco, nodo.linea);
      return;
    }

    case "retornar":
      throw new Retorno(
        nodo.valor === null ? undefined : evaluar(nodo.valor, estado, marco, nodo.linea),
      );

    case "si": {
      const cond = logico(evaluar(nodo.cond, estado, marco, nodo.linea), nodo.linea, "Si");
      ejecutarNodos(cond ? nodo.entonces : nodo.sino, estado, marco);
      return;
    }

    case "mientras": {
      while (logico(evaluar(nodo.cond, estado, marco, nodo.linea), nodo.linea, "Mientras")) {
        paso(estado, nodo.linea);
        ejecutarNodos(nodo.cuerpo, estado, marco);
      }
      return;
    }

    case "para": {
      const desde = numero(evaluar(nodo.desde, estado, marco, nodo.linea), nodo.linea, "Para");
      const hasta = numero(evaluar(nodo.hasta, estado, marco, nodo.linea), nodo.linea, "Para");
      const incremento = numero(
        evaluar(nodo.paso, estado, marco, nodo.linea),
        nodo.linea,
        "Para Con Paso",
      );
      if (incremento === 0) {
        throw new ErrorPrograma(nodo.linea, "El paso de un Para no puede ser cero.");
      }
      const slot = buscarSlot(marco, nodo.variable, nodo.linea);
      for (let i = desde; incremento > 0 ? i <= hasta : i >= hasta; i += incremento) {
        paso(estado, nodo.linea);
        asignarSlot(slot, i, nodo.variable, nodo.linea);
        ejecutarNodos(nodo.cuerpo, estado, marco);
      }
      return;
    }

    case "repetir": {
      for (;;) {
        paso(estado, nodo.linea);
        ejecutarNodos(nodo.cuerpo, estado, marco);
        if (logico(evaluar(nodo.cond, estado, marco, nodo.linea), nodo.linea, "Hasta Que")) {
          return;
        }
      }
    }

    case "segun": {
      const objetivo = evaluar(nodo.expr, estado, marco, nodo.linea);
      for (const caso of nodo.casos) {
        const coincide = caso.valores.some((valor) => {
          const candidato = evaluar(valor, estado, marco, nodo.linea);
          return candidato === objetivo;
        });
        if (coincide) {
          ejecutarNodos(caso.cuerpo, estado, marco);
          return;
        }
      }
      ejecutarNodos(nodo.otroModo, estado, marco);
      return;
    }
  }
}

export function ejecutarPrograma(
  codigo: string,
  entradas: string[],
): ResultadoEjecucion {
  const estado: Estado = {
    entradas: [...entradas],
    indiceEntrada: 0,
    salidas: [],
    cursorAbierto: false,
    caracteresSalida: 0,
    pasos: 0,
    profundidad: 0,
    programa: { nombre: "", cuerpo: [], subprocesos: new Map() },
  };

  try {
    const programa = parsearPrograma(codigo);
    validarPrograma(programa);
    estado.programa = programa;
    const marco = crearMarco(programa.cuerpo, [], null);
    ejecutarNodos(programa.cuerpo, estado, marco);
    return { salidas: estado.salidas, errores: [], exitCode: 0 };
  } catch (error) {
    if (error instanceof ErrorPrograma) {
      return {
        salidas: estado.salidas,
        errores: [`Línea ${error.linea}: ${error.message}`],
        exitCode: 1,
      };
    }
    if (error instanceof Retorno) {
      return {
        salidas: estado.salidas,
        errores: ["Línea 1: Retornar solo va dentro de un SubProceso o Función."],
        exitCode: 1,
      };
    }
    return {
      salidas: estado.salidas,
      errores: [
        error instanceof Error
          ? `Error interno del intérprete: ${error.message}`
          : "Error interno del intérprete.",
      ],
      exitCode: 1,
    };
  }
}
