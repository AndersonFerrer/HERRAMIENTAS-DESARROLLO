import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import Markdown from "react-markdown";
import { Send } from "lucide-react";
import type { AppMode, TutorAnswer } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";

/** react-markdown devuelve bloques sueltos: se espacian con variantes, sin hoja de estilos. */
const RESPUESTA =
  "text-[0.86rem] leading-[1.65] text-ink [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 " +
  "[&_p]:mb-2 [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 " +
  "[&_li]:mb-1 [&_strong]:font-semibold " +
  "[&_code]:rounded [&_code]:bg-ink/[0.07] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] " +
  "[&_pre]:mb-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-ink/[0.07] [&_pre]:p-2.5 " +
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 " +
  "[&_h1]:mb-1 [&_h2]:mb-1 [&_h3]:mb-1 [&_h1]:text-base [&_h2]:text-base [&_h3]:text-base";

export default function TutorPanel({
  classId,
  modo = "estudio",
  titulo = "Pregunta sobre esta clase",
}: {
  classId?: string;
  modo?: AppMode;
  titulo?: string;
}) {
  const { user } = useAuth();
  const { tutor } = useServices();
  const [pregunta, setPregunta] = useState("");
  const [resp, setResp] = useState<TutorAnswer | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onAsk(e: FormEvent) {
    e.preventDefault();
    const q = pregunta.trim();
    if (q.length < 4) {
      setError("Escribe una pregunta de al menos 4 caracteres.");
      return;
    }
    setError(null);
    setCargando(true);
    try {
      const r = await tutor.ask(
        q,
        { seccionId: user?.seccionIds[0] ?? "", classId },
        modo,
      );
      setResp(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "El tutor no respondió.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="grid content-start gap-3.5 rounded-card border border-border bg-surface p-4">
      <div className="grid gap-1">
        <h2 className="m-0 text-[0.95rem] font-semibold tracking-[-0.01em] text-ink">{titulo}</h2>
        <p className="m-0 font-mono text-[0.66rem] text-slate">
          Responde solo con material de tu sección
        </p>
      </div>

      <form onSubmit={onAsk} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input
          className="algo-input min-h-11 bg-canvas text-[0.85rem]"
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
          placeholder="Ej: ¿cómo valido la entrada antes del Si?"
          aria-label="Pregunta al tutor"
        />
        <button
          type="submit"
          disabled={cargando}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] bg-accent-strong px-3.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#1a45c0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {cargando ? "Buscando…" : "Preguntar"}
          {!cargando && <Send size={15} aria-hidden="true" />}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="m-0 border-l-[3px] border-rose bg-rose/5 px-3 py-2 text-[0.82rem] leading-[1.55] text-ink"
        >
          {error}
        </p>
      )}

      {cargando && (
        <div className="grid gap-2" aria-hidden="true">
          <span className="h-3.5 animate-pulse rounded-md bg-ink/10" />
          <span className="h-3.5 animate-pulse rounded-md bg-ink/10" />
          <span className="h-3.5 w-3/5 animate-pulse rounded-md bg-ink/10" />
        </div>
      )}

      {resp && !cargando && (
        <div className="grid gap-3">
          <div className="rounded-xl border border-border bg-canvas p-3.5">
            {/* react-markdown escapa el HTML: el texto del modelo nunca se inyecta. */}
            <div className={RESPUESTA}>
              <Markdown>{resp.respuesta}</Markdown>
            </div>
          </div>
          {resp.citas.length > 0 && (
            <div className="grid gap-1.5">
              <p className="m-0 font-mono text-[0.62rem] tracking-[0.1em] text-slate uppercase">
                Fuentes
              </p>
              <ul className="grid gap-1.5">
                {resp.citas.map((c, indice) => (
                  <li key={`${c.classId}-${c.seccion}-${indice}`}>
                    <Link
                      to={`/estudio/clase/${c.classId}`}
                      className="inline-flex max-w-full min-h-8 items-center gap-2 rounded-full border border-accent/35 bg-accent-soft px-2.5 py-1 text-[0.76rem] font-medium text-accent-strong transition-colors duration-150 hover:border-accent hover:bg-accent/15"
                    >
                      <span className="font-mono text-[0.68rem] font-semibold">{c.etiqueta}</span>
                      <span className="truncate">
                        Semana {c.week} · {c.seccion}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {!resp && !cargando && !error && (
        <p className="m-0 text-[0.82rem] leading-[1.6] text-steel">
          Toda respuesta cita su semana, clase y sección. Nada fuera del material.
        </p>
      )}
    </div>
  );
}
