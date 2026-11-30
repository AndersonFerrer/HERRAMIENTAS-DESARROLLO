import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus } from "lucide-react";
import type { Assignment, EntregaResumen } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";

/** Fecha corta para tablas: "30 nov, 19:04". */
function fechaCorta(iso: string): string {
  const fecha = new Date(iso);
  return `${fecha.toLocaleDateString("es-PE", { day: "2-digit", month: "short" })}, ${fecha.toLocaleTimeString(
    "es-PE",
    { hour: "2-digit", minute: "2-digit" },
  )}`;
}

function soloFecha(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", { day: "2-digit", month: "short" });
}

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { assignments, secciones, entregas } = useServices();
  const { section, sectionId } = useTeacherSection();
  const [alumnos, setAlumnos] = useState(0);
  const [actividades, setActividades] = useState<Assignment[]>([]);
  const [cola, setCola] = useState<EntregaResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError(null);
    Promise.all([
      assignments.listForDocente(user?.id ?? "", sectionId),
      secciones.listarAlumnos(sectionId),
      entregas.listarEntregasPorSeccion(sectionId),
    ])
      .then(([todas, matricula, calificadas]) => {
        if (!vigente) return;
        setActividades(todas.filter((actividad) => actividad.seccionId === sectionId));
        setAlumnos(matricula.length);
        setCola(calificadas);
      })
      .catch((causa) => {
        if (!vigente) return;
        setError(
          causa instanceof Error ? causa.message : "No se pudo cargar el panel de la sección.",
        );
      })
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [assignments, secciones, entregas, sectionId, user?.id]);

  const publicadas = actividades.filter((actividad) => actividad.estado === "publicada");
  const porCalificar = cola.filter((entrega) => !entrega.calificada);
  const calificadas = cola.filter((entrega) => entrega.notaFinal !== undefined);
  const promedio = calificadas.length
    ? calificadas.reduce((total, entrega) => total + (entrega.notaFinal ?? 0), 0) / calificadas.length
    : null;
  const proximas = [...actividades]
    .sort((a, b) => a.ventanaFin.localeCompare(b.ventanaFin))
    .slice(0, 3);

  const cifras = [
    { valor: cargando ? "…" : String(alumnos), label: "Alumnos matriculados" },
    { valor: cargando ? "…" : String(publicadas.length), label: "Actividades publicadas" },
    {
      valor: cargando ? "…" : String(porCalificar.length),
      label: "Entregas por calificar",
      alerta: porCalificar.length > 0,
    },
    {
      valor: cargando ? "…" : promedio === null ? "—" : promedio.toFixed(1),
      label: "Promedio de la sección",
    },
  ];

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-[2rem] leading-[1.1] font-extrabold tracking-[-0.025em] text-ink">
            Panel
          </h1>
          <p className="mt-2 font-mono text-[0.75rem] text-slate">
            {section?.codigo ?? "Sin sección"} · {section?.horario ?? "—"} ·{" "}
            {user?.nombre ?? "Docente"}
            {porCalificar.length > 0
              ? ` · ${porCalificar.length} ${porCalificar.length === 1 ? "entrega espera" : "entregas esperan"} tu nota`
              : " · sin entregas pendientes"}
          </p>
        </div>
        <Link
          to="/docente/actividades"
          className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-accent-strong px-5 text-sm font-semibold text-white hover:bg-[#1a45c0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Plus size={16} aria-hidden="true" />
          Nueva actividad
        </Link>
      </header>

      {error && (
        <p role="alert" className="border-l-[3px] border-rose bg-rose/5 px-4 py-3 text-sm text-ink">
          {error}
        </p>
      )}

      {/* Una sola pieza con divisores: nunca tres cards iguales en fila. */}
      <section
        aria-label="Cifras de la sección"
        className="grid grid-cols-2 overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)] lg:grid-cols-4"
      >
        {cifras.map((cifra, indice) => (
          <div
            key={cifra.label}
            className={`grid gap-1 px-5 py-4 ${indice % 2 === 1 ? "border-l border-border" : ""} ${
              indice >= 2 ? "border-t border-border lg:border-t-0" : ""
            } ${indice > 0 ? "lg:border-l lg:border-border" : ""}`}
          >
            <span
              className={`font-mono text-[1.9rem] leading-none tracking-[-0.03em] tabular-nums ${
                cifra.alerta ? "text-rose" : "text-ink"
              }`}
            >
              {cifra.valor}
            </span>
            <span className="text-xs text-steel">{cifra.label}</span>
          </div>
        ))}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,0.85fr)]">
        <section
          aria-labelledby="cola-calificacion"
          className="overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]"
        >
          <div className="flex items-baseline justify-between gap-3 px-5 pt-4">
            <h2 id="cola-calificacion" className="m-0 text-[0.95rem] font-bold tracking-[-0.01em] text-ink">
              Cola de calificación
            </h2>
            <Link to="/docente/revisiones" className="font-mono text-[0.7rem] text-accent-strong">
              Ver todas
            </Link>
          </div>

          {cargando ? (
            <div className="grid gap-2 p-5" aria-hidden="true">
              <span className="h-4 w-2/3 rounded bg-canvas" />
              <span className="h-4 w-1/2 rounded bg-canvas" />
              <span className="h-4 w-3/5 rounded bg-canvas" />
            </div>
          ) : porCalificar.length === 0 ? (
            <p className="mx-5 mb-5 mt-3 border-t border-border pt-4 text-sm text-steel">
              Todo calificado en esta sección. Cuando un alumno entregue, aparece acá con su hora y
              sus incidencias.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="mt-2 w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {["Alumno", "Actividad", "Entregado", "Incid.", ""].map((titulo) => (
                      <th
                        key={titulo}
                        scope="col"
                        className="px-5 pb-2 text-left font-mono text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-slate"
                      >
                        {titulo}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {porCalificar.slice(0, 5).map((entrega) => (
                    <tr key={entrega.id} className="hover:bg-[#fbfcfd]">
                      <td className="border-t border-border px-5 py-3">
                        <b className="block text-[0.85rem] font-semibold text-ink">
                          {entrega.alumnoNombre}
                        </b>
                        <span className="font-mono text-[0.7rem] text-slate">{entrega.alumnoEmail}</span>
                      </td>
                      <td className="border-t border-border px-5 py-3 text-ink">
                        {entrega.assignmentTitulo}
                      </td>
                      <td className="border-t border-border px-5 py-3 font-mono text-[0.75rem] tabular-nums text-steel">
                        {fechaCorta(entrega.entregadoEn)}
                      </td>
                      <td className="border-t border-border px-5 py-3">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[0.7rem] ${
                            entrega.incidencias > 0
                              ? "border-[rgba(180,83,9,0.32)] bg-[rgba(217,119,6,0.07)] text-amber-strong"
                              : "border-border text-steel"
                          }`}
                        >
                          {entrega.incidencias}
                        </span>
                      </td>
                      <td className="border-t border-border px-5 py-3">
                        <Link
                          to={`/docente/revision/${entrega.assignmentId}`}
                          className="text-xs font-semibold text-accent-strong underline underline-offset-4"
                        >
                          Calificar
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          aria-labelledby="esta-semana"
          className="rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]"
        >
          <div className="flex items-baseline justify-between gap-3 px-5 pt-4">
            <h2 id="esta-semana" className="m-0 text-[0.95rem] font-bold tracking-[-0.01em] text-ink">
              Esta semana
            </h2>
            <Link to="/docente/actividades" className="font-mono text-[0.7rem] text-accent-strong">
              Actividades
            </Link>
          </div>

          <ul className="m-0 mt-3 grid list-none gap-3.5 p-5 pt-0">
            {cargando ? (
              <li className="text-sm text-steel">Cargando…</li>
            ) : proximas.length === 0 ? (
              <li className="text-sm text-steel">
                Sin actividades en esta sección.{" "}
                <Link to="/docente/actividades" className="text-accent-strong underline underline-offset-4">
                  Programa la primera
                </Link>
                .
              </li>
            ) : (
              proximas.map((actividad) => {
                const vencida = new Date(actividad.ventanaFin).getTime() < Date.now();
                return (
                  <li key={actividad.id} className="grid grid-cols-[64px_minmax(0,1fr)] items-start gap-3">
                    <span className="pt-0.5 font-mono text-[0.7rem] text-slate">
                      {soloFecha(actividad.ventanaFin)}
                    </span>
                    <span>
                      <b
                        className={`block text-[0.85rem] font-semibold ${
                          vencida ? "text-rose" : "text-ink"
                        }`}
                      >
                        {actividad.titulo}
                        {vencida ? " — vencida" : ""}
                      </b>
                      <span className="text-xs text-steel">
                        {actividad.estado} · {actividad.tipo}
                        {actividad.duracionMin ? ` · ${actividad.duracionMin} min en sala` : ""}
                      </span>
                    </span>
                  </li>
                );
              })
            )}
          </ul>

          <p className="mx-5 mb-5 border-t border-border pt-3 text-xs leading-relaxed text-slate">
            {actividades.filter((actividad) => actividad.estado === "borrador").length > 0
              ? `${actividades.filter((actividad) => actividad.estado === "borrador").length} en borrador: nadie las ve todavía.`
              : "Sin borradores en esta sección."}{" "}
            <Link to="/docente/secciones" className="inline-flex items-center gap-1 text-accent-strong">
              Ver sección <ArrowRight size={12} aria-hidden="true" />
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
