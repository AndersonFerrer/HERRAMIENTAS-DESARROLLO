import { z } from "zod";
import { ID_RE } from "../validacion.js";

const criterion = z.object({
  id: z.string().max(100).optional(),
  nombre: z.string().trim().min(1).max(120),
  descripcion: z.string().trim().max(4000).optional(),
  maxPuntos: z.number().positive().max(20).multipleOf(0.01),
});
const rubric = z.array(criterion).max(20).superRefine((items, context) => {
  if (items.reduce((sum, item) => sum + item.maxPuntos, 0) > 20.000001) {
    context.addIssue({ code: "custom", message: "La rúbrica no puede superar 20 puntos." });
  }
  if (new Set(items.map((item) => item.nombre)).size !== items.length) {
    context.addIssue({ code: "custom", message: "Los nombres de los criterios deben ser únicos." });
  }
});
export const activityFields = z.object({
  tipo: z.enum(["practica", "tarea", "examen"]),
  estado: z.enum(["borrador", "publicada", "cerrada"]),
  titulo: z.string().trim().min(4).max(160),
  seccionId: z.string().regex(ID_RE),
  instrucciones: z.string().trim().min(10).max(16000),
  ventanaInicio: z.string().datetime({ offset: true }),
  ventanaFin: z.string().datetime({ offset: true }),
  duracionMin: z.number().int().min(5).max(480).nullable().optional(),
  rubrica: rubric,
});
export const activitySchema = activityFields.refine(
  (item) => Date.parse(item.ventanaFin) > Date.parse(item.ventanaInicio),
  { message: "El fin debe ser posterior al inicio.", path: ["ventanaFin"] },
);
export const patchSchema = activityFields.partial().refine(
  (patch) => Object.keys(patch).length > 0,
  "Envía al menos un campo para actualizar.",
);
export type ActivityInput = z.infer<typeof activitySchema>;
export type ActivityPatch = z.infer<typeof patchSchema>;
