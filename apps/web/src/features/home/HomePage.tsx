import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  PenLine,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@algo/ui";
import type { Assignment, AssignmentType } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import "./HomePage.css";

interface Modo {
  to: string;
  nombre: string;
  desc: string;
  icon: LucideIcon;
}

const MODOS_ALUMNO: Modo[] = [
  {
    to: "/estudio",
    nombre: "Estudio",
    desc: "Semanas por clase y sección + tutor con citas a fuentes.",
    icon: BookOpen,
  },
  {
    to: "/practica",
    nombre: "Práctica",
    desc: "Ejercicios libres y editor PSeInt con retroalimentación.",
    icon: PenLine,
  },
  {
    to: "/evaluacion",
    nombre: "Evaluación",
    desc: "Sin tutor. Entrega registrada y nota manual del docente.",
    icon: ClipboardCheck,
  },
];

const MODOS_DOCENTE: Modo[] = [
  {
    to: "/docente/secciones",
    nombre: "Secciones",
    desc: "Tus grupos, horarios y material por semana con edición.",
    icon: Users,
  },
  {
    to: "/docente/actividades",
    nombre: "Actividades",
    desc: "Programa prácticas, tareas y exámenes con tiempo máximo.",
    icon: CalendarPlus,
  },
  {
    to: "/docente/revisiones",
    nombre: "Revisión",
    desc: "Entregas pendientes, notas manuales e incidencias.",
    icon: ClipboardList,
  },
];

const TIPO: Record<AssignmentType, string> = {
  practica: "Práctica",
  tarea: "Tarea",
  examen: "Examen",
};

/** Fecha y hora cortas para listas densas: "03 mar, 23:59", igual que evaluación y entregas. */
function fechaHora(iso: string): string {
  const fecha = new Date(iso);
  return `${fecha.toLocaleDateString("es-PE", { day: "2-digit", month: "short" })}, ${fecha.toLocaleTimeString(
    "es-PE",
    { hour: "2-digit", minute: "2-digit" },
  )}`;
}

/**
 * Lo que de verdad viene: la actividad publicada cuya ventana todavía no cierra
 * y que cierra antes. Una actividad cerrada por el docente ya no es trabajo pendiente.
 */
function siguienteActividad(actividades: Assignment[], ahora: number): Assignment | null {
  return (
    actividades
      .filter(
        (actividad) =>
          actividad.estado === "publicada" &&
          new Date(actividad.ventanaFin).getTime() >= ahora,
      )
      .sort((a, b) => new Date(a.ventanaFin).getTime() - new Date(b.ventanaFin).getTime())[0] ??
    null
  );
}

/** La ventana que importa para decidir si entrar ahora o esperar. */
function ventana(actividad: Assignment, ahora: number): string {
  return new Date(actividad.ventanaInicio).getTime() > ahora
    ? `abre el ${fechaHora(actividad.ventanaInicio)}`
    : `cierra el ${fechaHora(actividad.ventanaFin)}`;
}

/** La práctica se resuelve en el editor; tareas y exámenes, en la sala de evaluación. */
function rutaActividad(actividad: Assignment): string {
  return actividad.tipo === "practica"
    ? `/practica/${actividad.id}`
    : `/evaluacion/${actividad.id}`;
}

interface Agenda {
  siguiente: Assignment | null;
  esperandoNota: number;
}

export default function HomePage() {
  const { user } = useAuth();
  const { assignments, entregas } = useServices();
  const esDocente = user?.rol === "docente";
  const modos = esDocente ? MODOS_DOCENTE : MODOS_ALUMNO;
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [errorAgenda, setErrorAgenda] = useState<string | null>(null);

  useEffect(() => {
    // El docente no tiene port de entregas de alumno: su panel ya muestra la cola real.
    if (esDocente || !user) return;
    let vivo = true;
    Promise.all([assignments.listForAlumno(user.id), entregas.listarEntregas()])
      .then(([actividades, misEntregas]) => {
        if (!vivo) return;
        setAgenda({
          siguiente: siguienteActividad(actividades, Date.now()),
          esperandoNota: misEntregas.filter((entrega) => !entrega.calificada).length,
        });
      })
      .catch((causa: unknown) => {
        if (!vivo) return;
        setErrorAgenda(
          causa instanceof Error ? causa.message : "No pudimos cargar tus actividades.",
        );
      });
    return () => {
      vivo = false;
    };
  }, [assignments, entregas, esDocente, user?.id]);

  return (
    <div className="home">
      <h1>
        Hola, {user?.nombre?.split(" ")[0]}.{esDocente ? " Tus cursos te esperan." : ""}
      </h1>
      <p className="algo-meta">
        {esDocente ? "Docente" : "Alumno"} · {user?.seccionIds.join(" · ")}
      </p>
      <p className="home__sub">
        {esDocente
          ? "Administra tus secciones, programa actividades con tiempo límite y califica entregas."
          : "Continúa donde quedaste. El material y las actividades están filtrados por tu sección."}
      </p>

      {!esDocente && (
        <div className="mt-3 grid gap-1 font-mono text-[0.78rem] text-slate">
          {errorAgenda ? (
            <p role="alert" className="m-0 border-l-[3px] border-rose pl-3 text-ink">
              {errorAgenda}
            </p>
          ) : !agenda ? (
            <p className="m-0">Cargando tus actividades…</p>
          ) : (
            <>
              <p className="m-0">
                {agenda.siguiente ? (
                  <>
                    Lo próximo:{" "}
                    <Link
                      to={rutaActividad(agenda.siguiente)}
                      className="font-semibold text-accent-strong"
                    >
                      {agenda.siguiente.titulo}
                    </Link>{" "}
                    · {TIPO[agenda.siguiente.tipo]} · {ventana(agenda.siguiente, Date.now())}
                  </>
                ) : (
                  "No tienes actividades próximas."
                )}
              </p>
              <p className="m-0">
                {agenda.esperandoNota === 0
                  ? "No tienes entregas esperando nota."
                  : `Tienes ${agenda.esperandoNota} ${
                      agenda.esperandoNota === 1 ? "entrega esperando" : "entregas esperando"
                    } nota.`}
              </p>
            </>
          )}
        </div>
      )}

      <div className="home__grid">
        {modos.map((m) => (
          <Card key={m.to} className="home__card">
            <span className="home__icon" aria-hidden="true">
              <m.icon size={20} />
            </span>
            <h2>{m.nombre}</h2>
            <p>{m.desc}</p>
            <Link to={m.to} className="link-icon">
              Entrar <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
