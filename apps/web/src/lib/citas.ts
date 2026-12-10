import type { TutorCitation } from "@algo/ports";

/**
 * Texto de apoyo de una cita: las clases muestran semana y bloque; las
 * referencias al expediente ya traen su detalle (título de la actividad).
 */
export function detalleDeCita(cita: TutorCitation): string {
  return cita.tipo === "clase"
    ? `Semana ${cita.week} · ${cita.seccion}`
    : cita.detalle;
}
