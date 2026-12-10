import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import type { ClassSection, CourseClass, Week } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import CodigoPseInt from "../practice/CodigoPseInt";
import TutorPanel from "./TutorPanel";

/** El título real de la semana ya empieza con "Semana 4 — "; en 236px el número va aparte. */
function tituloSinNumero(titulo: string, numero: number): string {
  return titulo.replace(new RegExp(`^Semana\\s*${numero}\\s*[—–-]\\s*`, "i"), "");
}

/** Los bloques de pseudocódigo se leen en monoespaciado; el resto conserva sus saltos. */
function esCodigo(bloque: ClassSection): boolean {
  return (
    bloque.titulo.toLowerCase().includes("ejemplo") ||
    bloque.cuerpo.includes("Algoritmo")
  );
}

export default function ClassReaderPage() {
  const { classId = "" } = useParams();
  const { user } = useAuth();
  const { content } = useServices();
  const seccionId = user?.seccionIds[0] ?? "";
  const [clase, setClase] = useState<CourseClass | null>(null);
  const [semanas, setSemanas] = useState<Week[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    Promise.all([content.getClass(classId), content.listWeeks(seccionId)])
      .then(([encontrada, indice]) => {
        if (!vivo) return;
        if (!encontrada) {
          setError("Clase no encontrada.");
          return;
        }
        setClase(encontrada);
        setSemanas(indice);
      })
      .catch((e: unknown) => {
        if (!vivo) return;
        setError(e instanceof Error ? e.message : "No se pudo cargar la clase.");
      });
    return () => {
      vivo = false;
    };
  }, [content, classId, seccionId]);

  if (error) {
    return (
      <div className="grid gap-3 rounded-card border border-border bg-surface p-5">
        <p role="alert" className="m-0 border-l-[3px] border-rose pl-3 text-[0.9rem] text-ink">
          {error}
        </p>
        <Link
          to="/estudio"
          className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.72rem] text-slate hover:text-accent-strong"
        >
          <ArrowLeft size={15} aria-hidden="true" /> Volver al índice
        </Link>
      </div>
    );
  }

  if (!clase) {
    return (
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(200px,248px)_minmax(0,1fr)] xl:grid-cols-[minmax(200px,248px)_minmax(0,1fr)_minmax(320px,372px)] xl:gap-8">
        <div className="hidden border-r border-border pr-4 lg:block" aria-hidden="true">
          <div className="grid gap-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className="h-6 animate-pulse rounded-md bg-ink/[0.06]" />
            ))}
          </div>
        </div>
        <div className="grid max-w-[760px] gap-3" aria-hidden="true">
          <span className="h-9 w-4/5 animate-pulse rounded-lg bg-ink/[0.08]" />
          <span className="h-4 w-2/5 animate-pulse rounded-md bg-ink/[0.06]" />
          <span className="h-4 animate-pulse rounded-md bg-ink/[0.06]" />
          <span className="h-24 animate-pulse rounded-xl bg-ink/[0.06]" />
        </div>
      </div>
    );
  }

  const lede = clase.secciones[0]?.resumen;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(200px,248px)_minmax(0,1fr)] xl:grid-cols-[minmax(200px,248px)_minmax(0,1fr)_minmax(320px,372px)] xl:gap-8">
      {/* Zona 1: índice de semanas con la semana activa desplegada en sus clases. */}
      <nav
        aria-label="Índice del curso"
        className="hidden lg:sticky lg:top-[4.5rem] lg:col-start-1 lg:row-start-1 lg:block lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overflow-x-clip lg:border-r lg:border-border lg:pr-4"
      >
        <h2 className="m-0 font-mono text-[0.62rem] font-medium tracking-[0.1em] text-slate uppercase">
          Semanas
        </h2>
        <ul className="mt-2 grid gap-px">
          {(semanas ?? []).map((semana) => {
            const activa = semana.numero === clase.week;
            const primeraClase = semana.clases[0];
            const contenido = (
              <>
                <span className="min-w-0 leading-snug break-words">{tituloSinNumero(semana.titulo, semana.numero)}</span>
                <span className="shrink-0 font-mono text-[0.66rem] text-slate">
                  {String(semana.numero).padStart(2, "0")}
                </span>
              </>
            );
            const clasesBase =
              "flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[0.8rem] text-steel transition-colors duration-150 [&[aria-current]]:bg-accent-soft [&[aria-current]]:font-semibold [&[aria-current]]:text-accent-strong";
            return (
              <li key={semana.numero}>
                {primeraClase ? (
                  <Link
                    to={`/estudio/clase/${primeraClase.id}`}
                    aria-current={activa ? "true" : undefined}
                    className={`${clasesBase} hover:bg-canvas hover:text-ink`}
                  >
                    {contenido}
                  </Link>
                ) : (
                  <span className={clasesBase}>{contenido}</span>
                )}
                {activa && semana.clases.length > 0 && (
                  <div className="mt-1 mb-2 border-t border-border pt-2">
                    <p className="m-0 px-2 font-mono text-[0.6rem] tracking-[0.1em] text-slate uppercase">
                      Clases de la semana
                    </p>
                    <ul className="mt-1 grid gap-0.5 pl-2">
                      {semana.clases.map((otra) => (
                        <li key={otra.id}>
                          <Link
                            to={`/estudio/clase/${otra.id}`}
                            aria-current={otra.id === clase.id ? "page" : undefined}
                            className="block min-w-0 rounded-lg px-2 py-1.5 text-[0.78rem] leading-snug break-words text-steel transition-colors duration-150 hover:bg-canvas hover:text-ink [&[aria-current=page]]:border [&[aria-current=page]]:border-border [&[aria-current=page]]:bg-surface [&[aria-current=page]]:font-semibold [&[aria-current=page]]:text-ink"
                          >
                            {otra.titulo}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Zona 2: la clase en una columna de lectura de 760px como máximo. */}
      <article className="mx-auto grid w-full min-w-0 max-w-[760px] gap-6 lg:col-start-2 lg:row-start-1">
        <header className="grid gap-3">
          <Link
            to="/estudio"
            className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.72rem] text-slate hover:text-accent-strong"
          >
            <ArrowLeft size={15} aria-hidden="true" /> Índice de semanas
          </Link>
          <h1 className="m-0 text-[clamp(1.6rem,2.2vw+0.8rem,2.05rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance text-ink">
            {clase.titulo}
          </h1>
          <p className="m-0 font-mono text-[0.72rem] text-slate">
            Semana {clase.week} · {clase.secciones.length}{" "}
            {clase.secciones.length === 1 ? "bloque" : "bloques"} de material
          </p>
          {lede && (
            <p className="m-0 max-w-[65ch] text-[0.95rem] leading-[1.65] text-steel">{lede}</p>
          )}
        </header>

        {clase.secciones.map((bloque, indice) => (
          <section
            key={bloque.id}
            aria-labelledby={`bloque-${bloque.id}`}
            className="grid gap-2.5 border-t border-border pt-5"
          >
            <h2
              id={`bloque-${bloque.id}`}
              className="m-0 text-[0.95rem] font-semibold tracking-[-0.01em] text-ink"
            >
              {bloque.titulo}
            </h2>
            {/* El resumen del primer bloque es la entradilla de la clase: no se repite. */}
            {indice > 0 && (
              <p className="m-0 max-w-[65ch] text-[0.9rem] leading-[1.65] font-medium text-ink">
                {bloque.resumen}
              </p>
            )}
            {esCodigo(bloque) ? (
              <CodigoPseInt
                codigo={bloque.cuerpo}
                className="overflow-x-auto bg-ink/[0.04] px-4 py-3.5 text-[0.78rem]"
              />
            ) : (
              <p className="m-0 max-w-[65ch] whitespace-pre-line text-[0.9rem] leading-[1.7] text-steel">
                {bloque.cuerpo}
              </p>
            )}
          </section>
        ))}
      </article>

      {/* Zona 3: el tutor, pegado al costado en escritorio y debajo en pantallas angostas. */}
      <div className="lg:col-start-2 lg:row-start-2 xl:sticky xl:top-[4.5rem] xl:col-start-3 xl:row-start-1 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto">
        <TutorPanel classId={clase.id} />
      </div>
    </div>
  );
}
