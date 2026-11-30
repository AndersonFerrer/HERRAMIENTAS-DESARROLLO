import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { SearchX } from "lucide-react";
import type { Week } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";

/** El título real ya empieza con "Semana 4 — "; el número se muestra aparte. */
function tituloSinNumero(titulo: string, numero: number): string {
  return titulo.replace(new RegExp(`^Semana\\s*${numero}\\s*[—–-]\\s*`, "i"), "");
}

function bloquesDe(semana: Week): number {
  return semana.clases.reduce((total, clase) => total + clase.secciones.length, 0);
}

function Esqueleto() {
  return (
    <div className="grid gap-6">
      <p className="m-0 font-mono text-[0.72rem] text-slate">Estudio · cargando semanas…</p>
      <div className="grid gap-3 lg:grid-cols-2" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="grid gap-2 rounded-card border border-border bg-surface p-4">
            <span className="h-3 w-1/4 animate-pulse rounded-md bg-ink/[0.08]" />
            <span className="h-4 w-3/4 animate-pulse rounded-md bg-ink/[0.06]" />
            <span className="h-3.5 animate-pulse rounded-md bg-ink/[0.06]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function StudyIndexPage() {
  const { user } = useAuth();
  const { content } = useServices();
  const seccionId = user?.seccionIds[0] ?? "";
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("");

  useEffect(() => {
    let vivo = true;
    content
      .listWeeks(seccionId)
      .then((w) => vivo && setWeeks(w))
      .catch((e: unknown) =>
        vivo && setError(e instanceof Error ? e.message : "No se pudo cargar el contenido."),
      );
    return () => {
      vivo = false;
    };
  }, [content, seccionId]);

  const visibles = useMemo(() => {
    if (!weeks) return [];
    const q = filtro.trim().toLowerCase();
    if (!q) return weeks;
    return weeks.filter((w) => w.titulo.toLowerCase().includes(q));
  }, [weeks, filtro]);

  /** Primera semana con material cargado: es el punto de entrada real del curso. */
  const entrada = useMemo(() => {
    const semana = weeks?.find((w) => bloquesDe(w) > 0);
    return semana?.numero ?? null;
  }, [weeks]);

  if (error) {
    return (
      <div className="grid gap-3 rounded-card border border-border bg-surface p-5">
        <h1 className="m-0 text-[1.6rem] font-extrabold tracking-[-0.025em] text-ink">
          Contenido autorizado del curso
        </h1>
        <p role="alert" className="m-0 border-l-[3px] border-rose pl-3 text-[0.9rem] text-ink">
          {error}
        </p>
      </div>
    );
  }
  if (!weeks) return <Esqueleto />;

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="m-0 text-[clamp(1.6rem,2.2vw+0.8rem,2.05rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">
          Contenido autorizado del curso
        </h1>
        <p className="m-0 font-mono text-[0.72rem] text-slate">
          {weeks.length} semanas · Sección {seccionId}
        </p>
        <p className="m-0 max-w-[65ch] text-[0.9rem] leading-[1.65] text-steel">
          Organizado por semanas, clases y secciones. Abre una clase para leer el material y
          consultar al tutor con referencias.
        </p>
      </header>

      <div className="grid max-w-[480px] gap-1.5">
        <label
          htmlFor="filtro-semanas"
          className="font-mono text-[0.62rem] tracking-[0.1em] text-slate uppercase"
        >
          Filtrar semanas
        </label>
        <input
          id="filtro-semanas"
          className="algo-input"
          type="search"
          placeholder="Filtrar semanas, ej: condicionales, arreglos…"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
        />
      </div>

      {visibles.length === 0 ? (
        <div className="grid max-w-[560px] gap-2 rounded-card border border-border bg-surface p-5">
          <SearchX size={18} className="text-slate" aria-hidden="true" />
          <h2 className="m-0 text-base font-semibold text-ink">Sin resultados</h2>
          <p className="m-0 text-[0.88rem] leading-[1.6] text-steel">
            Ninguna semana coincide con “{filtro}”. Prueba con “bucles”, “arreglos” o limpia el
            filtro.
          </p>
        </div>
      ) : (
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {visibles.map((semana) => {
            const bloques = bloquesDe(semana);
            const esEntrada = semana.numero === entrada;
            return (
              <li key={semana.numero} className="h-full">
                <section
                  aria-labelledby={`semana-${semana.numero}`}
                  className="grid h-full content-start gap-2 rounded-card border border-border bg-surface p-4 shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]"
                >
                  <div className="flex items-baseline justify-between gap-3 font-mono text-[0.68rem] text-slate">
                    <span>S{String(semana.numero).padStart(2, "0")}</span>
                    <span>
                      {semana.clases.length}{" "}
                      {semana.clases.length === 1 ? "clase" : "clases"} ·{" "}
                      {bloques === 0 ? "sin material" : `${bloques} bloques`}
                    </span>
                  </div>
                  <h2
                    id={`semana-${semana.numero}`}
                    className="m-0 text-[0.95rem] leading-snug font-semibold tracking-[-0.01em] text-ink"
                  >
                    {tituloSinNumero(semana.titulo, semana.numero)}
                  </h2>
                  {esEntrada && (
                    <p className="m-0 font-mono text-[0.6rem] tracking-[0.1em] text-accent-strong uppercase">
                      Empieza aquí
                    </p>
                  )}
                  <ul className="mt-1 grid gap-0.5">
                    {semana.clases.map((clase) => (
                      <li key={clase.id}>
                        <Link
                          to={`/estudio/clase/${clase.id}`}
                          className="-mx-1 flex items-start rounded-lg px-1 py-1 text-[0.82rem] leading-snug text-steel transition-colors duration-150 hover:bg-canvas hover:text-accent-strong"
                        >
                          {clase.titulo}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
