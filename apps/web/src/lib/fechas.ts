/**
 * Única fuente de formato de fechas de la web.
 *
 * Todo lo que ve el alumno o el docente sale de aquí: `es-PE`, mes abreviado,
 * reloj de 24 h y zona del navegador. Nunca ISO, nunca `Z`, nunca milisegundos.
 * Un valor ausente o inválido se muestra como raya, no como `Invalid Date`.
 */

/** Raya para una fecha que no existe o no se recibió. */
export const SIN_FECHA = "—";

/** Cualquier cosa que el navegador sepa convertir en una fecha. */
export type Momento = string | number | Date | null | undefined;

const FORMATO_FECHA = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const FORMATO_HORA = new Intl.DateTimeFormat("es-PE", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** `null` cuando el valor falta o no es una fecha válida. */
function aFecha(momento: Momento): Date | null {
  if (momento === null || momento === undefined) return null;
  const fecha = momento instanceof Date ? momento : new Date(momento);
  return Number.isFinite(fecha.getTime()) ? fecha : null;
}

/** `es-PE` abrevia con punto («30 nov. 2026»); la raya de mes se lee sin punto. */
function sinPuntoDeMes(texto: string): string {
  return texto.replace(/\./g, "");
}

/** «30 nov 2026»: para lo que se lee por días y la hora no aporta. */
export function fecha(momento: Momento): string {
  const valor = aFecha(momento);
  return valor === null ? SIN_FECHA : sinPuntoDeMes(FORMATO_FECHA.format(valor));
}

/** «17:02»: reloj de 24 h para un instante del mismo día. */
export function hora(momento: Momento): string {
  const valor = aFecha(momento);
  return valor === null ? SIN_FECHA : FORMATO_HORA.format(valor);
}

/** «30 nov 2026, 17:02»: entregas, incidencias y cualquier instante exacto. */
export function fechaHora(momento: Momento): string {
  const valor = aFecha(momento);
  return valor === null ? SIN_FECHA : `${fecha(valor)}, ${hora(valor)}`;
}

/** «vence el 5 dic 2026»: el vencimiento de una actividad, sin hora. */
export function vencimiento(momento: Momento): string {
  const valor = aFecha(momento);
  return valor === null ? SIN_FECHA : `vence el ${fecha(valor)}`;
}

/**
 * La ventana ya cerró para el reloj dado (`ahora` en ms, por defecto el del
 * navegador). Un valor ausente o inválido no está vencido.
 */
export function estaVencida(momento: Momento, ahora: number = Date.now()): boolean {
  const valor = aFecha(momento);
  return valor !== null && valor.getTime() < ahora;
}
