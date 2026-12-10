/**
 * Validación estática del programa: toda variable debe estar declarada en su
 * proceso antes de usarse, y cada llamada debe existir con la aridad correcta.
 * Se ejecuta después de parsear y antes de ejecutar, para que el alumno vea
 * todos los errores de declaración sin depender de qué rama se ejecutó.
 */

import type { Destino, Expr, Nodo, Programa, Subproceso, TipoSlot } from "./ast.js";
import { clave } from "./ast.js";
import { ErrorPrograma } from "./errores.js";
import { ARIDAD_FUNCIONES, esFuncionIntegrada } from "./funciones.js";

interface Ambito {
  variables: Map<string, TipoSlot>;
  sub: Subproceso | null;
}

const INTEGRADAS = Object.keys(ARIDAD_FUNCIONES).join(", ");

function hijos(nodo: Nodo): Nodo[][] {
  switch (nodo.tipo) {
    case "si":
      return [nodo.entonces, nodo.sino];
    case "mientras":
    case "para":
    case "repetir":
      return [nodo.cuerpo];
    case "segun":
      return [...nodo.casos.map((caso) => caso.cuerpo), nodo.otroModo];
    default:
      return [];
  }
}

function recolectarDeclaraciones(
  nodos: Nodo[],
  variables: Map<string, TipoSlot>,
): void {
  for (const nodo of nodos) {
    if (nodo.tipo === "declarar") {
      const nombre = clave(nodo.nombre);
      if (variables.has(nombre)) {
        throw new ErrorPrograma(
          nodo.linea,
          `La variable "${nodo.nombre}" ya está declarada en este proceso.`,
        );
      }
      variables.set(nombre, nodo.tipoDato);
    }
    for (const rama of hijos(nodo)) recolectarDeclaraciones(rama, variables);
  }
}

function exigirVariable(
  variables: Map<string, TipoSlot>,
  nombre: string,
  linea: number,
): void {
  if (!variables.has(clave(nombre))) {
    throw new ErrorPrograma(
      linea,
      `La variable "${nombre}" no está declarada. Agrégala con "Definir ${nombre} Como Real" antes de usarla.`,
    );
  }
}

function aridad(
  esperados: number,
  recibidos: number,
  linea: number,
  etiqueta: string,
): void {
  if (esperados !== recibidos) {
    throw new ErrorPrograma(
      linea,
      `"${etiqueta}" espera ${esperados} argumento${esperados === 1 ? "" : "s"} y recibió ${recibidos}.`,
    );
  }
}

function validarExpr(
  expr: Expr,
  variables: Map<string, TipoSlot>,
  programa: Programa,
  linea: number,
  enExpresion: boolean,
): void {
  switch (expr.tipo) {
    case "literal":
      return;
    case "variable":
      exigirVariable(variables, expr.nombre, linea);
      return;
    case "indice":
      exigirVariable(variables, expr.nombre, linea);
      for (const indice of expr.indices) {
        validarExpr(indice, variables, programa, linea, true);
      }
      return;
    case "unario":
      validarExpr(expr.expr, variables, programa, linea, true);
      return;
    case "binario":
      validarExpr(expr.izq, variables, programa, linea, true);
      validarExpr(expr.der, variables, programa, linea, true);
      return;
    case "llamada": {
      const nombre = expr.nombre.toLowerCase();
      const integrada = ARIDAD_FUNCIONES[nombre];
      if (integrada !== undefined) {
        aridad(integrada, expr.args.length, linea, expr.nombre);
        for (const arg of expr.args) {
          validarExpr(arg, variables, programa, linea, true);
        }
        return;
      }
      const sub = programa.subprocesos.get(nombre);
      if (!sub) {
        throw new ErrorPrograma(
          linea,
          `No existe la función o subproceso "${expr.nombre}". Funciones integradas: ${INTEGRADAS}.`,
        );
      }
      aridad(sub.parametros.length, expr.args.length, linea, sub.nombre);
      if (sub.resultado === null && enExpresion) {
        throw new ErrorPrograma(
          linea,
          `"${sub.nombre}" no devuelve un valor; úsala como instrucción.`,
        );
      }
      for (const arg of expr.args) {
        validarExpr(arg, variables, programa, linea, true);
      }
    }
  }
}

function validarDestino(
  destino: Destino,
  variables: Map<string, TipoSlot>,
  programa: Programa,
  linea: number,
): void {
  exigirVariable(variables, destino.nombre, linea);
  for (const indice of destino.indices) {
    validarExpr(indice, variables, programa, linea, true);
  }
}

function validarNodos(nodos: Nodo[], ambito: Ambito, programa: Programa): void {
  const { variables, sub } = ambito;

  for (const nodo of nodos) {
    switch (nodo.tipo) {
      case "escribir":
        for (const arg of nodo.args) {
          validarExpr(arg, variables, programa, nodo.linea, true);
        }
        break;
      case "declarar":
        break;
      case "dimensionar":
        exigirVariable(variables, nodo.nombre, nodo.linea);
        for (const dimension of nodo.dimensiones) {
          validarExpr(dimension, variables, programa, nodo.linea, true);
        }
        break;
      case "leer":
        for (const destino of nodo.destinos) {
          validarDestino(destino, variables, programa, nodo.linea);
        }
        break;
      case "asignar":
        validarDestino(nodo.destino, variables, programa, nodo.linea);
        validarExpr(nodo.valor, variables, programa, nodo.linea, true);
        break;
      case "llamar": {
        const nombre = nodo.nombre.toLowerCase();
        if (esFuncionIntegrada(nombre)) {
          throw new ErrorPrograma(
            nodo.linea,
            `"${nodo.nombre}" es una función integrada: úsala dentro de una expresión.`,
          );
        }
        const llamado = programa.subprocesos.get(nombre);
        if (!llamado) {
          throw new ErrorPrograma(
            nodo.linea,
            `No existe el subproceso "${nodo.nombre}".`,
          );
        }
        aridad(llamado.parametros.length, nodo.args.length, nodo.linea, llamado.nombre);
        for (const arg of nodo.args) {
          validarExpr(arg, variables, programa, nodo.linea, true);
        }
        break;
      }
      case "retornar":
        if (sub === null) {
          throw new ErrorPrograma(
            nodo.linea,
            "Retornar solo va dentro de un SubProceso o Función.",
          );
        }
        if (sub.resultado === null) {
          if (nodo.valor !== null) {
            throw new ErrorPrograma(
              nodo.linea,
              `El SubProceso "${sub.nombre}" no devuelve valor: usa Retornar sin expresión.`,
            );
          }
        } else {
          if (nodo.valor === null) {
            throw new ErrorPrograma(
              nodo.linea,
              `La función "${sub.nombre}" debe devolver un valor con Retornar.`,
            );
          }
          validarExpr(nodo.valor, variables, programa, nodo.linea, true);
        }
        break;
      case "si":
        validarExpr(nodo.cond, variables, programa, nodo.linea, true);
        validarNodos(nodo.entonces, ambito, programa);
        validarNodos(nodo.sino, ambito, programa);
        break;
      case "mientras":
        validarExpr(nodo.cond, variables, programa, nodo.linea, true);
        validarNodos(nodo.cuerpo, ambito, programa);
        break;
      case "para":
        exigirVariable(variables, nodo.variable, nodo.linea);
        validarExpr(nodo.desde, variables, programa, nodo.linea, true);
        validarExpr(nodo.hasta, variables, programa, nodo.linea, true);
        validarExpr(nodo.paso, variables, programa, nodo.linea, true);
        validarNodos(nodo.cuerpo, ambito, programa);
        break;
      case "repetir":
        validarNodos(nodo.cuerpo, ambito, programa);
        validarExpr(nodo.cond, variables, programa, nodo.linea, true);
        break;
      case "segun":
        validarExpr(nodo.expr, variables, programa, nodo.linea, true);
        for (const caso of nodo.casos) {
          for (const valor of caso.valores) {
            validarExpr(valor, variables, programa, nodo.linea, true);
          }
          validarNodos(caso.cuerpo, ambito, programa);
        }
        validarNodos(nodo.otroModo, ambito, programa);
        break;
    }
  }
}

export function validarPrograma(programa: Programa): void {
  const variables = new Map<string, TipoSlot>();
  recolectarDeclaraciones(programa.cuerpo, variables);
  validarNodos(programa.cuerpo, { variables, sub: null }, programa);

  for (const sub of programa.subprocesos.values()) {
    if (esFuncionIntegrada(sub.nombre)) {
      throw new ErrorPrograma(
        sub.linea,
        `El nombre "${sub.nombre}" está reservado por una función integrada.`,
      );
    }
    const locales = new Map<string, TipoSlot>();
    for (const parametro of sub.parametros) {
      locales.set(clave(parametro.nombre), "parametro");
    }
    if (sub.resultado !== null) {
      const resultado = clave(sub.resultado);
      if (locales.has(resultado)) {
        throw new ErrorPrograma(
          sub.linea,
          `La variable de resultado "${sub.resultado}" no puede repetir un parámetro.`,
        );
      }
      locales.set(resultado, "parametro");
    }
    recolectarDeclaraciones(sub.cuerpo, locales);
    validarNodos(sub.cuerpo, { variables: locales, sub }, programa);
  }
}
