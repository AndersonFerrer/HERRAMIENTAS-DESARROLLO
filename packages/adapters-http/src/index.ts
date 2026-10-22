import type {
  Assignment,
  AssignmentPort,
  AuthPort,
  ClassSection,
  ContentPort,
  CourseClass,
  PseudocodeRunnerPort,
  RunResult,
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

export class HttpAuthAdapter implements AuthPort {
  constructor(private config: HttpConfig) {}
  async login(_e: string, _p: string): Promise<Session> {
    throw notReady(`POST ${this.config.baseUrl}/auth/login`);
  }
  async logout(): Promise<void> {
    throw notReady("logout");
  }
  async me(): Promise<User | null> {
    throw notReady("me");
  }
}

export class HttpContentAdapter implements ContentPort {
  constructor(private config: HttpConfig) {}
  async listWeeks(_s: string): Promise<Week[]> {
    throw notReady(`GET ${this.config.baseUrl}/weeks`);
  }
  async getClass(_id: string): Promise<CourseClass | null> {
    throw notReady("getClass");
  }
  async updateClassSection(): Promise<ClassSection> {
    throw notReady("updateClassSection");
  }
}

export class HttpTutorAdapter implements TutorRagPort {
  constructor(private config: HttpConfig) {}
  async ask(): Promise<TutorAnswer> {
    throw notReady(`POST ${this.config.baseUrl}/tutor/ask`);
  }
}

export class HttpRunnerAdapter implements PseudocodeRunnerPort {
  constructor(private config: HttpConfig) {}
  async run(_c: string, _e: string[]): Promise<RunResult> {
    throw notReady(`POST ${this.config.baseUrl}/runner/run`);
  }
}

export class HttpAssignmentAdapter implements AssignmentPort {
  constructor(private config: HttpConfig) {}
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
