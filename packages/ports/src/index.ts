export type Role = "alumno" | "docente";
export type Sexo = "masculino" | "femenino" | "otro";
export type AppMode = "estudio" | "practica" | "evaluacion";

export interface Section {
  id: string;
  codigo: string;
  horario: string;
  docenteId: string;
}

/** Sección tal como la devuelve el backend para el selector de registro. */
export interface SeccionResumen {
  id: string;
  codigo: string;
  horario: string;
  docente: string;
}

export interface AlumnoResumen {
  id: string;
  nombre: string;
  email: string;
}

export interface RegistroInput {
  nombre: string;
  email: string;
  password: string;
  seccionId: string;
  sexo: Sexo;
  /** Fecha de calendario `YYYY-MM-DD`; la cuenta requiere al menos 17 años. */
  fechaNacimiento: string;
}

export interface User {
  id: string;
  nombre: string;
  email: string;
  rol: Role;
  seccionIds: string[];
  /** null en cuentas creadas antes de la migración 0001. */
  sexo: Sexo | null;
  /** Fecha de calendario `YYYY-MM-DD`; null en cuentas anteriores. */
  fechaNacimiento: string | null;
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

/**
 * Fuente de una respuesta del tutor. La clase conserva semana y bloque; las
 * referencias al expediente del alumno traen su título y el enlace directo.
 */
export type TutorCitation =
  | {
      tipo: "clase";
      week: number;
      classId: string;
      seccion: string;
      etiqueta: string;
      href: string;
    }
  | { tipo: "entrega"; etiqueta: string; detalle: string; href: string }
  | { tipo: "actividad"; etiqueta: string; detalle: string; href: string };

export interface TutorAnswer {
  respuesta: string;
  citas: TutorCitation[];
}

export interface RunResult {
  salidas: string[];
  errores: string[];
  exitCode: number;
}

/**
 * Límites del runner de pseudocódigo en una sola fuente: los aplica el API en
 * `apps/api/src/runner` y la UI anuncia los principales. `apps/api/test/runner-limites.test.ts`
 * compara las dos copias, así que un cambio sin el otro rompe la suite.
 */
export const LIMITES_RUNNER = {
  /** Tamaño máximo del código de una ejecución (el API lo cuenta con `z.string().max`). */
  maxBytesCodigo: 8192,
  /** Entradas por ejecución. */
  maxEntradas: 20,
  /** Caracteres de cada entrada. */
  maxCaracteresEntrada: 200,
  /** Líneas de salida que el intérprete devuelve antes de cortar. */
  maxLineasSalida: 500,
  /** Pasos de ejecución antes de cortar un bucle infinito. */
  maxPasos: 100_000,
  /** Llamadas recursivas simultáneas antes de cortar. */
  maxProfundidad: 200,
  /** Elementos totales que puede tener un arreglo. */
  maxElementosArreglo: 10_000,
  /** Caracteres totales de salida (incluye `Sin Saltar`). */
  maxCaracteresSalida: 50_000,
} as const;

export type AssignmentType = "practica" | "tarea" | "examen";

/** borrador: invisible al alumno · publicada: visible y entregable · cerrada: visible sin nuevas entregas */
export type EstadoActividad = "borrador" | "publicada" | "cerrada";

export interface RubricaCriterio {
  id: string;
  nombre: string;
  maxPuntos: number;
  descripcion?: string;
}

export interface Assignment {
  id: string;
  tipo: AssignmentType;
  estado: EstadoActividad;
  titulo: string;
  seccionId: string;
  instrucciones: string;
  ventanaInicio: string;
  ventanaFin: string;
  /** Tiempo máximo en minutos para resolver en sala. Sin valor = sin límite. */
  duracionMin?: number;
  /** Rúbrica con la que el docente califica. Vacía = nota directa 0–20. */
  rubrica: RubricaCriterio[];
}

export interface DetalleRubrica {
  criterioId: string;
  nombre: string;
  puntaje: number;
  max: number;
}

export interface Submission {
  id: string;
  assignmentId: string;
  alumnoId: string;
  codigo: string;
  entregadoEn: string;
  notaManual?: number;
  feedback?: string;
  detalleRubrica?: DetalleRubrica[];
}

export interface VisibilityIncident {
  id: string;
  submissionId: string;
  tipo: "blur" | "tab-hide";
  en: string;
}

export interface AuthPort {
  login(email: string, password: string): Promise<Session>;
  /** Registro público: el backend siempre crea rol "alumno". */
  register(input: RegistroInput): Promise<Session>;
  logout(): Promise<void>;
  me(): Promise<User | null>;
}

export interface SeccionPort {
  listarSecciones(): Promise<SeccionResumen[]>;
  listarMias(): Promise<SeccionResumen[]>;
  listarAlumnos(seccionId: string): Promise<AlumnoResumen[]>;
  actualizar(seccionId: string, patch: { codigo?: string; horario?: string }): Promise<SeccionResumen>;
}

export interface ContentPort {
  listWeeks(seccionId: string): Promise<Week[]>;
  getClass(classId: string, seccionId?: string): Promise<CourseClass | null>;
  /** Solo docente: modifica una sección de material de su sección. */
  updateClassSection(
    classId: string,
    sectionId: string,
    patch: { titulo?: string; resumen?: string; cuerpo?: string },
  ): Promise<ClassSection>;
  /** Solo docente dueño: agrega un bloque al final de la sección indicada. */
  crearMaterial(
    claseId: string,
    seccionId: string,
    input: { titulo: string; resumen?: string; cuerpo: string },
  ): Promise<ClassSection>;
  /** Solo docente dueño: elimina un bloque de su clase y sección. */
  eliminarMaterial(claseId: string, materialId: string): Promise<void>;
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
  listForAlumno(alumnoId: string, seccionId?: string): Promise<Assignment[]>;
  listForDocente(docenteId: string, seccionId?: string): Promise<Assignment[]>;
  create(input: Omit<Assignment, "id">): Promise<Assignment>;
  /** Solo docente: edita cualquier campo programable de su actividad. */
  actualizar(id: string, patch: Partial<Omit<Assignment, "id">>): Promise<Assignment>;
  /** Solo docente: copia una actividad a otra sección suya, como borrador. */
  duplicar(id: string, seccionDestinoId: string): Promise<Assignment>;
  get(id: string): Promise<Assignment | null>;
  /** Solo docente: elimina una actividad de su sección. */
  eliminar(id: string): Promise<void>;
}

export interface IncidenciaEntrada {
  tipo: VisibilityIncident["tipo"];
  en: string;
}

/** Fila de entrega lista para listar: incluye actividad y alumno resueltos. */
export interface EntregaResumen {
  id: string;
  assignmentId: string;
  assignmentTitulo: string;
  assignmentTipo: AssignmentType;
  seccionId: string;
  alumnoId: string;
  alumnoNombre: string;
  alumnoEmail: string;
  codigo: string;
  entregadoEn: string;
  notaManual?: number;
  /** Nota publicada: manual, o suma de la rúbrica cuando la actividad tiene criterios. */
  notaFinal?: number;
  feedback?: string;
  detalleRubrica?: DetalleRubrica[];
  calificada: boolean;
  incidencias: number;
}

export interface EntregaDetalle extends EntregaResumen {
  /** Criterios vigentes de la actividad que el docente debe calificar. */
  rubrica: RubricaCriterio[];
  ventanaFin: string;
  esTardia: boolean;
  incidenciaDetalle: VisibilityIncident[];
}

export interface NotaEntrada {
  /** Nota directa 0–20: obligatoria solo cuando la actividad no tiene rúbrica. */
  notaManual?: number;
  feedback?: string;
  /** Rúbrica completa: un puntaje por cada criterio de la actividad. */
  detalleRubrica?: Array<{ criterioId: string; puntaje: number }>;
}

export interface EntregaPort {
  /** Alumno: entrega el código, o lo reemplaza mientras no esté calificado. */
  registrarEntrega(input: {
    assignmentId: string;
    codigo: string;
    incidencias?: IncidenciaEntrada[];
  }): Promise<EntregaResumen>;
  /** Alumno: sus propias entregas, más recientes primero. */
  listarEntregas(): Promise<EntregaResumen[]>;
  /** Docente: entregas de una sección que le pertenece. */
  listarEntregasPorSeccion(seccionId: string): Promise<EntregaResumen[]>;
  obtenerEntrega(id: string): Promise<EntregaDetalle | null>;
  /** Docente dueño de la sección: nota directa o rúbrica completa. */
  calificarEntrega(id: string, nota: NotaEntrada): Promise<EntregaDetalle>;
}
