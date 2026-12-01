import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Inbox } from "lucide-react";
import type { AssignmentType, EntregaResumen } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";

/** Fecha y hora cortas para filas densas: "30 nov, 17:02", igual que el panel del docente. */
function fechaCorta(iso: string): string {
  const fecha = new Date(iso);
  return `${fecha.toLocaleDateString("es-PE", { day: "2-digit", month: "short" })}, ${fecha.toLocaleTimeString(
    "es-PE",
    { hour: "2-digit", minute: "2-digit" },
  )}`;
}

const TIPO: Record<AssignmentType, string> = {
  practica: "Práctica",
  tarea: "Tarea",
  examen: "Examen",
};

const SUPERFICIE =
  "overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]";
const PILDORA =
  "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[0.62rem] whitespace-nowrap";
const ENLACE = "text-accent-strong underline underline-offset-4 hover:text-accent";

export default function DeliveriesPage() {
  const { user } = useAuth();
  const { entregas } = useServices();
  const [lista, setLista] = useState<EntregaResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    entregas
      .listarEntregas()
      .then((todas) => vivo && setLista(todas))
      .catch((causa) => {
        if (!vivo) return;
        setError(causa instanceof Error ? causa.message : "No se pudieron cargar tus entregas.");
        setLista([]);
      });
    return () => {
      vivo = false;
    };
  }, [entregas, user?.id]);

  return (
    <div className="grid min-w-0 gap-5">
      <header className="grid min-w-0 gap-2">
        <h1 className="m-0 text-[clamp(1.6rem,2.2vw+0.8rem,2.05rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance text-ink">
          Mis entregas
        </h1>
        <p className="m-0 font-mono text-[0.72rem] text-slate">
          Registro con fecha y hora · notas y feedback de tu docente
        </p>
      </header>

      {error && (
        <p
          role="alert"
          className="m-0 border-l-[3px] border-rose pl-3 text-[0.9rem] leading-[1.6] text-ink"
        >
          {error}
        </p>
      )}

      {!lista ? (
        <div className={`grid gap-0 ${SUPERFICIE}`} aria-hidden="true">
          {[0, 1, 2].map((fila) => (
            <div
              key={fila}
              className="grid gap-2 border-t border-border px-4 py-4 first:border-t-0"
            >
              <span className="h-4 w-3/5 animate-pulse rounded bg-ink/[0.08]" />
              <span className="h-3 w-2/5 animate-pulse rounded bg-ink/[0.06]" />
            </div>
          ))}
        </div>
      ) : lista.length === 0 ? (
        <div className={`grid max-w-[560px] min-w-0 justify-items-start gap-2 p-5 ${SUPERFICIE}`}>
          <Inbox size={18} className="text-slate" aria-hidden="true" />
          <h2 className="m-0 text-base font-semibold text-ink">Aún no entregas nada</h2>
          <p className="m-0 text-[0.88rem] leading-[1.6] text-steel">
            Ve a{" "}
            <Link to="/evaluacion" className={`font-semibold ${ENLACE}`}>
              Evaluación
            </Link>{" "}
            y entra a una sala para registrar tu primera entrega.
          </p>
        </div>
      ) : (
        /* Una sola superficie con divisores de 1px: el código vive plegado en <details>. */
        <ul className={`m-0 grid list-none gap-0 p-0 ${SUPERFICIE}`}>
          {lista.map((entrega) => {
            const detalle = entrega.detalleRubrica ?? [];
            return (
              <li
                key={entrega.id}
                className="grid min-w-0 gap-3 border-t border-border px-4 py-4 first:border-t-0"
              >
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-5 gap-y-2">
                  <div className="grid min-w-0 gap-1.5">
                    <h2 className="m-0 min-w-0 text-[0.98rem] leading-snug font-semibold tracking-[-0.01em] break-words text-ink">
                      {entrega.assignmentTitulo}
                    </h2>
                    <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[0.68rem] text-slate">
                      <span>Entregado {fechaCorta(entrega.entregadoEn)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`${PILDORA} ${
                          entrega.incidencias > 0
                            ? "border-amber-strong/30 bg-amber-strong/5 text-amber-strong"
                            : "border-border text-steel"
                        }`}
                      >
                        {entrega.incidencias}{" "}
                        {entrega.incidencias === 1 ? "incidencia" : "incidencias"}
                      </span>
                      <span className={`${PILDORA} border-border text-steel`}>
                        {TIPO[entrega.assignmentTipo]}
                      </span>
                    </p>
                  </div>

                  <div className="grid shrink-0 justify-items-start gap-1 sm:justify-items-end">
                    {entrega.notaFinal !== undefined ? (
                      <>
                        <span className="font-mono text-[1.45rem] leading-none tabular-nums text-emerald-strong">
                          {entrega.notaFinal}
                        </span>
                        <span className="font-mono text-[0.58rem] tracking-[0.08em] uppercase text-slate">
                          {detalle.length > 0 ? "rúbrica" : "nota directa"}
                        </span>
                      </>
                    ) : (
                      <span className="font-mono text-[0.68rem] leading-[1.5] text-amber-strong">
                        Pendiente de revisión docente
                      </span>
                    )}
                  </div>
                </div>

                {(entrega.feedback || detalle.length > 0) && (
                  <div className="grid min-w-0 gap-2.5">
                    {entrega.feedback && (
                      <p className="m-0 max-w-[65ch] border-l-[3px] border-accent-soft pl-3 text-[0.88rem] leading-[1.65] text-steel">
                        {entrega.feedback}
                      </p>
                    )}
                    {detalle.length > 0 && (
                      <ul
                        aria-label="Detalle de la rúbrica"
                        className="m-0 grid list-none gap-0 p-0 font-mono text-[0.72rem] text-steel"
                      >
                        {detalle.map((criterio) => (
                          <li
                            key={criterio.criterioId}
                            className="flex items-baseline justify-between gap-3 border-t border-dashed border-border py-1 first:border-t-0 first:pt-0"
                          >
                            <span className="min-w-0 break-words">
                              {criterio.nombre} · máx {criterio.max}
                            </span>
                            <b className="font-semibold tabular-nums text-ink">
                              {criterio.puntaje}
                            </b>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <details className="min-w-0">
                  <summary className="w-fit cursor-pointer font-mono text-[0.68rem] text-accent-strong">
                    Ver el código entregado
                  </summary>
                  <pre className="mt-2 max-h-[22rem] overflow-auto rounded-[10px] border border-border bg-canvas p-3 font-mono text-[0.72rem] leading-[1.7] text-ink">
                    {entrega.codigo}
                  </pre>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
