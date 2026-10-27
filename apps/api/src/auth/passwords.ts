import { compare, hash } from "bcryptjs";

/** Coste bcrypt alineado con el `CHECK (password_hash LIKE '$2%')` del esquema. */
export const BCRYPT_COST = 10;

export function hashPassword(password: string): Promise<string> {
  return hash(password, BCRYPT_COST);
}

export function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return compare(password, passwordHash);
}

let dummyHash: string | null = null;

/**
 * Compara contra un hash señuelo cuando el correo no existe, para que el
 * tiempo de respuesta no revele qué cuentas están registradas.
 */
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHash ??= await hash("señuelo-no-es-una-cuenta-real", BCRYPT_COST);
  await compare(password, dummyHash);
}
