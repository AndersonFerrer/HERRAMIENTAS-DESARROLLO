import type {
  AlumnoResumen,
  AppMode,
  Assignment,
  AssignmentPort,
  AuthPort,
  ClassSection,
  ContentPort,
  CourseClass,
  EntregaDetalle,
  EntregaPort,
  EntregaResumen,
  IncidenciaEntrada,
  NotaEntrada,
  PseudocodeRunnerPort,
  RegistroInput,
  RunResult,
  SeccionPort,
  SeccionResumen,
  Session,
  TutorAnswer,
  TutorRagPort,
  User,
  Week,
} from "@algo/ports";

export interface HttpConfig {
  baseUrl: string;
  getToken?: () => string | null;
}

interface ErrorApi {
  error?: { codigo?: string; mensaje?: string };
}

async function peticion<T>(
  config: HttpConfig,
  metodo: "GET" | "POST" | "PUT" | "DELETE",
  ruta: string,
  cuerpo?: unknown,
  opciones: { nuloEn404?: boolean } = {},
): Promise<T> {
  const token = config.getToken?.() ?? null;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let respuesta: Response;
  try {
    respuesta = await fetch(`${config.baseUrl}${ruta}`, {
      method: metodo,
      credentials: "include",
      headers,
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
    });
  } catch {
    throw new Error(
      "No pudimos contactar el servidor. Verifica que la API esté corriendo.",
    );
  }

  if (respuesta.status === 204) return undefined as T;
  if (respuesta.status === 404 && opciones.nuloEn404) return null as T;

  const payload = (await respuesta.json().catch(() => null)) as
    | (ErrorApi & T)
    | null;

  if (!respuesta.ok) {
    const mensaje =
      payload?.error?.mensaje ?? "No pudimos completar la solicitud.";
    throw new Error(mensaje);
  }

  return payload as T;
}

export class HttpAuthAdapter implements AuthPort {
  private readonly config: HttpConfig;

  constructor(config: HttpConfig) {
    this.config = config;
  }

  login(email: string, password: string): Promise<Session> {
    return peticion<Session>(this.config, "POST", "/auth/login", {
      email,
      password,
    });
  }

  register(input: RegistroInput): Promise<Session> {
    return peticion<Session>(this.config, "POST", "/auth/register", input);
  }

  async logout(): Promise<void> {
    await peticion<void>(this.config, "POST", "/auth/logout");
  }

  async me(): Promise<User | null> {
    const token = this.config.getToken?.() ?? null;
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const respuesta = await fetch(`${this.config.baseUrl}/auth/me`, {
      credentials: "include",
      headers,
    });
    if (respuesta.status === 401) return null;
    if (!respuesta.ok) {
      throw new Error("No pudimos validar tu sesión.");
    }
    return (await respuesta.json()) as User;
  }
}

export class HttpSeccionAdapter implements SeccionPort {
  private readonly config: HttpConfig;

  constructor(config: HttpConfig) {
    this.config = config;
  }

  listarSecciones(): Promise<SeccionResumen[]> {
    return peticion<SeccionResumen[]>(this.config, "GET", "/secciones");
  }

  listarMias(): Promise<SeccionResumen[]> {
    return peticion(this.config, "GET", "/secciones/mias");
  }

  listarAlumnos(seccionId: string): Promise<AlumnoResumen[]> {
    return peticion(this.config, "GET", `/secciones/${encodeURIComponent(seccionId)}/alumnos`);
  }

  actualizar(seccionId: string, patch: { codigo?: string; horario?: string }): Promise<SeccionResumen> {
    return peticion(this.config, "PUT", `/secciones/${encodeURIComponent(seccionId)}`, patch);
  }
}

export class HttpContentAdapter implements ContentPort {
  private readonly config: HttpConfig;

  constructor(config: HttpConfig) {
    this.config = config;
  }

  listWeeks(seccionId: string): Promise<Week[]> {
    const query = seccionId
      ? `?seccionId=${encodeURIComponent(seccionId)}`
      : "";
    return peticion<Week[]>(this.config, "GET", `/semanas${query}`);
  }

  getClass(classId: string, seccionId?: string): Promise<CourseClass | null> {
    const query = seccionId ? `?seccionId=${encodeURIComponent(seccionId)}` : "";
    return peticion<CourseClass | null>(
      this.config,
      "GET",
      `/clases/${encodeURIComponent(classId)}${query}`,
      undefined,
      { nuloEn404: true },
    );
  }

  updateClassSection(
    classId: string,
    sectionId: string,
    patch: { titulo?: string; resumen?: string; cuerpo?: string },
  ): Promise<ClassSection> {
    return peticion<ClassSection>(
      this.config,
      "PUT",
      `/clases/${encodeURIComponent(classId)}/materiales/${encodeURIComponent(sectionId)}`,
      patch,
    );
  }

  crearMaterial(
    claseId: string,
    seccionId: string,
    input: { titulo: string; resumen?: string; cuerpo: string },
  ): Promise<ClassSection> {
    return peticion<ClassSection>(
      this.config,
      "POST",
      `/clases/${encodeURIComponent(claseId)}/materiales?seccionId=${encodeURIComponent(seccionId)}`,
      input,
    );
  }

  eliminarMaterial(claseId: string, materialId: string): Promise<void> {
    return peticion<void>(
      this.config,
      "DELETE",
      `/clases/${encodeURIComponent(claseId)}/materiales/${encodeURIComponent(materialId)}`,
    );
  }
}

export class HttpTutorAdapter implements TutorRagPort {
  private readonly config: HttpConfig;

  constructor(config: HttpConfig) {
    this.config = config;
  }

  ask(
    pregunta: string,
    contexto: { seccionId: string; classId?: string },
    modo: AppMode,
  ): Promise<TutorAnswer> {
    return peticion<TutorAnswer>(this.config, "POST", "/tutor/ask", {
      pregunta,
      ...(contexto.seccionId ? { seccionId: contexto.seccionId } : {}),
      ...(contexto.classId ? { classId: contexto.classId } : {}),
      modo,
    });
  }
}

export class HttpRunnerAdapter implements PseudocodeRunnerPort {
  private readonly config: HttpConfig;

  constructor(config: HttpConfig) {
    this.config = config;
  }
  run(codigo: string, entradas: string[]): Promise<RunResult> {
    return peticion<RunResult>(this.config, "POST", "/runner/run", {
      codigo,
      entradas,
    });
  }
}

export class HttpAssignmentAdapter implements AssignmentPort {
  readonly config: HttpConfig;

  constructor(config: HttpConfig) {
    this.config = config;
  }

  listForAlumno(_alumnoId: string, seccionId?: string): Promise<Assignment[]> {
    return this.listar(seccionId);
  }

  listForDocente(_docenteId: string, seccionId?: string): Promise<Assignment[]> {
    return this.listar(seccionId);
  }

  private listar(seccionId?: string): Promise<Assignment[]> {
    const query = seccionId ? `?seccionId=${encodeURIComponent(seccionId)}` : "";
    return peticion(this.config, "GET", `/actividades${query}`);
  }

  create(input: Omit<Assignment, "id">): Promise<Assignment> {
    return peticion(this.config, "POST", "/actividades", input);
  }

  actualizar(id: string, patch: Partial<Omit<Assignment, "id">>): Promise<Assignment> {
    return peticion(this.config, "PUT", `/actividades/${encodeURIComponent(id)}`, patch);
  }

  duplicar(id: string, seccionDestinoId: string): Promise<Assignment> {
    return peticion(this.config, "POST", `/actividades/${encodeURIComponent(id)}/duplicar`, { seccionDestinoId });
  }

  get(id: string): Promise<Assignment | null> {
    return peticion(this.config, "GET", `/actividades/${encodeURIComponent(id)}`, undefined, { nuloEn404: true });
  }

  eliminar(id: string): Promise<void> {
    return peticion(this.config, "DELETE", `/actividades/${encodeURIComponent(id)}`);
  }
}

export class HttpEntregaAdapter implements EntregaPort {
  private readonly config: HttpConfig;

  constructor(config: HttpConfig) {
    this.config = config;
  }

  registrarEntrega(input: {
    assignmentId: string;
    codigo: string;
    incidencias?: IncidenciaEntrada[];
  }): Promise<EntregaResumen> {
    return peticion(this.config, "POST", "/entregas", input);
  }

  listarEntregas(): Promise<EntregaResumen[]> {
    return peticion(this.config, "GET", "/entregas/mias");
  }

  listarEntregasPorSeccion(seccionId: string): Promise<EntregaResumen[]> {
    return peticion(
      this.config,
      "GET",
      `/entregas?seccionId=${encodeURIComponent(seccionId)}`,
    );
  }

  obtenerEntrega(id: string): Promise<EntregaDetalle | null> {
    return peticion(this.config, "GET", `/entregas/${encodeURIComponent(id)}`, undefined, {
      nuloEn404: true,
    });
  }

  calificarEntrega(id: string, nota: NotaEntrada): Promise<EntregaDetalle> {
    return peticion(
      this.config,
      "PUT",
      `/entregas/${encodeURIComponent(id)}/calificacion`,
      nota,
    );
  }
}
