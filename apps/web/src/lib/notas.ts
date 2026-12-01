/**
 * Promedios del libro de notas: media de las notas que existen.
 *
 * Sin nota no hay cero inventado: la media se calcula sólo sobre lo calificado
 * y, cuando no hay ninguna, se devuelve `null` (y «—» al mostrarlo).
 */

/** Raya para un promedio sin notas. */
export const SIN_NOTA = "—";

/** Media de las notas existentes; `null` cuando no hay ninguna. */
export function promedio(notas: ReadonlyArray<number | null | undefined>): number | null {
  const validas = notas.filter(
    (nota): nota is number => typeof nota === "number" && Number.isFinite(nota),
  );
  if (validas.length === 0) return null;
  return validas.reduce((total, nota) => total + nota, 0) / validas.length;
}

/** La media con un decimal; «—» cuando no hay ninguna nota. */
export function promedioTexto(notas: ReadonlyArray<number | null | undefined>): string {
  const media = promedio(notas);
  return media === null ? SIN_NOTA : media.toFixed(1);
}
