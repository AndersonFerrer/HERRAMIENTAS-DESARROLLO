/**
 * Estado de una actividad para el alumno de la sesión.
 *
 * Función pura sobre lo que la pantalla ya tiene: el estado guardado de la
 * actividad, su ventana y si el alumno ya entregó. El backend sigue siendo la
 * autoridad (responde 409); esto sólo decide qué se muestra y qué se habilita.
 */

import { estaVencida } from "./fechas";

/** Estado guardado de la actividad (`borrador`, `publicada`, `cerrada`). */
export type EstadoGuardado = "borrador" | "publicada" | "cerrada";

/**
 * - `abierta`: la ventana está en curso y se puede entregar.
 * - `proxima`: el docente aún no la publica o la ventana no abrió.
 * - `cerrada`: el docente la cerró antes de que venciera la ventana.
 * - `vencida`: la ventana terminó y no hay entrega; ya no se entrega.
 * - `entregada`: hay entrega y la ventana ya no admite cambios; sólo se lee.
 */
export type EstadoActividad = "abierta" | "proxima" | "cerrada" | "vencida" | "entregada";

/** Lo mínimo que la pantalla necesita de una actividad para decidir el estado. */
export interface ActividadEvaluable {
  estado: EstadoGuardado;
  ventanaInicio: string;
  ventanaFin: string;
}

export interface OpcionesEstado {
  /** El alumno ya tiene una entrega registrada para esta actividad. */
  entregada?: boolean;
  /** Reloj de referencia en ms; por defecto, el del navegador. */
  ahora?: number;
}

/** Una fecha de inicio futura (o inválida) todavía no abre la ventana. */
function aunNoAbre(ventanaInicio: string, ahora: number): boolean {
  const inicio = new Date(ventanaInicio).getTime();
  return Number.isFinite(inicio) && inicio > ahora;
}

/**
 * Estado del alumno. Precedencia: una entrega con la ventana o la actividad
 * cerradas es sólo lectura (`entregada`); después manda el vencimiento de la
 * ventana, luego el cierre del docente, el borrador/inicio futuro y, al final,
 * la ventana abierta.
 */
export function estadoActividad(
  actividad: ActividadEvaluable,
  { entregada = false, ahora = Date.now() }: OpcionesEstado = {},
): EstadoActividad {
  const vencioLaVentana = estaVencida(actividad.ventanaFin, ahora);
  const cerroElDocente = actividad.estado === "cerrada";

  if (entregada && (vencioLaVentana || cerroElDocente)) return "entregada";
  if (vencioLaVentana) return "vencida";
  if (cerroElDocente) return "cerrada";
  if (actividad.estado === "borrador") return "proxima";
  if (aunNoAbre(actividad.ventanaInicio, ahora)) return "proxima";
  return "abierta";
}

/** Sólo una actividad abierta admite entregar (o re-entregar). */
export function puedeEntregar(estado: EstadoActividad): boolean {
  return estado === "abierta";
}
