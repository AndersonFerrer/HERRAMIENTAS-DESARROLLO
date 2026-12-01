import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Inbox } from "lucide-react";
import type { Assignment } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";

/** Fecha y hora cortas para listas densas: "13 oct 14:00", igual que el panel del docente. */
function fechaHora(iso: string): string {
  const fecha = new Date(iso);
  return `${fecha.toLocaleDateString("es-PE", { day: "2-digit", month: "short" })} ${fecha.toLocaleTimeString(
    "es-PE",
    { hour: "2-digit", minute: "2-digit" },
  )}`;
}

/** El estado guardado manda, pero una ventana vencida nunca se muestra como abierta. */
function estadoVentana(a: Assignment): "abierta" | "cerrada" | "proxima" {
  const ahora = Date.now();
  if (a.estado === "cerrada" || new Date(a.ventanaFin).getTime() < ahora) return "cerrada";
  if (a.estado === "borrador" || new Date(a.ventanaInicio).getTime() > ahora) return "proxima";
  return "abierta";
}

const PILDORA =
  "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[0.62rem] tracking-[0.08em] uppercase";

const ESTADO_PILDORA = {
  abierta: "border-emerald-strong/30 bg-emerald-strong/5 text-emerald-strong",
  cerrada: "border-border bg-canvas text-steel",
  proxima: "border-amber-strong/30 bg-amber-strong/5 text-amber-strong",
} as const;

const ESTADO_TEXTO = { abierta: "Abierta", cerrada: "Cerrada", proxima: "Aún no abre" } as const;

/** El enlace no promete re-entregar cuando la ventana ya no lo permite. */
function textoEnlace(estado: ReturnType<typeof estadoVentana>, entregada: boolean): string {
  if (entregada) return estado === "abierta" ? "Revisar / re-entregar" : "Revisar entrega";
  return estado === "abierta" ? "Entrar a la sala" : "Ver la sala";
}

export default function EvaluationListPage() {
  const { user } = useAuth();
  const { assignments, entregas } = useServices();
  const [items, setItems] = useState<Assignment[] | null>(null);
  const [entregadas, setEntregadas] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    Promise.all([
      assignments.listForAlumno(user?.id ?? ""),
      entregas.listarEntregas().catch(() => []),
    ])
      .then(([all, mias]) => {
        if (!vivo) return;
        setItems(all.filter((a) => a.tipo !== "practica"));
        setEntregadas(new Set(mias.map((entrega) => entrega.assignmentId)));
      })
      .catch((e: unknown) =>
        vivo && setError(e instanceof Error ? e.message : "No se pudo cargar la evaluación."),
      );
    return () => {
      vivo = false;
    };
  }, [assignments, entregas, user?.id]);

  if (error) {
    return (
      <div className="grid max-w-[560px] min-w-0 gap-3 rounded-card border border-border bg-surface p-5 shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]">
        <h1 className="m-0 text-[1.4rem] leading-[1.15] font-extrabold tracking-[-0.025em] text-ink">
          Evaluación
        </h1>
        <p role="alert" className="m-0 border-l-[3px] border-rose pl-3 text-[0.9rem] leading-[1.6] text-ink">
          {error}
        </p>
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-5">
      <header className="grid min-w-0 gap-2">
        <h1 className="m-0 text-[clamp(1.6rem,2.2vw+0.8rem,2.05rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance text-ink">
          Tareas y exámenes
        </h1>
        <p className="m-0 font-mono text-[0.72rem] text-slate">Sin tutor · entrega registrada</p>
        <p className="m-0 max-w-[65ch] text-[0.9rem] leading-[1.65] text-steel">
          En la sala no hay tutor. Cada entrega guarda fecha y hora. Si cambias de pestaña durante un
          examen se registra una incidencia para revisión de tu docente — no descalifica
          automáticamente.
        </p>
      </header>

      {!items ? (
        <div className="grid gap-3" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="grid gap-2 rounded-card border border-border bg-surface p-4">
              <span className="h-5 w-28 animate-pulse rounded-md bg-ink/[0.06]" />
              <span className="h-4 w-3/5 animate-pulse rounded-md bg-ink/[0.08]" />
              <span className="h-3 w-2/5 animate-pulse rounded-md bg-ink/[0.06]" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="grid max-w-[560px] min-w-0 justify-items-start gap-2 rounded-card border border-border bg-surface p-5">
          <Inbox size={18} className="text-slate" aria-hidden="true" />
          <h2 className="m-0 text-base font-semibold text-ink">Nada pendiente</h2>
          <p className="m-0 text-[0.88rem] leading-[1.6] text-steel">
            No tienes tareas ni exámenes en tu sección por ahora.
          </p>
        </div>
      ) : (
        /* Una sola pieza con divisores de 1px: sin cards anidadas ni tres columnas iguales. */
        <ul className="m-0 grid min-w-0 list-none gap-0 overflow-hidden rounded-card border border-border bg-surface p-0 shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]">
          {items.map((a) => {
            const entregada = entregadas.has(a.id);
            const estado = estadoVentana(a);
            return (
              <li
                key={a.id}
                className="grid min-w-0 gap-2.5 border-t border-border px-4 py-4 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-5"
              >
                <div className="grid min-w-0 gap-1.5">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className={`${PILDORA} ${ESTADO_PILDORA[estado]}`}>
                      {ESTADO_TEXTO[estado]}
                    </span>
                    {entregada && (
                      <span className={`${PILDORA} border-accent-strong/30 bg-accent-strong/5 text-accent-strong`}>
                        Entregada
                      </span>
                    )}
                  </div>
                  <h2 className="m-0 min-w-0 text-[0.98rem] leading-snug font-semibold tracking-[-0.01em] break-words text-ink">
                    {a.titulo}
                  </h2>
                  <p className="m-0 font-mono text-[0.7rem] leading-[1.5] text-slate">
                    {a.tipo === "examen" ? "Examen" : "Tarea"} · ventana {fechaHora(a.ventanaInicio)} →{" "}
                    {fechaHora(a.ventanaFin)}
                    {a.duracionMin ? ` · ${a.duracionMin} min en sala` : ""}
                  </p>
                  <p className="m-0 line-clamp-2 max-w-[65ch] text-[0.85rem] leading-[1.55] text-steel">
                    {a.instrucciones}
                  </p>
                </div>
                <Link
                  to={`/evaluacion/${a.id}`}
                  aria-label={`${textoEnlace(estado, entregada)}: ${a.titulo}`}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg font-mono text-[0.72rem] font-semibold text-accent-strong transition-colors duration-150 hover:text-accent sm:justify-self-end"
                >
                  {textoEnlace(estado, entregada)}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
