import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronRight, Plus, Search, Trash2 } from "lucide-react";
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
  "inline-flex min-h-9 items-center gap-2 rounded-[9px] bg-accent-strong px-3.5 text-xs font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#1a45c0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";
const BOTON_SECUNDARIO =
  "inline-flex min-h-9 items-center gap-2 rounded-[9px] border border-border bg-surface px-3.5 text-xs font-semibold whitespace-nowrap text-ink transition-colors duration-150 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";
const ACCION_PELIGRO =
  "inline-flex min-h-8 items-center gap-1.5 rounded-[7px] px-1.5 font-mono text-[0.66rem] font-semibold text-rose transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Alta de un bloque. El formulario nace vacío y sin reglas propias: lo que la API
 * rechace se muestra tal cual, igual que en el guardado de un bloque existente.
 */
function NuevoBloque({
  classId,
  sectionId,
  codigo,
  onCreado,
  onCancelar,
}: {
  classId: string;
  sectionId: string;
  codigo: string;
  onCreado: () => void;
  onCancelar: () => void;
}) {
  const { content } = useServices();
  const [titulo, setTitulo] = useState("");
  const [resumen, setResumen] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function crear(evento: FormEvent) {
    evento.preventDefault();
    setCreando(true);
    setError(null);
    try {
      // El resumen es opcional: vacío se omite y la API guarda el bloque sin él.
      await content.crearMaterial(classId, sectionId, {
        titulo,
        ...(resumen.trim() ? { resumen } : {}),
        cuerpo,
      });
      onCreado();
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo crear el bloque.");
    } finally {
      setCreando(false);
    }
  }

  return (
    <section
      aria-labelledby="nuevo-bloque"
      aria-busy={creando || undefined}
      className={SUPERFICIE}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2.5">
        <h2 id="nuevo-bloque" className="m-0 text-[0.85rem] font-bold text-ink">
          Nuevo bloque
        </h2>
        <span className="font-mono text-[0.62rem] text-slate">
          se crea con tu sección activa: {codigo}
        </span>
      </div>

      <form onSubmit={crear} className="grid gap-3 p-4 sm:grid-cols-2">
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
          <span className={ETIQUETA}>Resumen · opcional</span>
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
            maxLength={20000}
            spellCheck={false}
            rows={8}
            onChange={(evento) => setCuerpo(evento.target.value)}
            className={AREA}
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border pt-3 sm:col-span-2">
          <div className="grid min-w-0 gap-1">
            <span className="font-mono text-[0.62rem] text-slate">
              El bloque aparece al final de la clase en {codigo}
            </span>
            {creando && (
              <span role="status" className="font-mono text-[0.62rem] text-slate">
                Creando el bloque en {codigo}…
              </span>
            )}
            {error && (
              <span
                role="alert"
                className="border-l-[3px] border-rose pl-3 text-[0.76rem] leading-[1.5] text-ink"
              >
                {error}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button
              type="button"
              onClick={onCancelar}
              disabled={creando}
              className={BOTON_SECUNDARIO}
            >
              Cancelar
            </button>
            <button type="submit" disabled={creando} className={BOTON_PRIMARIO}>
              {creando ? "Creando…" : "Crear bloque"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

/** Un bloque de material con su propio estado de guardado: el de al lado no se entera. */
function BloqueEditor({
  classId,
  sectionId,
  codigo,
  bloque,
  indice,
  total,
  onEliminado,
}: {
  classId: string;
  sectionId: string;
  codigo: string;
  bloque: ClassSection;
  indice: number;
  total: number;
  onEliminado: () => void;
}) {
  const { content } = useServices();
  const [titulo, setTitulo] = useState(bloque.titulo);
  const [resumen, setResumen] = useState(bloque.resumen);
  const [cuerpo, setCuerpo] = useState(bloque.cuerpo);
  const [guardando, setGuardando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const nombreDelBloque = bloque.titulo.trim() || `bloque ${indice + 1}`;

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

  async function eliminar() {
    const confirmado = confirm(
      `¿Eliminar «${nombreDelBloque}» de ${codigo}? Los alumnos dejan de verlo y no se puede deshacer.`,
    );
    if (!confirmado) return;
    setEliminando(true);
    setAviso(null);
    try {
      await content.eliminarMaterial(classId, bloque.id);
      onEliminado();
    } catch (causa) {
      setAviso({
        tipo: "error",
        texto: causa instanceof Error ? causa.message : "No se pudo eliminar el bloque.",
      });
    } finally {
      setEliminando(false);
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <button
            type="button"
            onClick={() => void eliminar()}
            disabled={eliminando || guardando}
            aria-label={`Eliminar el bloque «${nombreDelBloque}»`}
            className={ACCION_PELIGRO}
          >
            <Trash2 size={13} aria-hidden="true" />
            {eliminando ? "Eliminando…" : "Eliminar"}
          </button>
          <button
            type="button"
            onClick={() => void guardar()}
            disabled={guardando || eliminando}
            className={BOTON_PRIMARIO}
          >
            {guardando ? "Guardando…" : "Guardar bloque"}
          </button>
        </div>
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
  const [abierto, setAbierto] = useState(false);
  // Crear o borrar un bloque reejecuta la carga de la clase sin tocar la navegación.
  const [recarga, setRecarga] = useState(0);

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
  }, [content, claseId, sectionId, recarga]);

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

        {weeks !== null && claseId !== "" && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className={`m-0 ${ETIQUETA}`}>Bloques de esta clase</span>
            {!abierto && (
              <button type="button" onClick={() => setAbierto(true)} className={BOTON_PRIMARIO}>
                <Plus size={14} aria-hidden="true" /> Nuevo bloque
              </button>
            )}
          </div>
        )}

        {weeks !== null && claseId !== "" && abierto && (
          <NuevoBloque
            key={`${sectionId}-${claseId}`}
            classId={claseId}
            sectionId={sectionId}
            codigo={codigo}
            onCreado={() => {
              setAbierto(false);
              setRecarga((n) => n + 1);
            }}
            onCancelar={() => setAbierto(false)}
          />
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
              Todavía no hay bloques acá. Creá el primero con «Nuevo bloque»: se guarda en {codigo}
              y tus alumnos lo ven al recargar.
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
              onEliminado={() => setRecarga((n) => n + 1)}
            />
          ))
        )}
      </div>
    </div>
  );
}
