export type CodigoError =
  | "validacion"
  | "credenciales_invalidas"
  | "no_autenticado"
  | "email_en_uso"
  | "seccion_invalida"
  | "no_encontrado"
  | "no_autorizado"
  | "servicio_no_disponible"
  | "interno";

export interface ErrorBody {
  error: {
    codigo: CodigoError;
    mensaje: string;
    detalle?: unknown;
  };
}

export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly codigo: CodigoError,
    mensaje: string,
    readonly detalle?: unknown,
  ) {
    super(mensaje);
    this.name = "AppError";
  }
}

export const errores = {
  validacion: (detalle?: unknown) =>
    new AppError(400, "validacion", "Revisa los datos enviados.", detalle),
  credenciales: () =>
    new AppError(
      401,
      "credenciales_invalidas",
      "Correo o contraseña incorrectos. Revisa tus datos UTP.",
    ),
  noAutenticado: () =>
    new AppError(
      401,
      "no_autenticado",
      "Tu sesión no está activa. Inicia sesión de nuevo.",
    ),
  edadMinima: () =>
    new AppError(
      400,
      "validacion",
      "Debes tener al menos 17 años para crear una cuenta.",
    ),
  emailEnUso: () =>
    new AppError(
      409,
      "email_en_uso",
      "Ese correo ya tiene una cuenta. Inicia sesión.",
    ),
  seccionInvalida: () =>
    new AppError(
      400,
      "seccion_invalida",
      "La sección elegida no existe. Actualiza la lista e inténtalo otra vez.",
    ),
  noEncontrado: (mensaje = "No encontramos lo que buscas.") =>
    new AppError(404, "no_encontrado", mensaje),
  noAutorizado: (mensaje = "No tienes permiso para esta acción.") =>
    new AppError(403, "no_autorizado", mensaje),
  servicioNoDisponible: (mensaje: string) =>
    new AppError(503, "servicio_no_disponible", mensaje),
  interno: () =>
    new AppError(500, "interno", "No pudimos procesar la petición."),
};

export function toErrorBody(error: AppError): ErrorBody {
  return {
    error: {
      codigo: error.codigo,
      mensaje: error.message,
      ...(error.detalle === undefined ? {} : { detalle: error.detalle }),
    },
  };
}
