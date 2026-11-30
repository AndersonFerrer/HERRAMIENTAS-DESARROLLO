import { useState } from "react";
import { Eraser, Play } from "lucide-react";
import { Button, Card } from "@algo/ui";
import type { RunResult } from "@algo/ports";
import { useServices } from "../../app/service-context";
import "./PseudocodeEditor.css";

export const PLANTILLA_BASE = `Algoritmo MiPrograma
  // Escribe tu solución con el perfil PSeInt del curso
  Escribir "Hola, verifica tu salida"
FinAlgoritmo`;

export default function PseudocodeEditor({
  initialCode = PLANTILLA_BASE,
  codigo: codigoProp,
  onCodigoChange,
}: {
  initialCode?: string;
  codigo?: string;
  onCodigoChange?: (codigo: string) => void;
}) {
  const { runner } = useServices();
  const [interno, setInterno] = useState(initialCode);
  const codigo = codigoProp ?? interno;
  const setCodigo = onCodigoChange ?? setInterno;
  const [entradasTexto, setEntradasTexto] = useState("");
  const [resultado, setResultado] = useState<RunResult | null>(null);
  const [corriendo, setCorriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lineas = codigo.split("\n").length;

  async function ejecutar() {
    setError(null);
    setCorriendo(true);
    try {
      const entradas = entradasTexto
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      const r = await runner.run(codigo, entradas);
      setResultado(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo ejecutar.");
    } finally {
      setCorriendo(false);
    }
  }

  return (
    <div className="editor">
      <Card className="editor__code-card">
        <div className="editor__bar">
          <p className="algo-mono editor__perfil">PSeInt · perfil curso</p>
          <div className="editor__actions">
            <Button
              variant="ghost"
              onClick={() => {
                setResultado(null);
                setError(null);
              }}
            >
              <span className="link-icon">
                <Eraser size={15} aria-hidden="true" /> Limpiar
              </span>
            </Button>
            <Button onClick={ejecutar} disabled={corriendo}>
              <span className="link-icon">
                <Play size={15} aria-hidden="true" />
                {corriendo ? "Ejecutando…" : "Ejecutar"}
              </span>
            </Button>
          </div>
        </div>
        <div className="editor__area">
          <div className="algo-mono editor__gutter" aria-hidden="true">
            {Array.from({ length: lineas }).map((_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
          <textarea
            className="algo-mono editor__input"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            spellCheck={false}
            rows={Math.max(lineas + 2, 12)}
            aria-label="Código pseudocódigo"
          />
        </div>
      </Card>

      <div className="editor__io">
        <Card className="editor__panel">
          <p className="algo-mono editor__label">Entradas · una por línea</p>
          <p className="algo-meta editor__alcance">
            Ejecuta hasta condicionales, bucles y funciones básicas. Los ejercicios de
            arreglos, subalgoritmos y recursividad se entregan sin ejecutar.
          </p>
          <textarea
            className="algo-mono editor__entradas"
            value={entradasTexto}
            onChange={(e) => setEntradasTexto(e.target.value)}
            placeholder={"15\n8"}
            rows={5}
            aria-label="Entradas del programa"
          />
        </Card>

        <Card className="editor__panel">
          <p className="algo-mono editor__label">
            Salidas
            {resultado && (
              <span
                className={`editor__badge ${resultado.exitCode === 0 ? "ok" : "fail"}`}
              >
                exit {resultado.exitCode}
              </span>
            )}
          </p>
          {!resultado && !error && (
            <p className="editor__vacio">Ejecuta para ver las salidas aquí.</p>
          )}
          {resultado && resultado.salidas.length === 0 && (
            <p className="editor__vacio">Sin salidas. Revisa tus Escribir.</p>
          )}
          <ul className="algo-mono editor__list">
            {resultado?.salidas.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </Card>

        <Card className="editor__panel editor__panel--errores">
          <p className="algo-mono editor__label">
            Errores
            {resultado && resultado.errores.length > 0 && (
              <span className="editor__badge fail">
                {resultado.errores.length}
              </span>
            )}
          </p>
          {!resultado && !error && (
            <p className="editor__vacio">Los errores aparecen aquí con línea.</p>
          )}
          {error && (
            <p className="editor__error" role="alert">
              {error}
            </p>
          )}
          <ul className="algo-mono editor__list editor__list--errores">
            {resultado?.errores.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </Card>
      </div>
    </div>
  );
}
