import type {
  Assignment,
  AssignmentPort,
  AuthPort,
  ClassSection,
  ContentPort,
  CourseClass,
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

function notReady(origen: string): Error {
  return new Error(
    `[adapters-http] ${origen} aún no está conectado al backend. Mantén el adapter mock.`,
  );
}

export interface HttpConfig {
  baseUrl: string;
  getToken?: () => string | null;
}

interface ErrorApi {
  error?: { codigo?: string; mensaje?: string };
}

async function peticion<T>(
  config: HttpConfig,
  metodo: "GET" | "POST" | "PUT",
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

  getClass(classId: string): Promise<CourseClass | null> {
    return peticion<CourseClass | null>(
      this.config,
      "GET",
      `/clases/${encodeURIComponent(classId)}`,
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
}

export class HttpTutorAdapter implements TutorRagPort {
  private readonly config: HttpConfig;

  constructor(config: HttpConfig) {
    this.config = config;
  }
  async ask(): Promise<TutorAnswer> {
    throw notReady(`POST ${this.config.baseUrl}/tutor/ask`);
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
  async listForAlumno(_id: string): Promise<Assignment[]> {
    throw notReady("listForAlumno");
  }
  async listForDocente(_id: string): Promise<Assignment[]> {
    throw notReady("listForDocente");
  }
  async create(_i: Omit<Assignment, "id">): Promise<Assignment> {
    throw notReady("create");
  }
  async actualizar(): Promise<Assignment> {
    throw notReady("actualizar");
  }
  async duplicar(): Promise<Assignment> {
    throw notReady("duplicar");
  }
  async get(_id: string): Promise<Assignment | null> {
    throw notReady("get");
  }
  async eliminar(_id: string): Promise<void> {
    throw notReady("eliminar");
  }
}
