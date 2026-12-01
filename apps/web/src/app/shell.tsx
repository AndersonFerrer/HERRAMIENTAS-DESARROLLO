import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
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
import TutorDock from "../features/tutor/TutorDock";
import { useAuth } from "./auth";
import { useServices } from "./service-context";
import { TeacherSectionContent, TeacherSectionProvider, useTeacherSection } from "./teacher-section";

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

/** Ruta → etiqueta de la sección actual, para el contexto de la barra superior. */
function etiquetaActual(nav: Array<{ to: string; label: string }>, pathname: string): string {
  const porEspecificidad = [...nav].sort((a, b) => b.to.length - a.to.length);
  const encontrada = porEspecificidad.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  return encontrada?.label ?? "";
}

/**
 * La sala de examen es el único sitio sin tutor: `POST /tutor/ask` no admite
 * `modo: "evaluacion"` y el propio port lo rechaza. `/evaluacion` sí lo lleva.
 */
/**
 * Rutas donde el panel acoplado no se monta: en la sala de examen el tutor está
 * deshabilitado, y en el lector de estudio y en el editor de práctica ya hay un
 * tutor contextual — dos entradas para lo mismo confunden.
 */
function sinTutorAcoplado(pathname: string): boolean {
  return (
    /^\/evaluacion\/[^/]+\/?$/.test(pathname) ||
    /^\/estudio\/clase\/[^/]+\/?$/.test(pathname) ||
    /^\/practica\/[^/]+\/?$/.test(pathname)
  );
}

function iniciales(nombre: string | undefined): string {
  if (!nombre) return "··";
  const palabras = nombre.replace(/^(Prof\.?|Dr\.?|Mg\.?)\s+/i, "").split(/\s+/).filter(Boolean);
  return (palabras[0]?.[0] ?? "").concat(palabras[1]?.[0] ?? "").toUpperCase() || "··";
}

export function RequiereSesion() {
  const { user, listo } = useAuth();
  if (!listo) return <p className="p-8 text-steel">Cargando sesión…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function RequiereDocente() {
  const { user, listo } = useAuth();
  if (!listo) return <p className="p-8 text-steel">Cargando sesión…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.rol !== "docente") return <Navigate to="/inicio" replace />;
  return <Outlet />;
}

export function RequiereAlumno() {
  const { user, listo } = useAuth();
  if (!listo) return <p className="p-8 text-steel">Cargando sesión…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.rol !== "alumno") return <Navigate to="/docente" replace />;
  return <Outlet />;
}

export function Shell() {
  const { user } = useAuth();
  return user?.rol === "docente" ? (
    <TeacherSectionProvider key={user.id}>
      <ShellLayout />
    </TeacherSectionProvider>
  ) : (
    <ShellLayout />
  );
}

/** Selector de sección activa: pastillas, no desplegable (la sección manda en todo el panel). */
function SectionSwitch() {
  const { sections, sectionId, loading, selectSection } = useTeacherSection();
  if (loading) return <span className="font-mono text-[0.7rem] text-slate">Cargando secciones…</span>;
  if (sections.length === 0) return null;
  return (
    <div
      role="group"
      aria-label="Sección activa"
      className="flex shrink-0 gap-0.5 rounded-[10px] border border-border bg-canvas p-[3px]"
    >
      {sections.map((seccion) => (
        <button
          key={seccion.id}
          type="button"
          aria-pressed={seccion.id === sectionId}
          onClick={() => selectSection(seccion.id)}
          className="min-h-[30px] rounded-[7px] px-2.5 font-mono text-xs text-steel transition-colors duration-150 [&[aria-pressed=true]]:bg-surface [&[aria-pressed=true]]:font-bold [&[aria-pressed=true]]:text-ink [&[aria-pressed=true]]:shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
        >
          {seccion.codigo}
        </button>
      ))}
    </div>
  );
}

function ShellLayout() {
  const { user, logout } = useAuth();
  const { backend } = useServices();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const esDocente = user?.rol === "docente";
  const esDemo = backend === "mock";
  const nav = esDocente ? NAV_DOCENTE : NAV_ALUMNO;
  const actual = etiquetaActual(nav, pathname);
  const conTutor = user?.rol === "alumno" && !sinTutorAcoplado(pathname);

  async function salir() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      {/* Rail de iconos: 72px en escritorio, oculto en móvil. */}
      <aside
        className="fixed inset-y-0 left-0 z-20 hidden w-[72px] flex-col items-center gap-4 border-r border-border bg-surface py-4 md:flex"
        aria-label="Navegación principal"
      >
        <span
          className="grid size-9 place-items-center rounded-[10px] bg-accent-strong font-mono text-xs font-bold text-white"
          aria-hidden="true"
        >
          A
        </span>

        <nav
          className="grid w-full justify-items-center gap-1.5"
          aria-label={esDocente ? "Panel docente" : "Panel del alumno"}
        >
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/inicio" || item.to === "/docente"}
              className="group relative grid size-11 place-items-center rounded-xl text-steel transition-colors duration-150 hover:bg-canvas hover:text-ink [&[aria-current=page]]:bg-accent-soft [&[aria-current=page]]:text-accent-strong"
            >
              <item.icon size={19} aria-hidden="true" />
              <span className="pointer-events-none absolute left-[54px] whitespace-nowrap rounded-md bg-ink px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                {item.label}
              </span>
            </NavLink>
          ))}
        </nav>

        <span
          className="mt-auto grid size-9 place-items-center rounded-full border border-border bg-canvas font-mono text-[11px] text-steel"
          aria-hidden="true"
        >
          {iniciales(user?.nombre)}
        </span>
      </aside>

      {/* En xl el panel del tutor es una columna más: se abre a la derecha y empuja el contenido. */}
      <div className="md:pl-[72px] xl:grid xl:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0 xl:col-start-1 xl:row-start-1">
          <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2.5 md:px-8">
            <div className="flex min-w-0 items-center gap-3">
              {esDocente && <SectionSwitch />}
              <span className="truncate font-mono text-[0.7rem] text-slate">
                {esDocente ? "Docente" : "Alumno"}
                {actual ? ` / ${actual}` : ""}
              </span>
              {esDemo && (
                <span className="shrink-0 rounded-full border border-amber-strong/30 bg-amber-strong/5 px-2 py-0.5 font-mono text-[0.6rem] tracking-[0.06em] whitespace-nowrap text-amber-strong uppercase">
                  Datos de ejemplo locales
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {esDocente && (
                <Link
                  to="/docente/actividades"
                  className="hidden min-h-[38px] items-center rounded-[9px] bg-accent-strong px-3.5 text-xs font-semibold text-white hover:bg-[#1a45c0] sm:inline-flex"
                >
                  Nueva actividad
                </Link>
              )}
              <details className="relative">
                <summary
                  className="grid size-9 cursor-pointer list-none place-items-center rounded-full bg-accent-soft font-mono text-[11px] font-bold text-accent-strong [&::-webkit-details-marker]:hidden"
                  aria-label="Cuenta y sesión"
                >
                  {iniciales(user?.nombre)}
                </summary>
                <div className="absolute right-0 z-30 mt-2 w-60 rounded-xl border border-border bg-surface p-3 shadow-[0_16px_32px_-18px_rgba(15,23,42,0.35)]">
                  <b className="block text-[0.8rem] font-semibold text-ink">{user?.nombre}</b>
                  <span className="block font-mono text-[0.68rem] text-slate">
                    {user?.rol} · {user?.email}
                  </span>
                  <button
                    type="button"
                    onClick={salir}
                    className="mt-3 min-h-9 w-full rounded-lg border border-border text-xs font-semibold text-ink hover:bg-canvas"
                  >
                    Salir
                  </button>
                </div>
              </details>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8">
            {esDocente ? (
              <TeacherSectionContent>
                <Outlet />
              </TeacherSectionContent>
            ) : (
              <Outlet />
            )}
          </main>
        </div>

        {conTutor && <TutorDock />}
      </div>

      {/* Móvil: barra inferior de pestañas con los mismos destinos. */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-surface md:hidden"
        aria-label="Navegación principal"
      >
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/inicio" || item.to === "/docente"}
            className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[0.66rem] text-steel [&[aria-current=page]]:font-semibold [&[aria-current=page]]:text-accent-strong"
          >
            <item.icon size={18} aria-hidden="true" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
