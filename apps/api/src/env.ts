import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

/**
 * Carga variables desde un archivo `.env` local sin pisar lo que ya existe en
 * el entorno: una variable exportada en el shell gana sobre la del archivo,
 * igual que `node --env-file`. Si el archivo no existe, no hace nada.
 *
 * Devuelve `true` cuando cargó al menos una variable nueva.
 */
export function cargarEntornoLocal(
  ruta: string,
  entorno: NodeJS.ProcessEnv = process.env,
): boolean {
  if (!existsSync(ruta)) return false;

  const valores = parseEnv(readFileSync(ruta, "utf8"));
  let cargadas = false;
  for (const [clave, valor] of Object.entries(valores)) {
    if (entorno[clave] === undefined) {
      entorno[clave] = valor;
      cargadas = true;
    }
  }
  return cargadas;
}
