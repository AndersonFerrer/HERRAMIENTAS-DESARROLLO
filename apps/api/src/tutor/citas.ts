import type { Expediente } from "./expediente.js";
import type { CitaTutor } from "./retrieval.js";

/**
 * Cita del expediente del alumno: no es material del curso, así que no se
 * guarda en `citas_tutor` (esa tabla exige semana y clase). Se devuelve en la
 * respuesta para que el panel enlace a la vista real.
 */
export type CitaExpediente =
  | { tipo: "entrega"; etiqueta: string; detalle: string; href: string }
  | { tipo: "actividad"; etiqueta: string; detalle: string; href: string };

export type CitaRespuesta = CitaTutor | CitaExpediente;

/** Tope de citas del expediente por respuesta. */
export const LIMITE_CITAS_EXPEDIENTE = 3;

/**
 * Qué parte del expediente pide la pregunta. `null` cuando la consulta es de
 * contenido del curso y no de los datos del propio alumno.
 */
export type IntencionExpediente = "notas" | "pendientes" | "actividades";

/** Minúsculas sin tildes: «calificación» y «calificacion» son la misma palabra. */
function normalizar(pregunta: string): string {
  return pregunta
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const PERSONAL =
  /\b(mi|mis|me|llevo|tengo|saque|obtuve|estoy|voy|falta|faltan)\b/;
const NOTAS_EXPLICITAS =
  /\b(calificacion|calificaciones|calificado|calificada|calificados|calificadas|retroalimentacion|feedback|desaprobado)\b/;
const NOTAS_SUAVES = /\b(nota|notas|promedio|promedios)\b/;
const PENDIENTES =
  /\b(pendiente|pendientes|entrega|entregas|entrego|entregar|entregue|entregado|vencimiento|vencimientos|vence|vencen|vencida|vencidas|vencido|vencidos|atrasada|atrasadas|atrasado|atrasados|plazo|plazos)\b/;
const ACTIVIDADES =
  /\b(actividad|actividades|practica|practicas|examen|examenes|tarea|tareas)\b/;

/**
 * La pregunta habla de los datos del propio alumno cuando nombra notas,
 * entregas o actividades. Se resuelve por intención, no por el material
 * recuperado: el vector siempre encuentra algo y no debe arrastrar clases a una
 * pregunta sobre calificaciones. «Promedio» y «nota» cuentan solo en primera
 * persona: «promedio final del curso» es una duda del material.
 */
export function detectarIntencion(pregunta: string): IntencionExpediente | null {
  const texto = normalizar(pregunta);
  const personal = PERSONAL.test(texto);
  if (NOTAS_EXPLICITAS.test(texto) || (personal && NOTAS_SUAVES.test(texto))) {
    return "notas";
  }
  if (PENDIENTES.test(texto)) return "pendientes";
  if (ACTIVIDADES.test(texto)) return "actividades";
  return null;
}

/** Práctica en el editor; tareas y exámenes en la sala de evaluación. */
function rutaActividad(actividadId: string, tipo: string): string {
  return tipo === "practica"
    ? `/practica/${actividadId}`
    : `/evaluacion/${actividadId}`;
}

function etiquetaActividad(tipo: string): string {
  if (tipo === "practica") return "Práctica";
  if (tipo === "examen") return "Examen";
  return "Tarea";
}

/**
 * Citas del expediente según la intención. La nota apunta a la lista de
 * entregas (la vista donde se consulta); las actividades, a su detalle.
 */
export function citasDeExpediente(
  expediente: Expediente,
  intencion: IntencionExpediente,
): CitaExpediente[] {
  if (intencion === "notas") {
    return expediente.notas.slice(0, LIMITE_CITAS_EXPEDIENTE).map((fila) => ({
      tipo: "entrega",
      etiqueta:
        fila.notaFinal !== null
          ? `Nota ${fila.notaFinal}`
          : fila.revisada
            ? "Por calificar"
            : "Sin calificar",
      detalle: fila.titulo,
      href: "/entregas",
    }));
  }

  if (intencion === "pendientes") {
    return expediente.pendientes
      .slice(0, LIMITE_CITAS_EXPEDIENTE)
      .map((fila) => ({
        tipo: "actividad",
        etiqueta: etiquetaActividad(fila.tipo),
        detalle: fila.titulo,
        href: rutaActividad(fila.actividadId, fila.tipo),
      }));
  }

  return expediente.practicas.slice(0, LIMITE_CITAS_EXPEDIENTE).map((fila) => ({
    tipo: "actividad",
    etiqueta: etiquetaActividad("practica"),
    detalle: `${fila.titulo} · ${estadoPractica(fila.estado)}`,
    href: rutaActividad(fila.actividadId, "practica"),
  }));
}

function estadoPractica(estado: string): string {
  if (estado === "calificada") return "calificada";
  if (estado === "entregada") return "entregada";
  return "sin entrega";
}

export interface CitasRespuestaParams {
  pregunta: string;
  /** Respuesta del modelo: si cita una etiqueta, esa clase se enlaza siempre. */
  respuesta: string;
  /** Citas del material realmente recuperado (`citasDe`). */
  citasClase: CitaTutor[];
  /**
   * true cuando ni el léxico ni el vector encontraron material: las citas de
   * clase serían de relleno y no representan lo que el alumno preguntó.
   */
  sinCoincidencia: boolean;
  expediente?: Expediente;
  /** Clase abierta en pantalla, si la hay. */
  classId?: string;
}

/** Clases que la respuesta menciona con la etiqueta que recibe el modelo. */
function citasMencionadas(
  respuesta: string,
  citasClase: CitaTutor[],
): CitaTutor[] {
  return citasClase.filter((cita) => mencionaEtiqueta(respuesta, cita.etiqueta));
}

/**
 * La etiqueta aparece como palabra completa, con o sin corchetes, y nunca como
 * prefijo de otra (`S4-C1` no coincide dentro de `S4-C10`).
 */
function mencionaEtiqueta(respuesta: string, etiqueta: string): boolean {
  const patron = new RegExp(
    `(?<![A-Za-z0-9])${etiqueta.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![0-9])`,
  );
  return patron.test(respuesta);
}

/**
 * Citas que acompañan la respuesta. Una pregunta sobre los datos del alumno no
 * cita clases salvo que se pregunte desde dentro de una clase; el contenido del
 * curso solo cita material que realmente coincidió. La respuesta manda: si el
 * texto nombra `[S<semana>-C<orden>]`, esa clase se enlaza aunque la intención
 * fuera del expediente.
 */
export function citasDeRespuesta({
  pregunta,
  respuesta,
  citasClase,
  sinCoincidencia,
  expediente,
  classId,
}: CitasRespuestaParams): CitaRespuesta[] {
  const intencion = detectarIntencion(pregunta);
  const deExpediente =
    intencion === null || expediente === undefined
      ? []
      : citasDeExpediente(expediente, intencion);

  // La respuesta citó una etiqueta del material: se enlaza aunque el filtro de
  // intención o la falta de coincidencia la hubieran descartado.
  const mencionadas = citasMencionadas(respuesta, citasClase);
  if (mencionadas.length > 0) {
    const vistas = new Set(mencionadas.map((cita) => cita.href));
    const resto = deExpediente.filter((cita) => !vistas.has(cita.href));
    return [...mencionadas, ...resto];
  }

  const hayMaterial = !sinCoincidencia || classId !== undefined;
  const incluirClase = hayMaterial && (intencion === null || classId !== undefined);
  return [...(incluirClase ? citasClase : []), ...deExpediente];
}
