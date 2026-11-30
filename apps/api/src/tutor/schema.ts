import { z } from "zod";
import { ID_RE } from "../validacion.js";

/**
 * Cuerpo de `POST /tutor/ask`. `modo` no admite `evaluacion`: el CHECK de
 * `consultas_tutor` tampoco, y en sala de examen el tutor no está disponible.
 */
export const tutorSchema = z.object({
  pregunta: z
    .string()
    .trim()
    .min(4, "La pregunta debe tener al menos 4 caracteres.")
    .max(500, "La pregunta no puede superar los 500 caracteres."),
  seccionId: z
    .string()
    .regex(ID_RE, "El identificador de la sección no es válido.")
    .optional(),
  classId: z
    .string()
    .regex(ID_RE, "El identificador de la clase no es válido.")
    .optional(),
  modo: z.enum(["estudio", "practica"], {
    error: "El modo debe ser estudio o practica.",
  }),
});

export type TutorInput = z.infer<typeof tutorSchema>;
