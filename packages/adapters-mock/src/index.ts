import type {
  AlumnoResumen,
  AppMode,
  Assignment,
  AssignmentPort,
  AuthPort,
  ClassSection,
  ContentPort,
  CourseClass,
  DetalleRubrica,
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
  TutorCitation,
  TutorRagPort,
  User,
  VisibilityIncident,
  Week,
} from "@algo/ports";
import { ASSIGNMENTS, SECTIONS, USERS, WEEKS } from "@algo/mock-data";

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const KEY = "algo.session.v1";
const EXTRA_USERS_KEY = "algo.users.v1";

type MockUser = User & { password: string };

function dosDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

/** Fecha máxima de nacimiento: hoy menos 17 años. */
function fechaMaximaNacimiento(): string {
  const hoy = new Date();
  return `${hoy.getFullYear() - 17}-${dosDigitos(hoy.getMonth() + 1)}-${dosDigitos(hoy.getDate())}`;
}

function extraUsers(): MockUser[] {
  try {
    const raw = localStorage.getItem(EXTRA_USERS_KEY);
    return raw ? (JSON.parse(raw) as MockUser[]) : [];
  } catch {
    return [];
  }
}

function saveExtraUsers(users: MockUser[]): void {
  localStorage.setItem(EXTRA_USERS_KEY, JSON.stringify(users));
}

function sessionFor(user: MockUser): Session {
  const { password: _pw, ...publicUser } = user;
  return {
    user: publicUser,
    token: `mock.${user.id}.${Date.now()}`,
    expiraEn: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
  };
}

export class MockAuthAdapter implements AuthPort {
  async login(email: string, password: string): Promise<Session> {
    await delay();
    const normalized = email.trim().toLowerCase();
    const found = [...USERS, ...extraUsers()].find(
      (u) => u.email.toLowerCase() === normalized,
    );
    if (!found || found.password !== password) {
      throw new Error("Correo o contraseña incorrectos. Revisa tus datos UTP.");
    }
    const session = sessionFor(found);
    localStorage.setItem(KEY, JSON.stringify(session));
    return session;
  }

  async register(input: RegistroInput): Promise<Session> {
    await delay();
    const normalized = input.email.trim().toLowerCase();
    const existentes = [...USERS, ...extraUsers()];
    if (existentes.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error("Ese correo ya tiene una cuenta. Inicia sesión.");
    }
    if (input.password.length < 8) {
      throw new Error("La contraseña debe tener al menos 8 caracteres.");
    }
    if (input.fechaNacimiento > fechaMaximaNacimiento()) {
      throw new Error("Debes tener al menos 17 años para crear una cuenta.");
    }
    const nuevo: MockUser = {
      id: `u-alu-${Date.now()}`,
      nombre: input.nombre.trim(),
      email: normalized,
      rol: "alumno",
      seccionIds: [input.seccionId],
      sexo: input.sexo,
      fechaNacimiento: input.fechaNacimiento,
      password: input.password,
    };
    saveExtraUsers([...extraUsers(), nuevo]);
    const session = sessionFor(nuevo);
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

export class MockSeccionAdapter implements SeccionPort {
  async listarSecciones(): Promise<SeccionResumen[]> {
    await delay(150);
    return SECTIONS.map((s) => ({
      id: s.id,
      codigo: s.codigo,
      horario: s.horario,
      docente:
        USERS.find((u) => u.id === s.docenteId)?.nombre ?? "Docente de sección",
    }));
  }

  async listarMias(): Promise<SeccionResumen[]> {
    const user = await new MockAuthAdapter().me();
    return (await this.listarSecciones()).filter((s) => user?.seccionIds.includes(s.id));
  }

  async listarAlumnos(seccionId: string): Promise<AlumnoResumen[]> {
    if (!(await this.listarMias()).some((s) => s.id === seccionId)) {
      throw new Error("No puedes consultar esta sección.");
    }
    return [...USERS, ...extraUsers()]
      .filter((u) => u.rol === "alumno" && u.seccionIds.includes(seccionId))
      .map(({ id, nombre, email }) => ({ id, nombre, email }));
  }

  async actualizar(seccionId: string, patch: { codigo?: string; horario?: string }): Promise<SeccionResumen> {
    const user = await new MockAuthAdapter().me();
    if (user?.rol !== "docente" || !user.seccionIds.includes(seccionId)) {
      throw new Error("No puedes modificar esta sección.");
    }
    const section = SECTIONS.find((s) => s.id === seccionId);
    if (!section) throw new Error("Sección no encontrada.");
    Object.assign(section, patch);
    return (await this.listarSecciones()).find((s) => s.id === seccionId)!;
  }
}

export class MockContentAdapter implements ContentPort {
  private weeks: Week[] = structuredClone(WEEKS);
  private secuencia = 0;

  async listWeeks(_seccionId: string): Promise<Week[]> {
    await delay(200);
    return this.weeks;
  }

  async getClass(classId: string, _seccionId?: string): Promise<CourseClass | null> {
    await delay(200);
    for (const w of this.weeks) {
      const c = w.clases.find((k) => k.id === classId);
      if (c) return c;
    }
    return null;
  }

  async updateClassSection(
    classId: string,
    sectionId: string,
    patch: { titulo?: string; resumen?: string; cuerpo?: string },
  ) {
    await delay(200);
    for (const w of this.weeks) {
      const clase = w.clases.find((k) => k.id === classId);
      const sec = clase?.secciones.find((s) => s.id === sectionId);
      if (sec) {
        if (patch.titulo !== undefined) sec.titulo = patch.titulo;
        if (patch.resumen !== undefined) sec.resumen = patch.resumen;
        if (patch.cuerpo !== undefined) sec.cuerpo = patch.cuerpo;
        return sec;
      }
    }
    throw new Error("Sección de clase no encontrada.");
  }

  async crearMaterial(
    classId: string,
    _seccionId: string,
    input: { titulo: string; resumen?: string; cuerpo: string },
  ): Promise<ClassSection> {
    await delay(200);
    const clase = this.weeks.flatMap((w) => w.clases).find((c) => c.id === classId);
    if (!clase) throw new Error("Clase no encontrada.");
    const bloque: ClassSection = {
      id: `mat-${Date.now()}-${++this.secuencia}`,
      titulo: input.titulo,
      resumen: input.resumen ?? "",
      cuerpo: input.cuerpo,
    };
    clase.secciones.push(bloque);
    return bloque;
  }

  async eliminarMaterial(classId: string, materialId: string): Promise<void> {
    await delay(200);
    const clase = this.weeks.flatMap((w) => w.clases).find((c) => c.id === classId);
    const indice = clase?.secciones.findIndex((s) => s.id === materialId) ?? -1;
    if (!clase || indice < 0) throw new Error("Bloque de material no encontrado.");
    clase.secciones.splice(indice, 1);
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
    const citas: TutorCitation[] = base.map((w) => ({
      tipo: "clase",
      week: w.numero,
      classId: w.clases[0].id,
      seccion: w.clases[0].secciones[0].titulo,
      etiqueta: `S${w.numero}-C1`,
      href: `/estudio/clase/${w.clases[0].id}`,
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
  private creadas: Assignment[] = [];

  private todas(): Assignment[] {
    return [...ASSIGNMENTS, ...this.creadas];
  }

  async listForAlumno(alumnoId: string, seccionId?: string): Promise<Assignment[]> {
    await delay(200);
    const user = USERS.find((u) => u.id === alumnoId);
    if (!user) return [];
    return this.todas().filter(
      (a) => user.seccionIds.includes(a.seccionId) && a.estado !== "borrador" && (!seccionId || a.seccionId === seccionId),
    );
  }

  async listForDocente(docenteId: string, seccionId?: string): Promise<Assignment[]> {
    await delay(200);
    const secciones = USERS.find((u) => u.id === docenteId)?.seccionIds ?? [];
    return this.todas().filter((a) => secciones.includes(a.seccionId) && (!seccionId || a.seccionId === seccionId));
  }

  async create(input: Omit<Assignment, "id">): Promise<Assignment> {
    await delay(200);
    const nueva = { ...input, id: `asg-${Date.now()}` };
    this.creadas.push(nueva);
    return nueva;
  }

  async actualizar(
    id: string,
    patch: Partial<Omit<Assignment, "id">>,
  ): Promise<Assignment> {
    await delay(200);
    const creada = this.creadas.find((a) => a.id === id);
    if (creada) {
      Object.assign(creada, patch);
      return creada;
    }
    const base = ASSIGNMENTS.find((a) => a.id === id);
    if (!base) throw new Error("Actividad no encontrada.");
    Object.assign(base, patch);
    return base;
  }

  async duplicar(id: string, seccionDestinoId: string): Promise<Assignment> {
    await delay(200);
    const origen = this.todas().find((a) => a.id === id);
    if (!origen) throw new Error("Actividad no encontrada.");
    const copia: Assignment = {
      ...structuredClone(origen),
      id: `asg-${Date.now()}`,
      seccionId: seccionDestinoId,
      estado: "borrador",
      titulo: `${origen.titulo} (copia)`,
    };
    this.creadas.push(copia);
    return copia;
  }

  async eliminar(id: string): Promise<void> {
    await delay(200);
    this.creadas = this.creadas.filter((a) => a.id !== id);
    const base = ASSIGNMENTS.findIndex((a) => a.id === id);
    if (base >= 0) ASSIGNMENTS.splice(base, 1);
  }

  async get(id: string): Promise<Assignment | null> {
    return this.todas().find((a) => a.id === id) ?? null;
  }
}

const SUB_KEY = "algo.submissions.v1";
const INC_KEY = "algo.incidents.v1";

interface EntregaLocal {
  id: string;
  assignmentId: string;
  alumnoId: string;
  codigo: string;
  entregadoEn: string;
  notaManual?: number;
  feedback?: string;
  detalleRubrica?: DetalleRubrica[];
}

function leerLista<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Entregas, notas e incidencias en modo local.
 * Conserva las claves `algo.submissions.v1` / `algo.incidents.v1` que ya usaba
 * la app, para no perder los datos locales de los usuarios.
 */
export class MockEntregaAdapter implements EntregaPort {
  private usuario(): User | null {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      return (JSON.parse(raw) as Session).user;
    } catch {
      return null;
    }
  }

  private usuarios(): MockUser[] {
    return [...USERS, ...extraUsers()];
  }

  private actividad(assignmentId: string): Assignment | undefined {
    return ASSIGNMENTS.find((a) => a.id === assignmentId);
  }

  private incidencias(): VisibilityIncident[] {
    return leerLista<VisibilityIncident>(INC_KEY);
  }

  private resumen(e: EntregaLocal): EntregaResumen {
    const actividad = this.actividad(e.assignmentId);
    const alumno = this.usuarios().find((u) => u.id === e.alumnoId);
    const detalle = e.detalleRubrica ?? [];
    const incidencias = this.incidencias().filter((i) => i.submissionId === e.id);
    const notaRubrica = detalle.length
      ? detalle.reduce((total, criterio) => total + criterio.puntaje, 0)
      : undefined;
    const notaFinal = e.notaManual ?? notaRubrica;
    return {
      id: e.id,
      assignmentId: e.assignmentId,
      assignmentTitulo: actividad?.titulo ?? "Actividad",
      assignmentTipo: actividad?.tipo ?? "tarea",
      seccionId: actividad?.seccionId ?? "",
      alumnoId: e.alumnoId,
      alumnoNombre: alumno?.nombre ?? "Alumno",
      alumnoEmail: alumno?.email ?? "",
      codigo: e.codigo,
      entregadoEn: e.entregadoEn,
      ...(e.notaManual === undefined ? {} : { notaManual: e.notaManual }),
      ...(notaFinal === undefined ? {} : { notaFinal }),
      ...(e.feedback === undefined ? {} : { feedback: e.feedback }),
      ...(detalle.length === 0 ? {} : { detalleRubrica: detalle }),
      calificada: e.notaManual !== undefined || detalle.length > 0,
      incidencias: incidencias.length,
    };
  }

  private detalle(e: EntregaLocal): EntregaDetalle {
    const actividad = this.actividad(e.assignmentId);
    const incidencias = this.incidencias().filter((i) => i.submissionId === e.id);
    const fin = actividad ? new Date(actividad.ventanaFin).getTime() : null;
    return {
      ...this.resumen(e),
      rubrica: actividad?.rubrica ?? [],
      ventanaFin: actividad?.ventanaFin ?? "",
      esTardia: fin !== null && new Date(e.entregadoEn).getTime() > fin,
      incidenciaDetalle: incidencias,
    };
  }

  async registrarEntrega(input: {
    assignmentId: string;
    codigo: string;
    incidencias?: IncidenciaEntrada[];
  }): Promise<EntregaResumen> {
    await delay(250);
    const user = this.usuario();
    if (!user) throw new Error("Inicia sesión para entregar.");
    if (user.rol !== "alumno") throw new Error("Solo un alumno puede entregar.");
    if (!this.actividad(input.assignmentId)) throw new Error("La actividad no existe.");

    const entregas = leerLista<EntregaLocal>(SUB_KEY);
    const previa = entregas.find(
      (e) => e.assignmentId === input.assignmentId && e.alumnoId === user.id,
    );
    if (previa && (previa.notaManual !== undefined || (previa.detalleRubrica ?? []).length > 0)) {
      throw new Error("La entrega ya fue calificada; no admite re-entrega.");
    }

    const registro: EntregaLocal = {
      id: previa?.id ?? `sub-${Date.now()}`,
      assignmentId: input.assignmentId,
      alumnoId: user.id,
      codigo: input.codigo,
      entregadoEn: new Date().toISOString(),
    };
    const indice = entregas.findIndex((e) => e.id === registro.id);
    if (indice >= 0) entregas[indice] = registro;
    else entregas.push(registro);
    localStorage.setItem(SUB_KEY, JSON.stringify(entregas));

    const otras = this.incidencias().filter((i) => i.submissionId !== registro.id);
    const nuevas: VisibilityIncident[] = (input.incidencias ?? []).map((i, n) => ({
      id: `inc-${Date.now()}-${n}`,
      submissionId: registro.id,
      tipo: i.tipo,
      en: i.en,
    }));
    localStorage.setItem(INC_KEY, JSON.stringify([...otras, ...nuevas]));

    return this.resumen(registro);
  }

  async listarEntregas(): Promise<EntregaResumen[]> {
    await delay(150);
    const user = this.usuario();
    if (!user) return [];
    return leerLista<EntregaLocal>(SUB_KEY)
      .filter((e) => e.alumnoId === user.id)
      .sort((a, b) => b.entregadoEn.localeCompare(a.entregadoEn))
      .map((e) => this.resumen(e));
  }

  async listarEntregasPorSeccion(seccionId: string): Promise<EntregaResumen[]> {
    await delay(150);
    const user = this.usuario();
    if (!user || user.rol !== "docente") {
      throw new Error("Solo el docente ve las entregas de su sección.");
    }
    if (!user.seccionIds.includes(seccionId)) {
      throw new Error("No tienes acceso a esa sección.");
    }
    return leerLista<EntregaLocal>(SUB_KEY)
      .filter((e) => this.actividad(e.assignmentId)?.seccionId === seccionId)
      .sort((a, b) => b.entregadoEn.localeCompare(a.entregadoEn))
      .map((e) => this.resumen(e));
  }

  async obtenerEntrega(id: string): Promise<EntregaDetalle | null> {
    await delay(150);
    const user = this.usuario();
    if (!user) return null;
    const entrega = leerLista<EntregaLocal>(SUB_KEY).find((e) => e.id === id);
    if (!entrega) return null;
    const actividad = this.actividad(entrega.assignmentId);
    if (!actividad) return null;
    const esDocente =
      user.rol === "docente" && user.seccionIds.includes(actividad.seccionId);
    if (!esDocente && user.id !== entrega.alumnoId) {
      throw new Error("No tienes acceso a esa entrega.");
    }
    return this.detalle(entrega);
  }

  async calificarEntrega(id: string, nota: NotaEntrada): Promise<EntregaDetalle> {
    await delay(250);
    const user = this.usuario();
    if (!user || user.rol !== "docente") {
      throw new Error("Solo el docente califica.");
    }
    const entregas = leerLista<EntregaLocal>(SUB_KEY);
    const indice = entregas.findIndex((e) => e.id === id);
    if (indice < 0) throw new Error("La entrega no existe.");
    const actividad = this.actividad(entregas[indice].assignmentId);
    if (!actividad || !user.seccionIds.includes(actividad.seccionId)) {
      throw new Error("No tienes acceso a esa sección.");
    }

    const criterios = actividad.rubrica ?? [];
    if (criterios.length > 0) {
      const detalle = nota.detalleRubrica ?? [];
      const completa = criterios.every((criterio) =>
        detalle.some((fila) => fila.criterioId === criterio.id),
      );
      if (!completa || detalle.length !== criterios.length) {
        throw new Error("Debes calificar todos los criterios de la rúbrica.");
      }
      const filas: DetalleRubrica[] = criterios.map((criterio) => {
        const fila = detalle.find((d) => d.criterioId === criterio.id)!;
        if (!Number.isFinite(fila.puntaje) || fila.puntaje < 0 || fila.puntaje > criterio.maxPuntos) {
          throw new Error(
            `El puntaje de "${criterio.nombre}" debe estar entre 0 y ${criterio.maxPuntos}.`,
          );
        }
        return {
          criterioId: criterio.id,
          nombre: criterio.nombre,
          puntaje: fila.puntaje,
          max: criterio.maxPuntos,
        };
      });
      entregas[indice] = {
        id: entregas[indice].id,
        assignmentId: entregas[indice].assignmentId,
        alumnoId: entregas[indice].alumnoId,
        codigo: entregas[indice].codigo,
        entregadoEn: entregas[indice].entregadoEn,
        ...(nota.feedback === undefined ? {} : { feedback: nota.feedback }),
        detalleRubrica: filas,
      };
    } else {
      const valor = nota.notaManual;
      if (valor === undefined || !Number.isFinite(valor) || valor < 0 || valor > 20) {
        throw new Error("La nota debe estar entre 0 y 20.");
      }
      entregas[indice] = {
        id: entregas[indice].id,
        assignmentId: entregas[indice].assignmentId,
        alumnoId: entregas[indice].alumnoId,
        codigo: entregas[indice].codigo,
        entregadoEn: entregas[indice].entregadoEn,
        notaManual: valor,
        ...(nota.feedback === undefined ? {} : { feedback: nota.feedback }),
      };
    }
    localStorage.setItem(SUB_KEY, JSON.stringify(entregas));
    return this.detalle(entregas[indice]);
  }
}

export const mockSessionKey = KEY;
