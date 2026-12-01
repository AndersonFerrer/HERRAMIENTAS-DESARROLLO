import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import type {
  Assignment,
  EntregaDetalle,
  EntregaResumen,
  RubricaCriterio,
} from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";

const SUPERFICIE =
  "overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]";
const ETIQUETA = "font-mono text-[0.6rem] font-semibold tracking-[0.08em] uppercase text-slate";
const CAMPO =
  "w-full min-w-0 rounded-[8px] border border-border bg-canvas px-2.5 transition-colors duration-150 hover:border-[rgba(15,23,42,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const ENTRADA = `${CAMPO} min-h-10 text-[0.82rem] text-ink`;
const AREA = `${CAMPO} min-h-[72px] resize-y py-2 text-[0.82rem] leading-[1.6] text-ink`;
const BOTON_PRIMARIO =
  "inline-flex min-h-9 items-center gap-2 rounded-[9px] bg-accent-strong px-3.5 text-xs font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#1a45c0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";
const PILDORA =
  "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[0.62rem] whitespace-nowrap";
const AVISO_ERROR = "m-0 border-l-[3px] border-rose pl-3 text-[0.78rem] leading-[1.5] text-ink";
const AVISO_OK =
  "m-0 border-l-[3px] border-emerald-strong pl-3 text-[0.78rem] leading-[1.5] text-ink";
const ENLACE = "text-accent-strong underline underline-offset-4 hover:text-accent";

const TONO_ESTADO = {
  pendiente: "border-[rgba(180,83,9,0.32)] bg-[rgba(217,119,6,0.07)] font-semibold text-amber-strong",
  calificada: "border-[rgba(4,120,87,0.3)] bg-[rgba(5,150,105,0.07)] font-semibold text-emerald-strong",
};

function NotasForm({
  entrega,
  rubrica,
  onCalificada,
}: {
  entrega: EntregaResumen;
  rubrica: RubricaCriterio[];
  onCalificada: (actualizada: EntregaResumen) => void;
}) {
  const { entregas } = useServices();
  const [detalle, setDetalle] = useState<EntregaDetalle | null>(null);
  const inicial: Record<string, string> = {};
  for (const criterio of rubrica) {
    const previo = entrega.detalleRubrica?.find((d) => d.criterioId === criterio.id);
    inicial[criterio.id] = previo ? String(previo.puntaje) : "";
  }
  const [puntos, setPuntos] = useState<Record<string, string>>(inicial);
  const [notaDirecta, setNotaDirecta] = useState(
    entrega.notaManual === undefined ? "" : String(entrega.notaManual),
  );
  const [feedback, setFeedback] = useState(entrega.feedback ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    entregas
      .obtenerEntrega(entrega.id)
      .then((completa) => vivo && setDetalle(completa))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [entregas, entrega.id]);

  const usaRubrica = rubrica.length > 0;
  const totalRubrica = rubrica.reduce(
    (acc, criterio) => acc + (Number(puntos[criterio.id]) || 0),
    0,
  );

  async function onGuardar() {
    setError(null);
    setMsg(null);

    const payload: { notaManual?: number; feedback?: string; detalleRubrica?: Array<{ criterioId: string; puntaje: number }> } = {};
    if (usaRubrica) {
      const filas: Array<{ criterioId: string; puntaje: number }> = [];
      for (const criterio of rubrica) {
        const valor = Number(puntos[criterio.id]);
        if (puntos[criterio.id] === "" || !Number.isFinite(valor) || valor < 0 || valor > criterio.maxPuntos) {
          setError(`“${criterio.nombre}” va de 0 a ${criterio.maxPuntos} puntos.`);
          return;
        }
        filas.push({ criterioId: criterio.id, puntaje: valor });
      }
      payload.detalleRubrica = filas;
    } else {
      const nota = Number(notaDirecta);
      if (notaDirecta === "" || !Number.isFinite(nota) || nota < 0 || nota > 20) {
        setError("La nota va de 0 a 20.");
        return;
      }
      payload.notaManual = nota;
    }
    if (feedback.trim()) payload.feedback = feedback.trim();

    setGuardando(true);
    try {
      const actualizada = await entregas.calificarEntrega(entrega.id, payload);
      onCalificada(actualizada);
      setMsg(`Calificación guardada el ${new Date().toLocaleString("es-PE")}.`);
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo guardar la calificación.");
    } finally {
      setGuardando(false);
    }
  }

  const incidencias = detalle?.incidenciaDetalle ?? [];

  return (
    <article
      aria-label={`Entrega de ${entrega.alumnoNombre}`}
      className={`grid min-w-0 ${SUPERFICIE}`}
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-5 gap-y-2 px-4 py-3.5">
        <div className="grid min-w-0 gap-1">
          <span className={ETIQUETA}>Entrega {entrega.id}</span>
          <h3 className="m-0 min-w-0 text-[1rem] leading-snug font-semibold tracking-[-0.01em] break-words text-ink">
            {entrega.alumnoNombre}
          </h3>
          <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[0.64rem] text-slate">
            <span className="tabular-nums">
              Entregado: {new Date(entrega.entregadoEn).toLocaleString("es-PE")}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Incidencias: {entrega.incidencias}</span>
          </p>
        </div>
        <span
          className={`${PILDORA} ${
            entrega.calificada ? TONO_ESTADO.calificada : TONO_ESTADO.pendiente
          }`}
        >
          {entrega.notaFinal === undefined ? "Sin calificar" : `Nota ${entrega.notaFinal}`}
        </span>
      </div>

      <div className="grid min-w-0 gap-1.5 border-t border-border px-4 py-3">
        <span className={ETIQUETA}>Código entregado</span>
        {/* El código ancho se desplaza dentro de su bloque: la página nunca se mueve de lado. */}
        <pre className="m-0 max-h-[22rem] min-w-0 overflow-auto rounded-[10px] border border-border bg-canvas p-3 font-mono text-[0.72rem] leading-[1.7] whitespace-pre text-ink">
          {entrega.codigo}
        </pre>

        {incidencias.length > 0 ? (
          <details className="mt-1 min-w-0">
            <summary className="w-fit cursor-pointer font-mono text-[0.66rem] font-semibold text-accent-strong hover:text-accent">
              Ver {incidencias.length} incidencia{incidencias.length === 1 ? "" : "s"} de
              visibilidad (solo revisión)
            </summary>
            <ul className="m-0 mt-2 grid list-none gap-1 p-0 font-mono text-[0.66rem] leading-[1.6] text-steel">
              {incidencias.map((incidencia) => (
                <li key={incidencia.id} className="tabular-nums">
                  {incidencia.tipo === "blur" ? "Ventana perdió foco" : "Pestaña oculta"} ·{" "}
                  {new Date(incidencia.en).toLocaleString("es-PE")}
                </li>
              ))}
            </ul>
          </details>
        ) : entrega.incidencias > 0 && detalle === null ? (
          <p role="status" className="m-0 mt-1 font-mono text-[0.64rem] text-slate">
            Cargando el detalle de las incidencias…
          </p>
        ) : null}
      </div>

      <div className="grid min-w-0 gap-3 border-t border-border px-4 py-3.5">
        {usaRubrica ? (
          <>
            <p className="m-0 font-mono text-[0.7rem] tabular-nums text-accent-strong">
              Total rúbrica: {totalRubrica} /{" "}
              {rubrica.reduce((acc, criterio) => acc + criterio.maxPuntos, 0)}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {rubrica.map((criterio) => (
                <label key={criterio.id} className="grid min-w-0 gap-1.5">
                  <span className="text-[0.78rem] font-semibold text-ink">
                    {criterio.nombre}{" "}
                    <span className="font-mono text-[0.62rem] font-normal text-slate">
                      (máx {criterio.maxPuntos})
                    </span>
                  </span>
                  <input
                    className={`${ENTRADA} max-w-[120px] tabular-nums`}
                    type="number"
                    min={0}
                    max={criterio.maxPuntos}
                    value={puntos[criterio.id] ?? ""}
                    onChange={(e) =>
                      setPuntos((previo) => ({ ...previo, [criterio.id]: e.target.value }))
                    }
                  />
                </label>
              ))}
            </div>
          </>
        ) : (
          <label className="grid min-w-0 gap-1.5">
            <span className="text-[0.78rem] font-semibold text-ink">Nota manual (0–20)</span>
            <input
              className={`${ENTRADA} max-w-[120px] tabular-nums`}
              type="number"
              min={0}
              max={20}
              value={notaDirecta}
              onChange={(e) => setNotaDirecta(e.target.value)}
            />
          </label>
        )}

        <label className="grid min-w-0 gap-1.5">
          <span className="text-[0.78rem] font-semibold text-ink">Feedback para el alumno</span>
          <textarea
            className={AREA}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={3}
            placeholder="Qué hizo bien y qué debe repasar de las semanas…"
          />
        </label>

        {error && (
          <p className={AVISO_ERROR} role="alert">
            {error}
          </p>
        )}
        {msg && (
          <p className={AVISO_OK} role="status">
            {msg}
          </p>
        )}

        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-2"
          aria-busy={guardando || undefined}
        >
          <button type="button" className={BOTON_PRIMARIO} onClick={onGuardar} disabled={guardando}>
            <Save size={14} aria-hidden="true" />
            {guardando ? "Guardando…" : "Guardar calificación"}
          </button>
          <span role="status" className="font-mono text-[0.62rem] text-slate">
            {guardando
              ? "Guardando la calificación…"
              : "Cada entrega se califica por separado."}
          </span>
        </div>
      </div>
    </article>
  );
}

export default function ReviewPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { assignments, entregas } = useServices();
  const { sectionId, section } = useTeacherSection();
  const [tarea, setTarea] = useState<Assignment | null | undefined>(undefined);
  const [lista, setLista] = useState<EntregaResumen[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    assignments
      .listForDocente(user?.id ?? "", sectionId)
      .then((all) => {
        if (!vivo) return;
        const encontrada = all.find((a) => a.id === assignmentId && a.seccionId === sectionId) ?? null;
        setTarea(encontrada);
        if (!encontrada) return;
        return entregas
          .listarEntregasPorSeccion(sectionId)
          .then((todas) => {
            if (!vivo) return;
            setError(null);
            setLista(todas.filter((entrega) => entrega.assignmentId === encontrada.id));
          })
          .catch((causa) => {
            if (!vivo) return;
            setError(causa instanceof Error ? causa.message : "No se pudieron cargar las entregas.");
          });
      })
      .catch(() => vivo && setTarea(null));
    return () => {
      vivo = false;
    };
  }, [assignments, entregas, assignmentId, user?.id, sectionId]);

  function actualizar(actualizada: EntregaResumen) {
    setLista((previas) =>
      previas.map((entrega) => (entrega.id === actualizada.id ? actualizada : entrega)),
    );
  }

  if (tarea === undefined) {
    return (
      <p role="status" className="m-0 text-sm text-steel">
        Cargando revisión…
      </p>
    );
  }
  if (tarea === null) {
    return (
      <section className={`grid max-w-[560px] min-w-0 justify-items-start gap-2 p-5 ${SUPERFICIE}`}>
        <h1 className="m-0 text-[1.4rem] font-extrabold tracking-[-0.02em] text-ink">Sin acceso</h1>
        <p className="m-0 text-[0.9rem] leading-[1.6] text-steel">
          Esta actividad no pertenece a la sección activa.
        </p>
        <Link
          to="/docente"
          className={`inline-flex items-center gap-1.5 font-mono text-[0.72rem] font-semibold ${ENLACE}`}
        >
          <ArrowLeft size={14} aria-hidden="true" /> Volver al panel
        </Link>
      </section>
    );
  }

  const sinCalificar = lista.filter((entrega) => entrega.notaFinal === undefined).length;

  return (
    <div className="grid min-w-0 gap-5">
      <Link
        to="/docente"
        className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.72rem] text-accent-strong hover:text-accent"
      >
        <ArrowLeft size={14} aria-hidden="true" /> Panel docente
      </Link>

      <header className="grid min-w-0 gap-2">
        <h1 className="m-0 text-[clamp(1.6rem,2.2vw+0.6rem,2rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance break-words text-ink">
          {tarea.titulo}
        </h1>
        <p className="m-0 font-mono text-[0.72rem] text-slate">
          Revisión · {tarea.tipo} · {section?.codigo ?? tarea.seccionId}
          {lista.length > 0 ? ` · ${lista.length} ${lista.length === 1 ? "entrega" : "entregas"}` : ""}
          {sinCalificar > 0 ? ` · ${sinCalificar} sin calificar` : ""}
        </p>
      </header>

      <p className="m-0 max-w-[65ch] border-l-[3px] border-accent-soft pl-3 text-[0.9rem] leading-[1.65] text-steel">
        {tarea.instrucciones}
      </p>

      {error && (
        <p role="alert" className={AVISO_ERROR}>
          {error}
        </p>
      )}

      {lista.length === 0 ? (
        <section className={`grid max-w-[560px] min-w-0 justify-items-start gap-2 p-5 ${SUPERFICIE}`}>
          <h2 className="m-0 text-base font-semibold text-ink">Sin entregas todavía</h2>
          <p className="m-0 text-[0.88rem] leading-[1.6] text-steel">
            Cuando tus alumnos entreguen desde la sala, aparecen aquí.
          </p>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="m-0 text-[0.92rem] font-bold tracking-[-0.01em] text-ink">
              Entregas por calificar
            </h2>
            <span className="font-mono text-[0.64rem] text-slate">
              {sinCalificar} de {lista.length} sin nota
            </span>
          </div>
          <div className="grid min-w-0 gap-4">
            {lista.map((entrega) => (
              <NotasForm
                key={entrega.id}
                entrega={entrega}
                rubrica={tarea.rubrica}
                onCalificada={actualizar}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
