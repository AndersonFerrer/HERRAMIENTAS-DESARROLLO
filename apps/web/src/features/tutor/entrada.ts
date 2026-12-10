/**
 * Comportamiento de teclado del campo de pregunta del tutor. Vive aparte para
 * que la regla (Enter envía, Shift+Enter salta de línea) sea comprobable sin DOM.
 */

export interface TeclaEnter {
  key: string;
  shiftKey: boolean;
  preventDefault(): void;
}

/** true cuando la tecla debe enviar la pregunta. */
export function enviaConEnter(tecla: TeclaEnter): boolean {
  if (tecla.key !== "Enter" || tecla.shiftKey) return false;
  tecla.preventDefault();
  return true;
}
