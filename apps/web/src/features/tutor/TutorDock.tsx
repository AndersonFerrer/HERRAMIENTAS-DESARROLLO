import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import Markdown from "react-markdown";
import { Send } from "lucide-react";
import type { AppMode, TutorAnswer } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";

/** react-markdown devuelve bloques sueltos: se espacian con variantes, sin hoja de estilos. */
const RESPUESTA =
  "text-[0.8rem] leading-[1.65] text-ink [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 " +
  "[&_p]:mb-2 [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-4 " +
  "[&_li]:mb-1 [&_strong]:font-semibold " +
  "[&_code]:rounded [&_code]:bg-ink/[0.07] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] " +
  "[&_pre]:mb-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-ink/[0.07] [&_pre]:p-2.5 " +
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 " +
  "[&_h1]:mb-1 [&_h2]:mb-1 [&_h3]:mb-1 [&_h1]:text-sm [&_h2]:text-sm [&_h3]:text-sm";

/** Preguntas que el backend puede resolver con el material y el expediente de la sesión. */
const SUGERENCIAS = ["¿Qué me falta entregar?", "¿Cómo van mis notas?"];

/** Cada pregunta viaja sola al puerto: el hilo sólo existe en esta pantalla. */
interface Turno {
  id: number;
  pregunta: string;
  estado: "cargando" | "listo" | "error";
  respuesta?: TutorAnswer;
  mensaje?: string;
}

/** En pantallas anchas el panel es una columna del layout; en angostas taparía el material. */
function abiertoPorDefecto(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(min-width: 1280px)").matches;
}

export default function TutorDock() {
  const { user } = useAuth();
  const { tutor } = useServices();
  const { pathname } = useLocation();
  const seccionId = user?.seccionIds[0] ?? "";
  const modo: AppMode = pathname.startsWith("/practica") ? "practica" : "estudio";

  const [abierto, setAbierto] = useState(abiertoPorDefecto);
  const [pregunta, setPregunta] = useState("");
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [pendiente, setPendiente] = useState(false);

  const hiloRef = useRef<HTMLDivElement>(null);
  const entradaRef = useRef<HTMLInputElement>(null);
  const tabRef = useRef<HTMLButtonElement>(null);
  const idRef = useRef(1);
  const primerRender = useRef(true);

  // El hilo se conserva al plegar el panel, pero el foco no puede quedarse en un botón que desaparece.
  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false;
      return;
    }
    if (abierto) entradaRef.current?.focus();
    else tabRef.current?.focus();
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const hilo = hiloRef.current;
    if (hilo) hilo.scrollTop = hilo.scrollHeight;
  }, [abierto, turnos]);

  async function preguntar(texto: string) {
    const q = texto.trim();
    if (pendiente || q.length === 0) return;
    const id = idRef.current++;
    setPregunta("");

    if (q.length < 4) {
      // Mismo texto que devuelve el servidor: la validación local no inventa mensajes.
      setTurnos((previos) => [
        ...previos,
        {
          id,
          pregunta: q,
          estado: "error",
          mensaje: "La pregunta debe tener al menos 4 caracteres.",
        },
      ]);
      return;
    }

    setTurnos((previos) => [...previos, { id, pregunta: q, estado: "cargando" }]);
    setPendiente(true);
    try {
      const respuesta = await tutor.ask(q, { seccionId }, modo);
      setTurnos((previos) =>
        previos.map((turno) =>
          turno.id === id ? { ...turno, estado: "listo", respuesta } : turno,
        ),
      );
    } catch (error) {
      // El mensaje del servidor se muestra tal cual (503 sin clave, 403 de docente, 404 de clase).
      const mensaje =
        error instanceof Error ? error.message : "El tutor no respondió.";
      setTurnos((previos) =>
        previos.map((turno) =>
          turno.id === id ? { ...turno, estado: "error", mensaje } : turno,
        ),
      );
    } finally {
      setPendiente(false);
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    void preguntar(pregunta);
  }

  function sugerir(texto: string) {
    setPregunta(texto);
    entradaRef.current?.focus();
  }

  if (!abierto) {
    return (
      <button
        ref={tabRef}
        type="button"
        onClick={() => setAbierto(true)}
        aria-label="Abrir el tutor"
        aria-expanded={false}
        className="fixed top-[46%] right-0 z-30 grid w-[34px] place-items-center rounded-l-[10px] border border-r-0 border-border bg-surface py-3 font-mono text-[0.6rem] tracking-[0.08em] text-steel shadow-[-8px_0_18px_-14px_rgba(15,23,42,0.35)] transition-colors duration-150 [writing-mode:vertical-rl] hover:bg-canvas hover:text-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        TUTOR
      </button>
    );
  }

  return (
    <aside
      id="tutor-dock"
      aria-labelledby="tutor-dock-titulo"
      className="fixed inset-x-0 bottom-0 z-30 grid max-h-[78dvh] grid-rows-[auto_minmax(0,1fr)_auto_auto] overflow-hidden rounded-t-2xl border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_28px_-18px_rgba(15,23,42,0.35)] md:left-[72px] xl:sticky xl:top-0 xl:bottom-auto xl:left-auto xl:right-auto xl:z-auto xl:col-start-2 xl:row-start-1 xl:h-[100dvh] xl:max-h-none xl:w-[368px] xl:rounded-none xl:border-t-0 xl:border-l xl:pb-0 xl:shadow-none"
    >
      <div className="flex items-start justify-between gap-2 border-b border-border px-3.5 py-2.5">
        <div className="min-w-0">
          <h2
            id="tutor-dock-titulo"
            className="m-0 text-[0.85rem] font-semibold tracking-[-0.01em] text-ink"
          >
            Tutor
          </h2>
          <p className="m-0 mt-0.5 font-mono text-[0.6rem] leading-[1.5] text-slate">
            Material de tu sección · cada pregunta se responde sola
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAbierto(false)}
          aria-label="Ocultar el tutor"
          aria-controls="tutor-dock"
          className="min-h-8 shrink-0 rounded-lg border border-border px-2.5 text-[0.7rem] font-medium text-steel transition-colors duration-150 hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Ocultar
        </button>
      </div>

      <div
        ref={hiloRef}
        role="log"
        aria-label="Conversación con el tutor"
        className="grid content-start gap-2.5 overflow-y-auto px-3.5 py-3"
      >
        {turnos.length === 0 && (
          <p className="m-0 max-w-[38ch] text-[0.8rem] leading-[1.6] text-steel">
            Pregunta por el material de tu sección o por tus pendientes, notas y
            prácticas. Cuando la respuesta sale del material, cita la semana y la
            clase.
          </p>
        )}

        {turnos.map((turno) => (
          <div key={turno.id} className="grid gap-2">
            <p className="ml-auto max-w-[88%] rounded-[12px_12px_4px_12px] border border-accent/30 bg-accent-soft px-3 py-2 text-[0.8rem] leading-[1.5] text-ink">
              {turno.pregunta}
            </p>

            {turno.estado === "cargando" && (
              <div className="grid gap-1.5 rounded-[12px_12px_12px_4px] border border-border bg-canvas px-3 py-2.5">
                <span className="sr-only">Buscando la respuesta…</span>
                <span aria-hidden="true" className="h-2.5 animate-pulse rounded bg-ink/10" />
                <span aria-hidden="true" className="h-2.5 animate-pulse rounded bg-ink/10" />
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2/3 animate-pulse rounded bg-ink/10"
                />
              </div>
            )}

            {turno.estado === "error" && (
              <div className="rounded-[12px_12px_12px_4px] border border-rose/35 bg-rose/[0.06] px-3 py-2.5">
                <p className="m-0 font-mono text-[0.6rem] tracking-[0.1em] text-steel uppercase">
                  Sin respuesta
                </p>
                <p className="m-0 mt-1 text-[0.8rem] leading-[1.55] text-ink">{turno.mensaje}</p>
              </div>
            )}

            {turno.estado === "listo" && turno.respuesta && (
              <div className="grid gap-2 rounded-[12px_12px_12px_4px] border border-border bg-canvas px-3 py-2.5">
                {/* react-markdown sin rehype-raw: el HTML del modelo se ve como texto, no se inyecta. */}
                <div className={RESPUESTA}>
                  <Markdown>{turno.respuesta.respuesta}</Markdown>
                </div>

                {turno.respuesta.citas.length > 0 && (
                  <div className="grid gap-1 border-t border-border pt-2">
                    <p className="m-0 font-mono text-[0.6rem] tracking-[0.1em] text-slate uppercase">
                      Fuentes
                    </p>
                    <ul className="grid gap-1.5">
                      {turno.respuesta.citas.map((cita, indice) => (
                        <li key={`${cita.classId}-${cita.seccion}-${indice}`}>
                          <Link
                            to={`/estudio/clase/${cita.classId}`}
                            className="inline-flex max-w-full min-h-7 items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft px-2 py-0.5 text-[0.7rem] font-medium text-accent-strong transition-colors duration-150 hover:border-accent hover:bg-accent/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                          >
                            <span className="font-mono text-[0.62rem] font-semibold">
                              {cita.etiqueta}
                            </span>
                            <span className="truncate">
                              Semana {cita.week} · {cita.seccion}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 px-3.5 pb-2.5">
        {SUGERENCIAS.map((texto) => (
          <button
            key={texto}
            type="button"
            onClick={() => sugerir(texto)}
            disabled={pendiente}
            className="min-h-7 rounded-full border border-border bg-surface px-2.5 text-[0.7rem] text-steel transition-colors duration-150 hover:border-accent/40 hover:bg-accent-soft hover:text-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {texto}
          </button>
        ))}
      </div>

      <form
        onSubmit={enviar}
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-t border-border px-3.5 pt-2.5 pb-3"
      >
        <label htmlFor="tutor-dock-pregunta" className="sr-only">
          Pregunta al tutor
        </label>
        <input
          id="tutor-dock-pregunta"
          ref={entradaRef}
          className="algo-input min-h-10 bg-canvas text-[0.82rem]"
          value={pregunta}
          onChange={(evento) => setPregunta(evento.target.value)}
          placeholder="Pregunta lo que necesites"
          maxLength={500}
          autoComplete="off"
        />
        <button
          type="submit"
          disabled={pendiente || pregunta.trim().length === 0}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] bg-accent-strong px-3 text-[0.75rem] font-semibold text-white transition-colors duration-150 hover:bg-[#1a45c0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pendiente ? "Buscando…" : "Enviar"}
          {!pendiente && <Send size={14} aria-hidden="true" />}
        </button>
      </form>
    </aside>
  );
}
