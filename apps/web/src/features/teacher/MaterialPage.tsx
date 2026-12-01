import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronRight, Search } from "lucide-react";
import type { ClassSection, CourseClass, Week } from "@algo/ports";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";

const SUPERFICIE =
  "overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]";
const ETIQUETA =
  "font-mono text-[0.6rem] font-semibold tracking-[0.08em] uppercase text-slate";
const CAMPO =
  "w-full min-w-0 rounded-[8px] border border-border bg-canvas px-2.5 transition-colors duration-150 hover:border-[rgba(15,23,42,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const ENTRADA = `${CAMPO} min-h-10 text-[0.82rem] text-ink`;
const AREA = `${CAMPO} min-h-[140px] resize-y py-2 font-mono text-[0.78rem] leading-[1.7] text-ink`;
const BOTON_PRIMARIO =
  "inline-flex min-h-9 items-center gap-2 rounded-[9px] bg-accent-strong px-3.5 text-xs font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#1a45c0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60";

/** Un bloque de material con su propio estado de guardado: el de al lado no se entera. */
function BloqueEditor({
  classId,
  sectionId,
  codigo,
  bloque,
  indice,
  total,
}: {
  classId: string;
  sectionId: string;
  codigo: string;
  bloque: ClassSection;
  indice: number;
  total: number;
}) {
  const { content } = useServices();
  const [titulo, setTitulo] = useState(bloque.titulo);
  const [resumen, setResumen] = useState(bloque.resumen);
  const [cuerpo, setCuerpo] = useState(bloque.cuerpo);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function guardar() {
    const limpio = { titulo: titulo.trim(), resumen: resumen.trim(), cuerpo: cuerpo.trim() };
    if (!limpio.titulo || !limpio.resumen || !limpio.cuerpo) {
      setAviso({
        tipo: "error",
        texto: "Título, resumen y cuerpo son obligatorios: la API rechaza un campo vacío.",
      });
      return;
    }
    setGuardando(true);
    setAviso(null);
    try {
      const guardado = await content.updateClassSection(classId, sectionId, limpio);
      setTitulo(guardado.titulo);
      setResumen(guardado.resumen);
      setCuerpo(guardado.cuerpo);
      setAviso({ tipo: "ok", texto: `Guardado. Los alumnos de ${codigo} lo ven al recargar.` });
    } catch (causa) {
      setAviso({
        tipo: "error",
        texto: causa instanceof Error ? causa.message : "No se pudo guardar el bloque.",
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className={SUPERFICIE} aria-label={`Bloque ${titulo}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2.5">
        <b className="min-w-0 text-[0.85rem] font-bold break-words text-ink">{titulo}</b>
        <span className="font-mono text-[0.62rem] text-slate">
          bloque {indice + 1} de {total}
        </span>
      </div>

      <div className="grid gap-3 p-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5">
          <span className={ETIQUETA}>Título</span>
          <input
            value={titulo}
            maxLength={160}
            onChange={(evento) => setTitulo(evento.target.value)}
            className={ENTRADA}
          />
        </label>
        <label className="grid min-w-0 gap-1.5">
          <span className={ETIQUETA}>Resumen</span>
          <input
            value={resumen}
            maxLength={240}
            onChange={(evento) => setResumen(evento.target.value)}
            className={ENTRADA}
          />
        </label>
        <label className="grid min-w-0 gap-1.5 sm:col-span-2">
          <span className={ETIQUETA}>Cuerpo</span>
          <textarea
            value={cuerpo}
            maxLength={8000}
            spellCheck={false}
            rows={8}
            onChange={(evento) => setCuerpo(evento.target.value)}
            className={AREA}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border bg-canvas px-4 py-2.5">
        <div className="grid min-w-0 gap-1">
          <span className="font-mono text-[0.62rem] text-slate">
            Se guarda con tu sección activa: {codigo}
          </span>
          {aviso && (
            <span
              role={aviso.tipo === "error" ? "alert" : "status"}
              className={`border-l-[3px] pl-3 text-[0.76rem] leading-[1.5] text-ink ${
                aviso.tipo === "error" ? "border-rose" : "border-emerald-strong"
              }`}
            >
              {aviso.texto}
            </span>
          )}
        </div>
        <button type="button" onClick={() => void guardar()} disabled={guardando} className={BOTON_PRIMARIO}>
          {guardando ? "Guardando…" : "Guardar bloque"}
        </button>
      </div>
    </section>
  );
}

export default function MaterialPage() {
  const { seccionId = "" } = useParams();
  const { sectionId } = useTeacherSection();
  // Mismo patrón que el registro de notas: la URL manda sólo si coincide con la sección activa.
  if (seccionId !== sectionId) {
    return <Navigate to={`/docente/secciones/${sectionId}/material`} replace />;
  }
  return <Material />;
}

function Material() {
  const { content } = useServices();
  const { section, sectionId } = useTeacherSection();
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pedida, setPedida] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [abiertas, setAbiertas] = useState<Record<number, boolean>>({});
  const [courseClass, setCourseClass] = useState<CourseClass | null | undefined>(undefined);
  const [errorMaterial, setErrorMaterial] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    setError(null);
    setWeeks(null);
    content
      .listWeeks(sectionId)
      .then((semanas) => vigente && setWeeks(semanas))
      .catch((causa) => {
        if (!vigente) return;
        setError(causa instanceof Error ? causa.message : "No se pudo cargar el sílabo.");
        setWeeks([]);
      });
    return () => {
      vigente = false;
    };
  }, [content, sectionId]);

  const clases = (weeks ?? []).flatMap((semana) => semana.clases);
  const claseId = clases.some((clase) => clase.id === pedida) ? pedida! : clases[0]?.id ?? "";
  const claseActual = clases.find((clase) => clase.id === claseId) ?? null;
  const semana = (weeks ?? []).find((item) => item.clases.some((clase) => clase.id === claseId)) ?? null;

  useEffect(() => {
    if (!claseId) return;
    let vigente = true;
    setCourseClass(undefined);
    setErrorMaterial(null);
    content
      .getClass(claseId, sectionId)
      .then((cargada) => vigente && setCourseClass(cargada))
      .catch((causa) => {
        if (!vigente) return;
        setErrorMaterial(
          causa instanceof Error ? causa.message : "No se pudo cargar el material de la clase.",
        );
      });
    return () => {
      vigente = false;
    };
  }, [content, claseId, sectionId]);

  const consulta = busqueda.trim().toLowerCase();
  const semanasVisibles = (weeks ?? []).filter(
    (item) =>
      !consulta ||
      item.titulo.toLowerCase().includes(consulta) ||
      `semana ${item.numero}`.includes(consulta) ||
      item.clases.some((clase) => clase.titulo.toLowerCase().includes(consulta)),
  );
  const estaAbierta = (numero: number) =>
    abiertas[numero] ?? (consulta !== "" || numero === semana?.numero);

  const codigo = section?.codigo ?? "esta sección";
  const bloques = courseClass?.secciones.length ?? 0;

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <nav
        aria-label="Semanas y clases"
        className="grid min-w-0 content-start gap-2 lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overflow-x-clip lg:border-r lg:border-border lg:pr-4"
      >
        <h2 className={`m-0 px-1.5 ${ETIQUETA}`}>Semanas</h2>

        <label className="relative mx-1 block">
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate">
            <Search size={14} aria-hidden="true" />
          </span>
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar semana o clase"
            aria-label="Buscar semana o clase"
            className="min-h-9 w-full min-w-0 rounded-[8px] border border-border bg-canvas pr-2 pl-8 text-xs text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          />
        </label>

        {error ? (
          <p role="alert" className="m-0 px-1.5 text-[0.78rem] leading-[1.5] text-ink">
            {error}
          </p>
        ) : weeks === null ? (
          <div className="grid gap-2 px-1.5" aria-hidden="true">
            <span className="h-4 w-4/5 rounded bg-canvas" />
            <span className="h-4 w-3/5 rounded bg-canvas" />
            <span className="h-4 w-2/3 rounded bg-canvas" />
          </div>
        ) : semanasVisibles.length === 0 ? (
          <p className="m-0 px-1.5 text-[0.78rem] leading-[1.5] text-steel">
            Ningún resultado para «{busqueda.trim()}».
          </p>
        ) : (
          semanasVisibles.map((item) => (
            <div key={item.numero} className="grid min-w-0 gap-0.5">
              <button
                type="button"
                aria-expanded={estaAbierta(item.numero)}
                onClick={() =>
                  setAbiertas((previo) => ({ ...previo, [item.numero]: !estaAbierta(item.numero) }))
                }
                className="flex w-full items-start justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs leading-snug text-steel transition-colors duration-150 hover:bg-canvas hover:text-ink"
              >
                <span className="flex min-w-0 items-start gap-1.5">
                  <span className="pt-0.5 text-slate">
                    {estaAbierta(item.numero) ? (
                      <ChevronDown size={14} aria-hidden="true" />
                    ) : (
                      <ChevronRight size={14} aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 break-words">
                    <b className="font-semibold text-ink">Semana {item.numero}</b> · {item.titulo}
                  </span>
                </span>
                <span className="shrink-0 pt-0.5 font-mono text-[0.6rem] text-slate">
                  {item.clases.length}
                </span>
              </button>

              {estaAbierta(item.numero) && item.clases.length > 0 && (
                <div className="ml-2 grid gap-0.5 border-l border-border pl-2">
                  {item.clases.map((clase) => (
                    <button
                      key={clase.id}
                      type="button"
                      aria-current={clase.id === claseId ? "page" : undefined}
                      onClick={() => setPedida(clase.id)}
                      className="block min-w-0 rounded-[7px] px-2 py-1.5 text-left text-[0.72rem] leading-snug break-words text-steel transition-colors duration-150 hover:bg-canvas hover:text-ink [&[aria-current=page]]:border [&[aria-current=page]]:border-border [&[aria-current=page]]:bg-surface [&[aria-current=page]]:font-semibold [&[aria-current=page]]:text-ink"
                    >
                      {clase.titulo}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        <p className="mx-1.5 mt-2 mb-0 font-mono text-[0.62rem] leading-[1.6] text-slate">
          Editando el material de <b className="text-ink">{codigo}</b>. Cambiá de sección en la barra
          superior para editar otra.
        </p>
      </nav>

      {/* No es <main>: la página ya vive dentro del <main> del shell. */}
      <div className="grid min-w-0 content-start gap-4">
        <Link
          to="/docente/secciones"
          className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.72rem] text-accent-strong hover:text-accent"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Volver a la sección
        </Link>

        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid min-w-0 gap-2">
            <h1 className="m-0 text-[clamp(1.35rem,1.6vw+0.7rem,1.75rem)] leading-[1.15] font-extrabold tracking-[-0.02em] text-balance text-ink">
              {claseActual?.titulo ?? "Material de la sección"}
            </h1>
            <p className="m-0 font-mono text-[0.72rem] leading-[1.6] text-slate">
              Sección {codigo}
              {semana ? ` · Semana ${semana.numero}` : ""} ·{" "}
              {courseClass === undefined
                ? "cargando bloques…"
                : `${bloques} ${bloques === 1 ? "bloque" : "bloques"}`}{" "}
              · lo que edites acá lo ve {codigo}, no las demás secciones
            </p>
          </div>
        </header>

        {errorMaterial && (
          <p
            role="alert"
            className="m-0 border-l-[3px] border-rose pl-3 text-[0.85rem] leading-[1.6] text-ink"
          >
            {errorMaterial}
          </p>
        )}

        {weeks === null ? (
          <div className="grid gap-2 rounded-card border border-border bg-surface p-5" aria-hidden="true">
            <span className="h-4 w-1/3 rounded bg-canvas" />
            <span className="h-4 w-2/3 rounded bg-canvas" />
            <span className="h-20 w-full rounded bg-canvas" />
          </div>
        ) : !claseId ? (
          <p className="m-0 text-sm leading-[1.6] text-steel">
            El sílabo de este curso todavía no tiene clases. Cuando existan, el material se edita acá.
          </p>
        ) : courseClass === undefined ? (
          <div className="grid gap-2 rounded-card border border-border bg-surface p-5" aria-hidden="true">
            <span className="h-4 w-1/4 rounded bg-canvas" />
            <span className="h-4 w-2/3 rounded bg-canvas" />
            <span className="h-20 w-full rounded bg-canvas" />
          </div>
        ) : courseClass === null || courseClass.secciones.length === 0 ? (
          <div className={`grid min-w-0 justify-items-start gap-2 p-5 ${SUPERFICIE}`}>
            <h2 className="m-0 text-[0.92rem] font-bold text-ink">
              Esta clase no tiene material en {codigo}
            </h2>
            <p className="m-0 text-[0.85rem] leading-[1.6] text-steel">
              Acá sólo se editan los bloques que ya existen. El bloque nuevo se crea al cargar el
              material de la clase, no desde esta página.
            </p>
          </div>
        ) : (
          courseClass.secciones.map((bloque, indice) => (
            <BloqueEditor
              key={`${sectionId}-${claseId}-${bloque.id}`}
              classId={claseId}
              sectionId={sectionId}
              codigo={codigo}
              bloque={bloque}
              indice={indice}
              total={courseClass.secciones.length}
            />
          ))
        )}
      </div>
    </div>
  );
}
