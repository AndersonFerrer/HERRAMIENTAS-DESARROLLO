import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Card } from "@algo/ui";
import { LIMITES_RUNNER } from "@algo/ports";
import type { Assignment } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import TutorPanel from "../study/TutorPanel";
import PseudocodeEditor from "./PseudocodeEditor";

const PLANTILLA_PROMEDIOS = `Algoritmo Promedio3
  // Lee 3 notas y escribe el promedio
  Definir n1, n2, n3, promedio Como Real
  Escribir "Ingresa nota 1"
  Leer n1
  Escribir "Ingresa nota 2"
  Leer n2
  Escribir "Ingresa nota 3"
  Leer n3
  Escribir "Calcula el promedio y muéstralo con Escribir"
FinAlgoritmo`;

/** Millares con espacio: 100 000, como el resto de cifras del producto. */
function enMiles(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** KB cuando el límite es múltiplo exacto de 1024; si no, bytes, sin decimales raros. */
function enKb(bytes: number): string {
  return bytes % 1024 === 0 ? `${bytes / 1024} KB` : `${enMiles(bytes)} bytes`;
}

/** Límites del intérprete, tomados de la fuente única en `@algo/ports`. */
const LIMITES = [
  { etiqueta: "Código", valor: enKb(LIMITES_RUNNER.maxBytesCodigo) },
  {
    etiqueta: "Entradas",
    valor: `${LIMITES_RUNNER.maxEntradas} × ${LIMITES_RUNNER.maxCaracteresEntrada}`,
  },
  { etiqueta: "Salidas", valor: `${enMiles(LIMITES_RUNNER.maxLineasSalida)} líneas` },
  { etiqueta: "Pasos", valor: enMiles(LIMITES_RUNNER.maxPasos) },
];

export default function PracticeEditorPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { assignments } = useServices();
  const [tarea, setTarea] = useState<Assignment | null | undefined>(undefined);

  const esLibre = assignmentId === "libre";

  useEffect(() => {
    if (esLibre) {
      setTarea(null);
      return;
    }
    let vivo = true;
    assignments
      .listForAlumno(user?.id ?? "")
      .then((all) => vivo && setTarea(all.find((a) => a.id === assignmentId) ?? null))
      .catch(() => vivo && setTarea(null));
    return () => {
      vivo = false;
    };
  }, [assignments, assignmentId, esLibre, user?.id]);

  if (!esLibre && tarea === undefined) {
    return (
      <div className="grid max-w-[720px] gap-2.5" aria-hidden="true">
        <span className="h-3.5 w-3/5 animate-pulse rounded-md bg-ink/10" />
        <span className="h-3.5 animate-pulse rounded-md bg-ink/10" />
      </div>
    );
  }
  if (!esLibre && tarea === null) {
    return (
      <Card>
        <h1>Práctica no encontrada</h1>
        <p>No pertenece a tu sección o no existe.</p>
        <Link to="/practica" className="link-icon">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a prácticas
        </Link>
      </Card>
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      <header className="grid min-w-0 gap-1.5">
        <Link
          to="/practica"
          className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.78rem] text-slate transition-colors duration-150 hover:text-accent-strong"
        >
          <ArrowLeft size={15} aria-hidden="true" /> Prácticas
        </Link>
        <h1 className="m-0 text-balance text-[clamp(1.5rem,2.5vw+1rem,2.25rem)] leading-[1.15] font-extrabold tracking-[-0.025em] text-ink">
          {esLibre ? "Patio de juegos PSeInt" : tarea?.titulo}
        </h1>
        <p className="m-0 font-mono text-[0.78rem] text-slate">
          {esLibre ? "Práctica libre · sin nota" : `Práctica · ${tarea?.id}`}
        </p>
      </header>

      {!esLibre && tarea && (
        <p className="m-0 max-w-[65ch] border-l-[3px] border-accent pl-3 text-[0.9rem] leading-[1.65] text-steel">
          {tarea.instrucciones}
        </p>
      )}

      {/* Editor fluido, tutor y límites en una barra de 320px; una sola columna bajo lg. */}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,320px)] lg:gap-5">
        <div className="grid min-w-0 gap-3.5">
          <PseudocodeEditor initialCode={esLibre ? undefined : PLANTILLA_PROMEDIOS} />
        </div>

        <div className="grid min-w-0 gap-4 lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100dvh-6rem)] lg:gap-4 lg:overflow-x-clip lg:overflow-y-auto">
          <TutorPanel modo="practica" titulo="Pide una pista al tutor" />

          <section
            aria-labelledby="limites-interprete"
            className="grid min-w-0 gap-2 rounded-card border border-border bg-surface p-4"
          >
            <h2
              id="limites-interprete"
              className="m-0 font-mono text-[0.62rem] font-medium tracking-[0.1em] text-steel uppercase"
            >
              Límites del intérprete
            </h2>
            <dl className="m-0 grid gap-1.5">
              {LIMITES.map((limite) => (
                <div
                  key={limite.etiqueta}
                  className="flex items-baseline justify-between gap-3 text-[0.8rem]"
                >
                  <dt className="text-steel">{limite.etiqueta}</dt>
                  <dd className="m-0 font-mono text-ink">{limite.valor}</dd>
                </div>
              ))}
            </dl>
            <p className="m-0 border-t border-border pt-2 text-[0.78rem] leading-[1.55] text-steel">
              El intérprete es estricto: declara cada variable con Definir antes de usarla. También
              ejecuta condicionales, bucles, arreglos, subprocesos, funciones y recursividad.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
