import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import Markdown from "react-markdown";
import { Send } from "lucide-react";
import { Button, Card } from "@algo/ui";
import type { AppMode, TutorAnswer } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import "./TutorPanel.css";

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
    <Card className="tutor">
      <h2>{titulo}</h2>
      <form onSubmit={onAsk} className="tutor__form">
        <input
          className="algo-input"
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
          placeholder="Ej: ¿cómo valido la entrada antes del Si?"
          aria-label="Pregunta al tutor"
        />
        <Button type="submit" disabled={cargando}>
          <span className="link-icon">
            {cargando ? "Buscando…" : "Preguntar"}
            {!cargando && <Send size={15} aria-hidden="true" />}
          </span>
        </Button>
      </form>

      {error && (
        <p className="tutor__error" role="alert">
          {error}
        </p>
      )}

      {cargando && (
        <div className="tutor__skel" aria-hidden="true">
          <span className="skel__line" />
          <span className="skel__line" />
          <span className="skel__line skel__line--short" />
        </div>
      )}

      {resp && !cargando && (
        <div className="tutor__resp">
          {/* react-markdown escapa el HTML: el texto del modelo nunca se inyecta. */}
          <div className="tutor__markdown">
            <Markdown>{resp.respuesta}</Markdown>
          </div>
          {resp.citas.length > 0 && (
            <>
              <p className="algo-mono tutor__fuentes">Fuentes</p>
              <ul className="tutor__citas">
                {resp.citas.map((c, indice) => (
                  <li key={`${c.classId}-${c.seccion}-${indice}`}>
                    <span className="tutor__chip algo-mono">{c.etiqueta}</span>
                    <Link
                      className="tutor__cita-link"
                      to={`/estudio/clase/${c.classId}`}
                    >
                      Semana {c.week} · {c.seccion}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {!resp && !cargando && !error && (
        <p className="tutor__vacio">
          Toda respuesta cita su semana, clase y sección. Nada fuera del
          material.
        </p>
      )}
    </Card>
  );
}
