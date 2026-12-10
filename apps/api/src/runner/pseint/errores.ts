/** Error de programa con la línea donde ocurrió. */
export class ErrorPrograma extends Error {
  constructor(
    readonly linea: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}
