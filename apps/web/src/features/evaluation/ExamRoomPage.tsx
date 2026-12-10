import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Ban, Check, Play } from "lucide-react";
import type { Assignment, IncidenciaEntrada } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { estadoActividad, puedeEntregar, type EstadoActividad } from "../../lib/evaluacion";
import { estaVencida, fechaHora, hora } from "../../lib/fechas";
import PseudocodeEditor from "../practice/PseudocodeEditor";

const PLANTILLA_EXAMEN = `Algoritmo Examen
  // Declara tus variables con Definir antes de usarlas
  Escribir "Tu solución aquí"
FinAlgoritmo`;

/** Plantilla sin espacios en los bordes: la comparación contra ella decide si hay solución. */
const PLANTILLA_INTACTA = PLANTILLA_EXAMEN.trim();

/** Entrega manual bloqueada mientras el editor sólo tenga la plantilla. */
const AVISO_PLANTILLA =
  "El editor todavía tiene la plantilla del examen: reemplázala por tu solución antes de entregar.";

/** Rótulo de cada bloque de la columna de estado: mono, versalitas, 10px. */
const ETIQUETA = "m-0 font-mono text-[0.62rem] font-medium tracking-[0.1em] text-slate uppercase";

const BOTON =
  "inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[10px] px-3.5 text-[0.82rem] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";

const NOTA = "m-0 text-[0.78rem] leading-[1.5] text-steel";
const PISTA = "m-0 font-mono text-[0.62rem] leading-[1.5] text-slate";

function formatoRestante(seg: number): string {
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function etiquetaIncidencia(tipo: IncidenciaEntrada["tipo"]): string {
  return tipo === "blur" ? "ventana perdió foco" : "pestaña oculta";
}

/** Una entrega ya registrada en una actividad sin cambios sólo se lee. */
function motivoEntregaRegistrada(tarea: Assignment): string {
  return estaVencida(tarea.ventanaFin)
    ? `La ventana cerró el ${fechaHora(tarea.ventanaFin)} y tu entrega quedó registrada: ya no se modifica.`
    : "La actividad está cerrada y tu entrega quedó registrada: ya no se modifica.";
}

/**
 * Motivo visible cuando la ventana no admite entregas. El rechazo definitivo
 * sigue siendo el 409 del backend: esto sólo refleja el estado ya conocido.
 */
function motivoBloqueo(tarea: Assignment, estado: EstadoActividad): string {
  switch (estado) {
    case "vencida":
      return `La ventana cerró el ${fechaHora(tarea.ventanaFin)}: ya no se aceptan entregas.`;
    case "cerrada":
      return "La actividad está cerrada: ya no se aceptan entregas.";
    case "proxima":
      return `La ventana abre el ${fechaHora(tarea.ventanaInicio)}: todavía no se aceptan entregas.`;
    case "entregada":
      return motivoEntregaRegistrada(tarea);
    default:
      return "La actividad no admite entregas en este momento.";
  }
}

export default function ExamRoomPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { assignments, entregas } = useServices();
  const alumnoId = user?.id ?? "";

  const [tarea, setTarea] = useState<Assignment | null | undefined>(undefined);
  const [codigo, setCodigo] = useState(PLANTILLA_EXAMEN);
  const [entregadoEn, setEntregadoEn] = useState<string | null>(null);
  const [incidenciasPrevias, setIncidenciasPrevias] = useState(0);
  const [pendientes, setPendientes] = useState<IncidenciaEntrada[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [restante, setRestante] = useState<number | null>(null);
  /** Sólo para mostrar «empezó HH:MM»: el reloj real sigue viviendo en sessionStorage. */
  const [inicioEn, setInicioEn] = useState<number | null>(null);

  const codigoRef = useRef(codigo);
  codigoRef.current = codigo;
  const pendientesRef = useRef<IncidenciaEntrada[]>([]);
  const entregadoRef = useRef(false);
  const enviandoRef = useRef(false);

  const esExamen = tarea?.tipo === "examen";
  const incidencias = incidenciasPrevias + pendientes.length;
  /** Estado con el reloj de este render: la puerta se cierra antes del 409 del backend. */
  const estado: EstadoActividad | null = tarea
    ? estadoActividad(tarea, { entregada: entregadoEn !== null, ahora: Date.now() })
    : null;
  const entregable = estado !== null && puedeEntregar(estado);

  useEffect(() => {
    let vivo = true;
    async function cargar() {
      const todas = await assignments.listForAlumno(alumnoId);
      if (!vivo) return;
      const encontrada = todas.find((a) => a.id === assignmentId) ?? null;
      setTarea(encontrada);
      if (!encontrada) return;
      try {
        const mias = await entregas.listarEntregas();
        if (!vivo) return;
        const previa = mias.find((e) => e.assignmentId === encontrada.id);
        if (!previa) return;
        setCodigo(previa.codigo);
        setEntregadoEn(previa.entregadoEn);
        setIncidenciasPrevias(previa.incidencias);
      } catch (causa) {
        if (!vivo) return;
        setAviso(
          causa instanceof Error && causa.message
            ? causa.message
            : "No pudimos recuperar tu entrega anterior.",
        );
      }
    }
    cargar().catch(() => {
      if (vivo) setTarea(null);
    });
    return () => {
      vivo = false;
    };
  }, [assignments, entregas, assignmentId, alumnoId]);

  useEffect(() => {
    if (!esExamen || !tarea) return;
    const anotar = (tipo: IncidenciaEntrada["tipo"]) => {
      const siguiente = [
        ...pendientesRef.current,
        { tipo, en: new Date().toISOString() },
      ];
      pendientesRef.current = siguiente;
      setPendientes(siguiente);
    };
    const onOculto = () => {
      if (document.hidden) anotar("tab-hide");
    };
    const onBlur = () => anotar("blur");
    document.addEventListener("visibilitychange", onOculto);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onOculto);
      window.removeEventListener("blur", onBlur);
    };
  }, [esExamen, tarea]);

  async function entregar(auto = false) {
    if (!tarea) return;
    const ventana = estadoActividad(tarea, {
      entregada: entregadoEn !== null,
      ahora: Date.now(),
    });
    if (!puedeEntregar(ventana)) {
      setAviso(motivoBloqueo(tarea, ventana));
      return;
    }
    const codigoActual = codigoRef.current;
    if (codigoActual.trim().length === 0) return;
    // La entrega manual no admite la plantilla intacta; la automática sí, porque
    // perder el tiempo del alumno es peor que recibir lo que alcanzó a escribir.
    if (!auto && codigoActual.trim() === PLANTILLA_INTACTA) {
      setAviso(AVISO_PLANTILLA);
      return;
    }
    if (auto && entregadoRef.current) return;
    if (enviandoRef.current) return;
    if (auto) entregadoRef.current = true;
    enviandoRef.current = true;
    setEnviando(true);
    setAviso(null);
    try {
      const fila = await entregas.registrarEntrega({
        assignmentId: tarea.id,
        codigo: codigoActual,
        incidencias: pendientesRef.current.length > 0 ? pendientesRef.current : undefined,
      });
      entregadoRef.current = true;
      pendientesRef.current = [];
      setPendientes([]);
      setEntregadoEn(fila.entregadoEn);
      setIncidenciasPrevias(fila.incidencias);
    } catch (causa) {
      setAviso(
        causa instanceof Error && causa.message
          ? causa.message
          : "No pudimos registrar tu entrega. Intenta de nuevo.",
      );
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  useEffect(() => {
    // Sin ventana abierta no hay reloj: la sala cerrada no arranca la cuenta.
    if (!tarea?.duracionMin || !entregable) {
      setRestante(null);
      setInicioEn(null);
      return;
    }
    const key = `algo.exam.start.${tarea.id}.${alumnoId}`;
    let inicio = Number(sessionStorage.getItem(key));
    if (!inicio) {
      inicio = Date.now();
      sessionStorage.setItem(key, String(inicio));
    }
    const limiteMs = tarea.duracionMin * 60 * 1000;
    const tick = () => {
      const queda = Math.max(0, Math.floor((inicio + limiteMs - Date.now()) / 1000));
      setRestante(queda);
      setInicioEn(inicio);
      if (queda <= 0) void entregar(true);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarea?.id, tarea?.duracionMin, alumnoId, entregable]);

  if (tarea === undefined) {
    return (
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[236px_minmax(0,1fr)]" aria-hidden="true">
        <div className="grid content-start gap-3 rounded-card border border-border bg-surface p-4 lg:border-0 lg:bg-transparent lg:p-0">
          <span className="h-8 w-24 animate-pulse rounded-md bg-ink/[0.08]" />
          <span className="h-3 w-4/5 animate-pulse rounded-md bg-ink/[0.06]" />
          <span className="h-3 w-3/5 animate-pulse rounded-md bg-ink/[0.06]" />
        </div>
        <div className="grid min-w-0 max-w-[720px] gap-2.5">
          <span className="h-9 w-4/5 animate-pulse rounded-lg bg-ink/[0.08]" />
          <span className="h-4 w-3/5 animate-pulse rounded-md bg-ink/[0.06]" />
          <span className="h-4 animate-pulse rounded-md bg-ink/[0.06]" />
          <span className="h-32 animate-pulse rounded-card bg-ink/[0.06]" />
        </div>
      </div>
    );
  }
  if (tarea === null) {
    return (
      <div className="grid max-w-[560px] min-w-0 gap-3 rounded-card border border-border bg-surface p-5 shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]">
        <h1 className="m-0 text-[1.4rem] leading-[1.15] font-extrabold tracking-[-0.025em] text-ink">
          Sala no disponible
        </h1>
        <p className={NOTA}>Esta actividad no pertenece a tu sección, está en borrador o no existe.</p>
        <Link
          to="/evaluacion"
          className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.72rem] text-accent-strong transition-colors duration-150 hover:text-accent"
        >
          <ArrowLeft size={15} aria-hidden="true" /> Volver a evaluación
        </Link>
      </div>
    );
  }

  const sinCodigo = codigo.trim().length === 0;
  const etiquetaTipo = esExamen ? "Examen" : "Tarea";
  const totalSeg = tarea.duracionMin ? tarea.duracionMin * 60 : 0;
  /** Sólo con `duracionMin` hay reloj, y por eso sólo entonces hay barra de avance. */
  const transcurrido =
    restante !== null && totalSeg > 0
      ? Math.min(100, Math.max(0, ((totalSeg - restante) / totalSeg) * 100))
      : 0;

  return (
    <div className="grid min-w-0 gap-4">
      <Link
        to="/evaluacion"
        className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.72rem] text-slate transition-colors duration-150 hover:text-accent-strong"
      >
        <ArrowLeft size={15} aria-hidden="true" /> Evaluación
      </Link>

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[236px_minmax(0,1fr)] lg:gap-7">
        {/* Columna de estado: fija en escritorio, primera en móvil. */}
        <aside
          aria-label="Estado de la sala"
          className="grid min-w-0 content-start lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100dvh-6rem)] lg:overflow-x-clip lg:overflow-y-auto lg:border-r lg:border-border lg:pt-1 lg:pr-5 lg:pb-6"
        >
          <div className="grid min-w-0 content-start gap-5 rounded-card border border-border bg-surface p-4 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
            {restante !== null && (
              <section aria-labelledby="sala-reloj" className="grid gap-2">
                <h2 id="sala-reloj" className={ETIQUETA}>
                  Tiempo restante
                </h2>
                <div role="timer" aria-labelledby="sala-reloj" className="grid gap-1.5">
                  <span
                    className={`font-mono text-[2.375rem] leading-none tracking-[-0.04em] tabular-nums ${
                      restante < 300 ? "text-rose" : "text-ink"
                    }`}
                  >
                    {formatoRestante(restante)}
                  </span>
                  <p className={PISTA}>
                    de {tarea.duracionMin} min
                    {inicioEn !== null ? ` · empezó ${hora(inicioEn)}` : ""}
                    {restante <= 0 ? " · tiempo agotado" : ""}
                  </p>
                  <div
                    role="progressbar"
                    aria-label="Tiempo transcurrido"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(transcurrido)}
                    className="h-[5px] overflow-hidden rounded-[3px] bg-ink/10"
                  >
                    <span
                      className="block h-full rounded-[3px] bg-accent-strong"
                      style={{ width: `${transcurrido}%` }}
                    />
                  </div>
                </div>
              </section>
            )}

            {esExamen && (
              <section aria-labelledby="sala-incidencias" className="grid gap-2">
                <h2 id="sala-incidencias" className={ETIQUETA}>
                  Incidencias
                </h2>
                <span className="font-mono text-[1.375rem] leading-none tabular-nums text-amber-strong">
                  {incidencias}
                </span>
                <p className={NOTA}>
                  Se guardan para revisión docente. Son informativas: no descuentan solas.
                </p>
                {pendientes.length > 0 ? (
                  <>
                    <ul className="m-0 grid list-none gap-1 p-0 font-mono text-[0.66rem] leading-[1.5] text-steel">
                      {pendientes.map((incidente, indice) => (
                        <li key={`${incidente.en}-${indice}`} className="min-w-0 break-words">
                          {hora(incidente.en)} · {etiquetaIncidencia(incidente.tipo)}
                        </li>
                      ))}
                    </ul>
                    <p className={PISTA}>sin enviar: van con tu entrega</p>
                  </>
                ) : (
                  incidenciasPrevias > 0 && (
                    <p className={PISTA}>
                      {incidenciasPrevias} en tu última entrega · el detalle lo ve tu docente
                    </p>
                  )
                )}
              </section>
            )}

            <section aria-labelledby="sala-reglas" className="grid gap-1.5">
              <h2 id="sala-reglas" className={ETIQUETA}>
                Reglas
              </h2>
              <p className={`${NOTA} flex items-start gap-1.5`}>
                <Ban size={13} aria-hidden="true" className="mt-0.5 shrink-0 text-rose" />
                <span>
                  <strong className="font-semibold text-ink">Sin tutor</strong> en esta sala: sólo tu
                  pseudocódigo y las salidas del editor.
                </span>
              </p>
              <p className={NOTA}>
                {tarea.duracionMin
                  ? "Al agotarse el tiempo se entrega lo que esté escrito."
                  : "Sin límite de tiempo en sala: entregas cuando termines."}
              </p>
              <p className={NOTA}>
                {tarea.rubrica.length > 0
                  ? `La nota sale de una rúbrica de ${tarea.rubrica.length} ${
                      tarea.rubrica.length === 1 ? "criterio" : "criterios"
                    }; la pone tu docente.`
                  : "La nota la pone tu docente de forma manual, después del cierre."}
              </p>
            </section>

            <section aria-labelledby="sala-entrega" className="grid gap-2">
              <h2 id="sala-entrega" className={ETIQUETA}>
                Entrega
              </h2>
              {aviso && (
                <p
                  role="alert"
                  className="m-0 border-l-[3px] border-rose bg-rose/5 px-2.5 py-2 text-[0.78rem] leading-[1.5] text-ink"
                >
                  {aviso}
                </p>
              )}

              {estado !== null && !entregable && !entregadoEn && (
                <p className={`${NOTA} border-l-[3px] border-border pl-2.5`}>
                  {motivoBloqueo(tarea, estado)}
                </p>
              )}

              {entregadoEn ? (
                <div className="grid gap-2">
                  <p
                    role="status"
                    className={`${NOTA} border-l-[3px] border-emerald-strong pl-2.5`}
                  >
                    Entregado el{" "}
                    <span className="font-mono text-ink">{fechaHora(entregadoEn)}</span>.{" "}
                    {entregable
                      ? "Puedes seguir editando y re-entregar; vale la última."
                      : motivoEntregaRegistrada(tarea)}
                  </p>
                  {entregable && (
                    <button
                      type="button"
                      onClick={() => void entregar()}
                      disabled={enviando}
                      className={`${BOTON} border border-border bg-surface text-ink hover:bg-canvas`}
                    >
                      <Check size={15} aria-hidden="true" />
                      {enviando ? "Re-entregando…" : "Re-entregar"}
                    </button>
                  )}
                  <Link
                    to="/entregas"
                    className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.72rem] text-accent-strong transition-colors duration-150 hover:text-accent"
                  >
                    Ver mis entregas <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="grid gap-2">
                  <button
                    type="button"
                    onClick={() => void entregar()}
                    disabled={enviando || sinCodigo || !entregable}
                    className={`${BOTON} bg-accent-strong text-white hover:bg-[#1a45c0]`}
                  >
                    <Check size={15} aria-hidden="true" />
                    {enviando ? "Entregando…" : `Entregar ${etiquetaTipo.toLowerCase()}`}
                  </button>
                  <p className={`${PISTA} flex items-start gap-1.5`}>
                    <Play size={12} aria-hidden="true" className="mt-0.5 shrink-0" />
                    Ejecutar antes: usa Ejecutar en el editor y revisa tus salidas.
                  </p>
                  {sinCodigo && (
                    <p className="m-0 text-[0.72rem] leading-[1.5] text-rose">
                      Escribe tu pseudocódigo para poder entregar.
                    </p>
                  )}
                  <p className={PISTA}>La entrega guarda fecha y hora. Tu docente califica después.</p>
                </div>
              )}
            </section>
          </div>
        </aside>

        {/* Consigna y editor compartido: el resto del ancho. */}
        <div className="grid min-w-0 content-start gap-4">
          <section
            aria-labelledby="sala-consigna"
            className="grid min-w-0 gap-2 rounded-card border border-border bg-surface p-4 shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)] lg:p-5"
          >
            <h1
              id="sala-consigna"
              className="m-0 text-[clamp(1.25rem,1.2vw+0.95rem,1.6rem)] leading-[1.15] font-extrabold tracking-[-0.025em] text-balance text-ink"
            >
              {tarea.titulo}
            </h1>
            <p className="m-0 font-mono text-[0.7rem] leading-[1.5] text-slate">
              {etiquetaTipo} · sin tutor · ventana {fechaHora(tarea.ventanaInicio)} →{" "}
              {fechaHora(tarea.ventanaFin)}
              {tarea.duracionMin ? ` · ${tarea.duracionMin} min en sala` : ""}
            </p>
            <p className="m-0 max-w-[65ch] whitespace-pre-line text-[0.9rem] leading-[1.65] text-steel">
              {tarea.instrucciones}
            </p>
          </section>

          <PseudocodeEditor codigo={codigo} onCodigoChange={setCodigo} />
        </div>
      </div>
    </div>
  );
}
