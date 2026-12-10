import { useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, UIEvent } from "react";
import { Eraser, Play } from "lucide-react";
import type { RunResult } from "@algo/ports";
import { useServices } from "../../app/service-context";
import { tokenizar } from "../../lib/pseudocodigo";
import { TokensCodigo } from "./CodigoPseInt";

export const PLANTILLA_BASE = `Algoritmo MiPrograma
  // Escribe tu solución con el perfil PSeInt del curso
  Escribir "Hola, verifica tu salida"
FinAlgoritmo`;

/** Mismo parseo que se envía a `runner.run`: una entrada por línea, sin líneas vacías. */
function leerEntradas(texto: string): string[] {
  return texto
    .split("\n")
    .map((linea) => linea.trim())
    .filter((linea) => linea.length > 0);
}

const BOTON =
  "inline-flex min-h-11 items-center gap-1.5 rounded-[9px] px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";

const COLUMNA = "grid min-w-0 content-start gap-2 px-4 py-3";
const COLUMNA_DIVIDIDA = `${COLUMNA} border-t border-border md:border-t-0 md:border-l`;

const ETIQUETA =
  "m-0 flex items-baseline gap-1.5 font-mono text-[0.62rem] font-medium tracking-[0.1em] uppercase";
const VALOR = "m-0 font-mono text-[0.8rem] leading-[1.7] whitespace-pre-wrap break-words";
const VACIO = "m-0 text-[0.8rem] leading-[1.55] text-steel";
const PISTA = "m-0 font-mono text-[0.62rem] leading-[1.6] text-slate";
const LISTA = "m-0 grid list-none gap-0.5 p-0";

function Cuenta({ valor }: { valor: number | undefined }) {
  if (valor === undefined) return null;
  return (
    <>
      <span className="text-slate" aria-hidden="true">
        ·
      </span>
      <span className="font-mono text-[0.68rem] tracking-normal text-ink">{valor}</span>
    </>
  );
}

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
  const id = useId();
  const gutterRef = useRef<HTMLDivElement>(null);
  const resaltadoRef = useRef<HTMLPreElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const lineas = codigo.split("\n").length;
  const tokens = useMemo(() => tokenizar(codigo), [codigo]);
  const entradas = leerEntradas(entradasTexto);

  async function ejecutar() {
    setError(null);
    setCorriendo(true);
    try {
      const r = await runner.run(codigo, leerEntradas(entradasTexto));
      setResultado(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo ejecutar.");
    } finally {
      setCorriendo(false);
    }
  }

  function limpiar() {
    setResultado(null);
    setError(null);
  }

  /**
   * El gutter y la capa resaltada no tienen scroll propio: acompañan al textarea
   * en ambos ejes para que el color quede exactamente debajo del texto.
   */
  function sincronizarScroll(evento: UIEvent<HTMLTextAreaElement>) {
    const area = evento.currentTarget;
    if (gutterRef.current) gutterRef.current.scrollTop = area.scrollTop;
    if (resaltadoRef.current) {
      resaltadoRef.current.scrollTop = area.scrollTop;
      resaltadoRef.current.scrollLeft = area.scrollLeft;
    }
  }

  /** `Tab` inserta dos espacios como en un editor; no saca el foco del código. */
  function alPresionarTecla(evento: KeyboardEvent<HTMLTextAreaElement>) {
    if (evento.key !== "Tab" || evento.shiftKey) return;
    evento.preventDefault();
    const area = evento.currentTarget;
    const inicio = area.selectionStart;
    const fin = area.selectionEnd;
    const siguiente = `${codigo.slice(0, inicio)}  ${codigo.slice(fin)}`;
    setCodigo(siguiente);
    requestAnimationFrame(() => {
      const actual = areaRef.current;
      if (!actual) return;
      actual.selectionStart = inicio + 2;
      actual.selectionEnd = inicio + 2;
    });
  }

  return (
    <div className="grid min-w-0 gap-3.5">
      <section
        aria-labelledby={`${id}-codigo`}
        className="min-w-0 overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="grid gap-0.5">
            <h2
              id={`${id}-codigo`}
              className="m-0 text-[0.95rem] font-semibold tracking-[-0.01em] text-ink"
            >
              Pseudocódigo
            </h2>
            <p className="m-0 font-mono text-[0.68rem] text-slate">PSeInt · perfil curso</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={limpiar}
              className={`${BOTON} border border-border bg-surface text-ink hover:bg-canvas`}
            >
              <Eraser size={15} aria-hidden="true" /> Limpiar
            </button>
            <button
              type="button"
              onClick={ejecutar}
              disabled={corriendo}
              className={`${BOTON} bg-accent-strong text-white hover:bg-[#1a45c0]`}
            >
              <Play size={15} aria-hidden="true" />
              {corriendo ? "Ejecutando…" : "Ejecutar"}
            </button>
          </div>
        </header>

        {/* Gutter y código comparten tipografía y padding: cada línea del código es una fila. */}
        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] border-t border-border font-mono text-sm leading-[1.75]">
          <div
            ref={gutterRef}
            aria-hidden="true"
            className="grid content-start justify-items-end overflow-hidden border-r border-border bg-canvas py-3 pr-2 text-slate select-none"
          >
            {Array.from({ length: lineas }).map((_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
          <div className="relative min-w-0">
            {/* Capa pintada: el textarea va encima con el texto transparente y el mismo padding. */}
            <pre
              ref={resaltadoRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden px-3 py-3 font-mono text-sm leading-[1.75] whitespace-pre [tab-size:2]"
            >
              <TokensCodigo tokens={tokens} />
            </pre>
            <textarea
              ref={areaRef}
              className="relative block w-full resize-y overflow-auto border-0 bg-transparent px-3 py-3 font-mono text-sm leading-[1.75] text-transparent caret-ink [tab-size:2] selection:bg-accent/25 outline-none focus-visible:outline-2 focus-visible:[outline-offset:-2px] focus-visible:outline-accent"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              onScroll={sincronizarScroll}
              onKeyDown={alPresionarTecla}
              wrap="off"
              spellCheck={false}
              rows={Math.max(lineas + 2, 12)}
              aria-label="Código pseudocódigo"
            />
          </div>
        </div>
      </section>

      <section
        aria-labelledby={`${id}-entradas`}
        className="grid min-w-0 content-start gap-2 rounded-card border border-border bg-surface p-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id={`${id}-entradas`}
            className="m-0 font-mono text-[0.62rem] font-medium tracking-[0.1em] text-steel uppercase"
          >
            Entradas
          </h2>
          <span className={PISTA}>una por línea · máx. 20 entradas de 200 caracteres</span>
        </div>
        <textarea
          className="w-full resize-y rounded-[10px] border border-border bg-canvas px-3 py-2.5 font-mono text-[0.82rem] leading-[1.7] text-ink placeholder:text-slate focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          value={entradasTexto}
          onChange={(e) => setEntradasTexto(e.target.value)}
          placeholder={"15\n8"}
          rows={4}
          aria-label="Entradas del programa"
        />
        <p className={PISTA}>
          El intérprete exige declarar cada variable con Definir y aplica su tipo; también ejecuta
          arreglos, subprocesos, funciones y recursividad.
        </p>
      </section>

      {/* Una sola pieza con divisores de 1px: no son tres cards. */}
      <section
        aria-label="Entradas y resultado de la ejecución"
        className="min-w-0 overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]"
      >
        <div className="grid md:grid-cols-3">
          <div className={COLUMNA}>
            <h2 className={`${ETIQUETA} text-steel`}>
              Entradas
              <Cuenta valor={entradas.length} />
            </h2>
            {entradas.length === 0 ? (
              <p className={VACIO}>Sin entradas: el programa no recibirá nada por Leer.</p>
            ) : (
              <ul className={LISTA}>
                {entradas.map((valor, i) => (
                  <li key={i} className={`${VALOR} text-ink`}>
                    {valor}
                  </li>
                ))}
              </ul>
            )}
            <p className={PISTA}>lo que recibe el programa al ejecutar</p>
          </div>

          <div className={COLUMNA_DIVIDIDA}>
            <h2 className={`${ETIQUETA} text-steel`}>
              Salidas
              <Cuenta valor={resultado ? resultado.salidas.length : undefined} />
            </h2>
            {!resultado && !error && <p className={VACIO}>Ejecuta para ver las salidas aquí.</p>}
            {resultado && resultado.salidas.length === 0 && (
              <p className={VACIO}>Sin salidas. Revisa tus Escribir.</p>
            )}
            {resultado && resultado.salidas.length > 0 && (
              <ul className={LISTA}>
                {resultado.salidas.map((linea, i) => (
                  <li key={i} className={`${VALOR} text-ink`}>
                    {linea}
                  </li>
                ))}
              </ul>
            )}
            {resultado && (
              <p className="m-0 font-mono text-[0.68rem] leading-[1.6]">
                <span
                  className={
                    resultado.exitCode === 0 ? "font-semibold text-emerald-strong" : "font-semibold text-rose"
                  }
                >
                  exit {resultado.exitCode}
                </span>
                <span className="text-slate">
                  {resultado.exitCode === 0
                    ? " · el programa llegó al final"
                    : " · el programa se detuvo antes del final"}
                </span>
              </p>
            )}
          </div>

          <div className={COLUMNA_DIVIDIDA}>
            <h2 className={`${ETIQUETA} text-steel`}>
              Errores
              <Cuenta valor={resultado ? resultado.errores.length : undefined} />
            </h2>
            {error && (
              <p
                role="alert"
                className="m-0 border-l-[3px] border-rose pl-3 text-[0.8rem] leading-[1.55] text-ink"
              >
                {error}
              </p>
            )}
            {!resultado && !error && (
              <p className={VACIO}>Los errores aparecen aquí con línea.</p>
            )}
            {resultado && resultado.errores.length === 0 && (
              <p className={VACIO}>Sin errores. Los errores traen número de línea.</p>
            )}
            {resultado && resultado.errores.length > 0 && (
              <ul className={LISTA}>
                {resultado.errores.map((linea, i) => (
                  <li key={i} className={`${VALOR} text-rose`}>
                    {linea}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
