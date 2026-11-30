import { z } from "zod";
import { ID_RE } from "../validacion.js";

const fecha = z.string().datetime({ offset: true });

const incidenciaSchema = z.object({
  tipo: z.enum(["blur", "tab-hide", "tab_hide"]),
  en: fecha,
});

export const entregaSchema = z.object({
  assignmentId: z.string().regex(ID_RE),
  codigo: z
    .string()
    .max(20_000, "El código entregado supera el tamaño permitido.")
    .refine((valor) => valor.trim().length > 0, "El código entregado está vacío."),
  incidencias: z.array(incidenciaSchema).max(200).optional(),
});

export const notaSchema = z.object({
  notaManual: z.number().min(0).max(20).optional(),
  feedback: z.string().max(2_000).optional(),
  detalleRubrica: z
    .array(z.object({ criterioId: z.string().regex(ID_RE), puntaje: z.number().min(0) }))
    .optional(),
});

export type EntregaInput = z.infer<typeof entregaSchema>;
export type NotaInput = z.infer<typeof notaSchema>;
