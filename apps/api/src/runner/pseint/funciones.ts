/** Funciones integradas de PSeInt y su aridad, compartidas por validación y ejecución. */

export const ARIDAD_FUNCIONES: Readonly<Record<string, number>> = {
  abs: 1,
  rc: 1,
  trunc: 1,
  redon: 1,
  longitud: 1,
  mayusculas: 1,
  minusculas: 1,
  subcadena: 3,
  convertiranumero: 1,
  convertiratexto: 1,
  aleatorio: 2,
  azar: 1,
  sen: 1,
  cos: 1,
  tan: 1,
  exp: 1,
  log: 1,
};

export function esFuncionIntegrada(nombre: string): boolean {
  return Object.hasOwn(ARIDAD_FUNCIONES, nombre.toLowerCase());
}
