import type {
  DetalleRubrica,
  Submission,
  VisibilityIncident,
} from "@algo/ports";

const SUB_KEY = "algo.submissions.v1";
const INC_KEY = "algo.incidents.v1";

function leer<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function guardar<T>(key: string, items: T[]): void {
  localStorage.setItem(key, JSON.stringify(items));
}

export function listarEntregas(alumnoId: string): Submission[] {
  return leer<Submission>(SUB_KEY)
    .filter((s) => s.alumnoId === alumnoId)
    .sort((a, b) => b.entregadoEn.localeCompare(a.entregadoEn));
}

export function buscarEntrega(
  assignmentId: string,
  alumnoId: string,
): Submission | null {
  return (
    leer<Submission>(SUB_KEY).find(
      (s) => s.assignmentId === assignmentId && s.alumnoId === alumnoId,
    ) ?? null
  );
}

export function registrarEntrega(
  input: Omit<Submission, "id">,
  idFijo?: string,
): Submission {
  const todas = leer<Submission>(SUB_KEY);
  const previa = todas.findIndex(
    (s) => s.assignmentId === input.assignmentId && s.alumnoId === input.alumnoId,
  );
  const registro: Submission = {
    ...input,
    id: previa >= 0 ? todas[previa].id : (idFijo ?? `sub-${Date.now()}`),
  };
  if (previa >= 0) todas[previa] = registro;
  else todas.push(registro);
  guardar(SUB_KEY, todas);
  return registro;
}

export function registrarIncidencia(
  submissionId: string,
  tipo: VisibilityIncident["tipo"],
): VisibilityIncident {
  const todas = leer<VisibilityIncident>(INC_KEY);
  const inc: VisibilityIncident = {
    id: `inc-${Date.now()}-${todas.length}`,
    submissionId,
    tipo,
    en: new Date().toISOString(),
  };
  todas.push(inc);
  guardar(INC_KEY, todas);
  return inc;
}

export function listarIncidencias(submissionId: string): VisibilityIncident[] {
  return leer<VisibilityIncident>(INC_KEY).filter(
    (i) => i.submissionId === submissionId,
  );
}

export function contarIncidencias(submissionId: string): number {
  return listarIncidencias(submissionId).length;
}

export function intentoId(assignmentId: string, alumnoId: string): string {
  const previa = buscarEntrega(assignmentId, alumnoId);
  return previa?.id ?? `draft-${assignmentId}-${alumnoId}`;
}

export function revincularIncidencias(fromId: string, toId: string): void {
  if (fromId === toId) return;
  const todas = leer<VisibilityIncident>(INC_KEY).map((i) =>
    i.submissionId === fromId ? { ...i, submissionId: toId } : i,
  );
  guardar(INC_KEY, todas);
}

export function listarTodas(): Submission[] {
  return leer<Submission>(SUB_KEY).sort((a, b) =>
    b.entregadoEn.localeCompare(a.entregadoEn),
  );
}

export function actualizarCalificacion(
  submissionId: string,
  notaManual: number,
  feedback: string,
  detalleRubrica?: DetalleRubrica[],
): Submission | null {
  const todas = leer<Submission>(SUB_KEY);
  const i = todas.findIndex((s) => s.id === submissionId);
  if (i < 0) return null;
  todas[i] = { ...todas[i], notaManual, feedback, detalleRubrica };
  guardar(SUB_KEY, todas);
  return todas[i];
}
