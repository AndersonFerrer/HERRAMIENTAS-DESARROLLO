import { NavLink, Navigate, Outlet, useNavigate } from "react-router-dom";
import {
  BookOpen,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  Home,
  Inbox,
  LayoutDashboard,
  PenLine,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@algo/ui";
import { useAuth } from "./auth";
import { TeacherSectionContent, TeacherSectionProvider, TeacherSectionSelector } from "./teacher-section";
import "./shell.css";

export function RequiereSesion() {
  const { user, listo } = useAuth();
  if (!listo) return <p className="shell__cargando">Cargando sesión…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function RequiereDocente() {
  const { user, listo } = useAuth();
  if (!listo) return <p className="shell__cargando">Cargando sesión…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.rol !== "docente") return <Navigate to="/inicio" replace />;
  return <Outlet />;
}

export function RequiereAlumno() {
  const { user, listo } = useAuth();
  if (!listo) return <p className="shell__cargando">Cargando sesión…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.rol !== "alumno") return <Navigate to="/docente" replace />;
  return <Outlet />;
}

const NAV_ALUMNO: Array<{ to: string; label: string; icon: LucideIcon }> = [
  { to: "/inicio", label: "Inicio", icon: Home },
  { to: "/estudio", label: "Estudio", icon: BookOpen },
  { to: "/practica", label: "Práctica", icon: PenLine },
  { to: "/evaluacion", label: "Evaluación", icon: ClipboardCheck },
  { to: "/entregas", label: "Entregas", icon: Inbox },
];

const NAV_DOCENTE: Array<{ to: string; label: string; icon: LucideIcon }> = [
  { to: "/docente", label: "Panel", icon: LayoutDashboard },
  { to: "/docente/secciones", label: "Secciones", icon: Users },
  { to: "/docente/actividades", label: "Actividades", icon: CalendarPlus },
  { to: "/docente/revisiones", label: "Revisión", icon: ClipboardList },
];

export function Shell() {
  const { user } = useAuth();
  return user?.rol === "docente"
    ? <TeacherSectionProvider key={user.id}><ShellLayout /></TeacherSectionProvider>
    : <ShellLayout />;
}

function ShellLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function salir() {
    await logout();
    navigate("/login", { replace: true });
  }

  const esDocente = user?.rol === "docente";
  const nav = esDocente ? NAV_DOCENTE : NAV_ALUMNO;

  return (
    <div className="shell">
      <aside className="shell__side">
        <p className="algo-mono shell__brand">
          ALGO · UTP · {esDocente ? "DOCENTE" : "ALUMNO"}
        </p>
        {esDocente && <TeacherSectionSelector />}
        <nav className="shell__nav" aria-label="Principal">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === "/inicio" || n.to === "/docente"}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <n.icon size={18} aria-hidden="true" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="shell__user">
          <strong>{user?.nombre}</strong>
          <span className="algo-mono">
            {user?.rol} · {user?.seccionIds.join(", ")}
          </span>
          <Button variant="ghost" onClick={salir}>
            Salir
          </Button>
        </div>
      </aside>
      <main className="shell__main">
        {esDocente ? <TeacherSectionContent><Outlet /></TeacherSectionContent> : <Outlet />}
      </main>
    </div>
  );
}
