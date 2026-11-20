import { z } from "zod";
import { errores } from "./errors.js";

/** Evita ids fuera del rango de `bigint` antes de tocar PostgreSQL. */
export const ID_RE = /^\d{1,18}$/;

export function parsear<T extends z.ZodType>(
  schema: T,
  data: unknown,
): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw errores.validacion(
      result.error.issues.map((issue) => ({
        campo: issue.path.join("."),
        mensaje: issue.message,
      })),
    );
  }
  return result.data;
}
