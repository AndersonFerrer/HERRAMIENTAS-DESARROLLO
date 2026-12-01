import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { AssignmentType, EntregaResumen } from "@algo/ports";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";
import { fechaHora } from "../../lib/fechas";

const SUPERFICIE =
  "overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]";
const PILDORA =
  "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[0.62rem] whitespace-nowrap";
const BOTON_SECUNDARIO =
  "inline-flex min-h-8 items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 font-mono text-[0.66rem] font-semibold whitespace-nowrap text-accent-strong transition-colors duration-150 hover:bg-canvas hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const AVISO_ERROR = "m-0 border-l-[3px] border-rose pl-3 text-[0.78rem] leading-[1.5] text-ink";

const TIPO: Record<AssignmentType, string> = {
  practica: "Práctica",
  tarea: "Tarea",
  examen: "Examen",
};

export default function ReviewsPage() {
  const { entregas } = useServices();
  const { section, sectionId } = useTeacherSection();
  const [pendientes, setPendientes] = useState<EntregaResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    setPendientes(null);
    entregas
      .listarEntregasPorSeccion(sectionId)
      .then((todas) => {
        if (!vivo) return;
        setError(null);
        setPendientes(todas.filter((entrega) => !entrega.calificada));
      })
      .catch((causa) => {
        if (!vivo) return;
        setError(causa instanceof Error ? causa.message : "No se pudieron cargar las entregas.");
        setPendientes([]);
      });
    return () => {
      vivo = false;
    };
  }, [entregas, sectionId]);

  return (
    <div className="grid min-w-0 gap-5">
      <header className="grid min-w-0 gap-2">
        <h1 className="m-0 text-[clamp(1.6rem,2.2vw+0.6rem,2rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance text-ink">
          Pendientes de calificar · {section?.codigo}
        </h1>
        <p className="m-0 font-mono text-[0.72rem] text-slate">Calificación manual por rúbrica</p>
      </header>

      {error && (
        <p role="alert" className={AVISO_ERROR}>
          {error}
        </p>
      )}

      {!pendientes ? (
        <p role="status" className="m-0 text-sm text-steel">
          Cargando…
        </p>
      ) : pendientes.length === 0 ? (
        <div className={`grid max-w-[560px] min-w-0 justify-items-start gap-2 p-5 ${SUPERFICIE}`}>
          <CheckCircle2 size={18} className="text-emerald-strong" aria-hidden="true" />
          <h2 className="m-0 text-base font-semibold text-ink">Todo calificado</h2>
          <p className="m-0 text-[0.88rem] leading-[1.6] text-steel">
            No hay entregas pendientes en esta sección.
          </p>
        </div>
      ) : (
        /* Una sola superficie con divisores de 1px: filas, no una rejilla de cards. */
        <section aria-labelledby="cola-revision" className={`min-w-0 ${SUPERFICIE}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
            <h2
              id="cola-revision"
              className="m-0 text-[0.92rem] font-bold tracking-[-0.01em] text-ink"
            >
              Entregas por calificar
            </h2>
            <span className="font-mono text-[0.64rem] text-slate">
              {pendientes.length} {pendientes.length === 1 ? "pendiente" : "pendientes"}
            </span>
          </div>

          <ul className="m-0 grid list-none gap-0 p-0">
            {pendientes.map((entrega) => (
              <li
                key={entrega.id}
                className="flex min-w-0 flex-wrap items-start justify-between gap-x-5 gap-y-2.5 border-t border-border px-4 py-3.5 first:border-t-0"
              >
                <div className="grid min-w-0 gap-0.5">
                  <h3 className="m-0 min-w-0 text-[0.95rem] leading-snug font-semibold tracking-[-0.01em] break-words text-ink">
                    {entrega.alumnoNombre}
                  </h3>
                  <span className="font-mono text-[0.62rem] break-words text-slate">
                    {entrega.alumnoEmail}
                  </span>
                </div>

                <div className="grid min-w-0 flex-1 gap-1">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[0.8rem] leading-[1.5] text-ink">
                    <span className={`${PILDORA} border-border text-steel`}>
                      {TIPO[entrega.assignmentTipo]}
                    </span>
                    <span className="min-w-0 break-words">{entrega.assignmentTitulo}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-[0.66rem] tabular-nums text-slate">
                      {fechaHora(entrega.entregadoEn)}
                    </span>
                    <span
                      className={`${PILDORA} ${
                        entrega.incidencias > 0
                          ? "border-[rgba(180,83,9,0.32)] bg-[rgba(217,119,6,0.07)] font-semibold text-amber-strong"
                          : "border-border text-steel"
                      }`}
                    >
                      {entrega.incidencias}{" "}
                      {entrega.incidencias === 1 ? "incidencia" : "incidencias"}
                    </span>
                  </span>
                </div>

                <Link
                  to={`/docente/revision/${entrega.assignmentId}`}
                  className={`${BOTON_SECUNDARIO} shrink-0 self-center`}
                  aria-label={`Calificar la entrega de ${entrega.alumnoNombre}`}
                >
                  Calificar <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>

          <p className="m-0 border-t border-border bg-canvas px-4 py-2.5 font-mono text-[0.62rem] leading-[1.5] text-slate">
            Las incidencias son avisos de visibilidad de la entrega: el detalle está en la
            revisión y no cambia la nota.
          </p>
        </section>
      )}
    </div>
  );
}
