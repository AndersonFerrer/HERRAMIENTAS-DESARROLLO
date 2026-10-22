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
import { useAuth } from "../../app/auth";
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
    desc: "18 semanas por clase y sección + tutor con citas a fuentes.",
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

export default function HomePage() {
  const { user } = useAuth();
  const esDocente = user?.rol === "docente";
  const modos = esDocente ? MODOS_DOCENTE : MODOS_ALUMNO;
  return (
    <div className="home">
      <h1>
        Hola, {user?.nombre?.split(" ")[0]}.{" "}
        {esDocente ? "Tus cursos te esperan." : "Esta es tu semana 03."}
      </h1>
      <p className="algo-meta">
        {esDocente ? "Docente" : "Alumno"} · {user?.seccionIds.join(" · ")}
      </p>
      <p className="home__sub">
        {esDocente
          ? "Administra tus secciones, programa actividades con tiempo límite y califica entregas."
          : "Continúa donde quedaste. El material y las actividades están filtrados por tu sección."}
      </p>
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
