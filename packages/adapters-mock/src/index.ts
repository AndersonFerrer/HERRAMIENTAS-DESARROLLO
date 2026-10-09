import type {
  AppMode,
  Assignment,
  AssignmentPort,
  AuthPort,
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
import { ASSIGNMENTS, USERS, WEEKS } from "@algo/mock-data";

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const KEY = "algo.session.v1";

export class MockAuthAdapter implements AuthPort {
  async login(email: string, password: string): Promise<Session> {
    await delay();
    const found = USERS.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!found || found.password !== password) {
      throw new Error("Correo o contraseña incorrectos. Revisa tus datos UTP.");
    }
    const { password: _pw, ...user }: User & { password?: string } = found;
    const session: Session = {
      user,
      token: `mock.${user.id}.${Date.now()}`,
      expiraEn: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
    };
    localStorage.setItem(KEY, JSON.stringify(session));
    return session;
  }

  async logout(): Promise<void> {
    localStorage.removeItem(KEY);
  }

  async me(): Promise<User | null> {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      return (JSON.parse(raw) as Session).user;
    } catch {
      return null;
    }
  }
}

export class MockContentAdapter implements ContentPort {
  async listWeeks(_seccionId: string): Promise<Week[]> {
    await delay(200);
    return WEEKS;
  }

  async getClass(classId: string): Promise<CourseClass | null> {
    await delay(200);
    for (const w of WEEKS) {
      const c = w.clases.find((k) => k.id === classId);
      if (c) return c;
    }
    return null;
  }
}

export class MockTutorAdapter implements TutorRagPort {
  async ask(
    pregunta: string,
    contexto: { seccionId: string; classId?: string },
    modo: AppMode,
  ): Promise<TutorAnswer> {
    await delay(500);
    if (modo === "evaluacion") {
      throw new Error(
        "El tutor está deshabilitado durante la evaluación. Continúa con el editor.",
      );
    }
    const q = pregunta.toLowerCase();
    const hits: Week[] = WEEKS.filter((w) =>
      q
        .split(/\s+/)
        .filter((t) => t.length > 3)
        .some(
          (t) =>
            w.titulo.toLowerCase().includes(t) ||
            w.clases.some((c) => c.titulo.toLowerCase().includes(t)),
        ),
    ).slice(0, 2);
    const base = hits.length > 0 ? hits : WEEKS.slice(0, 2);
    const citas = base.map((w) => ({
      week: w.numero,
      classId: w.clases[0].id,
      seccion: w.clases[0].secciones[0].titulo,
      etiqueta: `S${w.numero}-C1`,
    }));
    void contexto;
    return {
      respuesta: `Según el material autorizado, empieza por entradas-proceso-salidas y luego tradúcelo al perfil PSeInt del curso (Escribir/Leer/Si/Mientras/Para). Practica el ejemplo de la semana ${base[0].numero} en el editor y verifica salidas antes de avanzar.`,
      citas,
    };
  }
}

function extraerCadenas(linea: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(linea)) !== null) out.push(m[1]);
  return out;
}

export class MockRunnerAdapter implements PseudocodeRunnerPort {
  async run(codigo: string, entradas: string[]): Promise<RunResult> {
    await delay(250);
    const salidas: string[] = [];
    const errores: string[] = [];
    const lineas = codigo.split("\n");
    const cola = [...entradas];
    let dentro = false;

    lineas.forEach((raw, idx) => {
      const n = idx + 1;
      const linea = raw.trim();
      if (!linea || linea.startsWith("//")) return;
      const low = linea.toLowerCase();
      if (low.startsWith("algoritmo")) {
        dentro = true;
        return;
      }
      if (low.startsWith("finalgoritmo")) {
        dentro = false;
        return;
      }
      if (!dentro) {
        errores.push(`Línea ${n}: el código debe ir entre Algoritmo y FinAlgoritmo.`);
        return;
      }
      if (low.startsWith("escribir")) {
        const partes = extraerCadenas(linea);
        salidas.push(partes.length > 0 ? partes.join(" ") : linea.slice(8).trim());
        return;
      }
      if (low.startsWith("leer")) {
        const variable = linea.slice(4).trim();
        if (!variable) {
          errores.push(`Línea ${n}: Leer necesita una variable. Ej: Leer nota.`);
          return;
        }
        const valor = cola.shift();
        if (valor === undefined) {
          errores.push(
            `Línea ${n}: falta una entrada para Leer ${variable}. Agrega valores en Entradas.`,
          );
        } else {
          salidas.push(`[entrada ${variable} = ${valor}]`);
        }
        return;
      }
      if (
        low.startsWith("si ") ||
        low.startsWith("mientras ") ||
        low.startsWith("para ") ||
        low.startsWith("sino") ||
        low.startsWith("finsi") ||
        low.startsWith("finmientras") ||
        low.startsWith("finpara")
      ) {
        return;
      }
      errores.push(
        `Línea ${n}: instrucción no soportada en el subset piloto. Usa Escribir, Leer, Si, Mientras o Para.`,
      );
    });

    if (!/algoritmo/i.test(codigo) || !/finalgoritmo/i.test(codigo)) {
      errores.push("El programa debe iniciar con Algoritmo y cerrar con FinAlgoritmo.");
    }
    return { salidas, errores, exitCode: errores.length > 0 ? 1 : 0 };
  }
}

export class MockAssignmentAdapter implements AssignmentPort {
  async listForAlumno(alumnoId: string): Promise<Assignment[]> {
    await delay(200);
    const user = USERS.find((u) => u.id === alumnoId);
    if (!user) return [];
    return ASSIGNMENTS.filter((a) => user.seccionIds.includes(a.seccionId));
  }

  async listForDocente(docenteId: string): Promise<Assignment[]> {
    await delay(200);
    const secciones = USERS.find((u) => u.id === docenteId)?.seccionIds ?? [];
    return ASSIGNMENTS.filter((a) => secciones.includes(a.seccionId));
  }

  async create(input: Omit<Assignment, "id">): Promise<Assignment> {
    await delay(200);
    return { ...input, id: `asg-${Date.now()}` };
  }

  async get(id: string): Promise<Assignment | null> {
    return ASSIGNMENTS.find((a) => a.id === id) ?? null;
  }
}

export const mockSessionKey = KEY;
