export type Role = "alumno" | "docente";
export type AppMode = "estudio" | "practica" | "evaluacion";

export interface Section {
  id: string;
  codigo: string;
  docenteId: string;
}

export interface User {
  id: string;
  nombre: string;
  email: string;
  rol: Role;
  seccionIds: string[];
}

export interface Session {
  user: User;
  token: string;
  expiraEn: string;
}

export interface ClassSection {
  id: string;
  titulo: string;
  resumen: string;
  cuerpo: string;
}

export interface CourseClass {
  id: string;
  week: number;
  titulo: string;
  secciones: ClassSection[];
}

export interface Week {
  numero: number;
  titulo: string;
  clases: CourseClass[];
}

export interface TutorCitation {
  week: number;
  classId: string;
  seccion: string;
  etiqueta: string;
}

export interface TutorAnswer {
  respuesta: string;
  citas: TutorCitation[];
}

export interface RunResult {
  salidas: string[];
  errores: string[];
  exitCode: number;
}

export type AssignmentType = "practica" | "tarea" | "examen";

export interface Assignment {
  id: string;
  tipo: AssignmentType;
  titulo: string;
  seccionId: string;
  instrucciones: string;
  ventanaInicio: string;
  ventanaFin: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  alumnoId: string;
  codigo: string;
  entregadoEn: string;
  notaManual?: number;
  feedback?: string;
}

export interface VisibilityIncident {
  id: string;
  submissionId: string;
  tipo: "blur" | "tab-hide";
  en: string;
}

export interface AuthPort {
  login(email: string, password: string): Promise<Session>;
  logout(): Promise<void>;
  me(): Promise<User | null>;
}

export interface ContentPort {
  listWeeks(seccionId: string): Promise<Week[]>;
  getClass(classId: string): Promise<CourseClass | null>;
}

export interface TutorRagPort {
  ask(
    pregunta: string,
    contexto: { seccionId: string; classId?: string },
    modo: AppMode,
  ): Promise<TutorAnswer>;
}

export interface PseudocodeRunnerPort {
  run(codigo: string, entradas: string[]): Promise<RunResult>;
}

export interface AssignmentPort {
  listForAlumno(alumnoId: string): Promise<Assignment[]>;
  listForDocente(docenteId: string): Promise<Assignment[]>;
  create(input: Omit<Assignment, "id">): Promise<Assignment>;
  get(id: string): Promise<Assignment | null>;
}
