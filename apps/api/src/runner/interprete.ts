/**
 * Intérprete del perfil PSeInt del curso (100000I07N).
 *
 * Fachada pública del motor: el léxico, el parser, la validación y la
 * ejecución viven en `./pseint/`. Modo estricto: las variables se declaran con
 * `Definir` y su tipo se aplica; además se ejecutan subprocesos, funciones,
 * recursividad y arreglos 1-based.
 */

export type { ResultadoEjecucion } from "./pseint/ejecucion.js";
export { ejecutarPrograma as ejecutar } from "./pseint/ejecucion.js";
export {
  LIMITE_ARREGLO,
  LIMITE_CARACTERES_SALIDA,
  LIMITE_ENTRADAS,
  LIMITE_PASOS,
  LIMITE_PROFUNDIDAD,
  LIMITE_SALIDAS,
} from "./pseint/limites.js";
