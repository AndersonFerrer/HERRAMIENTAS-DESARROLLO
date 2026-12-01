import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Copy,
  Lock,
  Pause,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  Assignment,
  AssignmentType,
  EstadoActividad,
  RubricaCriterio,
  SeccionResumen,
} from "@algo/ports";
import { useTeacherSection } from "../../app/teacher-section";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";

const SUPERFICIE =
  "overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]";
const ETIQUETA = "font-mono text-[0.6rem] font-semibold tracking-[0.08em] uppercase text-slate";
const CAMPO =
  "w-full min-w-0 rounded-[8px] border border-border bg-canvas px-2.5 transition-colors duration-150 hover:border-[rgba(15,23,42,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const ENTRADA = `${CAMPO} min-h-10 text-[0.82rem] text-ink`;
const AREA = `${CAMPO} min-h-[96px] resize-y py-2 text-[0.82rem] leading-[1.6] text-ink`;
const BOTON_PRIMARIO =
  "inline-flex min-h-9 items-center gap-2 rounded-[9px] bg-accent-strong px-3.5 text-xs font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#1a45c0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";
const BOTON_SECUNDARIO =
  "inline-flex min-h-9 items-center gap-2 rounded-[9px] border border-border bg-surface px-3.5 text-xs font-semibold whitespace-nowrap text-ink transition-colors duration-150 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";
const ACCION =
  "inline-flex min-h-8 items-center gap-1.5 rounded-[7px] px-1.5 font-mono text-[0.66rem] font-semibold text-accent-strong transition-colors duration-150 hover:bg-canvas hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";
const ACCION_PELIGRO =
  "inline-flex min-h-8 items-center gap-1.5 rounded-[7px] px-1.5 font-mono text-[0.66rem] font-semibold text-rose transition-colors duration-150 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";
const PILDORA =
  "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[0.62rem] whitespace-nowrap";
const AVISO_ERROR = "m-0 border-l-[3px] border-rose pl-3 text-[0.78rem] leading-[1.5] text-ink";
const AVISO_OK =
  "m-0 border-l-[3px] border-emerald-strong pl-3 text-[0.78rem] leading-[1.5] text-ink";
const ENLACE = "text-accent-strong underline underline-offset-4 hover:text-accent";

const TONO_ESTADO: Record<EstadoActividad, string> = {
  borrador: "border-border text-steel",
  publicada: "border-[rgba(4,120,87,0.3)] bg-[rgba(5,150,105,0.07)] text-emerald-strong",
  cerrada: "border-[rgba(225,29,72,0.3)] text-rose",
};

function aInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const nuevoCriterio = (): RubricaCriterio => ({
  id: `rc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  nombre: "",
  maxPuntos: 5,
});

const ESTADO_LABEL: Record<EstadoActividad, string> = {
  borrador: "BORRADOR",
  publicada: "PUBLICADA",
  cerrada: "CERRADA",
};

const TIPO_LABEL: Record<AssignmentType, string> = {
  practica: "Práctica",
  tarea: "Tarea",
  examen: "Examen",
};

function DuplicarBox({
  actividad,
  secciones,
  onDuplicada,
}: {
  actividad: Assignment;
  secciones: SeccionResumen[];
  onDuplicada: () => void | Promise<void>;
}) {
  const { assignments } = useServices();
  const destinos = secciones.filter((s) => s.id !== actividad.seccionId);
  const [destino, setDestino] = useState(destinos[0]?.id ?? "");
  const [msg, setMsg] = useState<{ texto: string; error: boolean } | null>(null);
  const [copying, setCopying] = useState(false);

  if (destinos.length === 0) return null;

  async function onDuplicar() {
    if (!destino) return;
    setCopying(true);
    setMsg(null);
    try {
      await assignments.duplicar(actividad.id, destino);
      setMsg({
        texto: `Copiada como borrador a ${
          destinos.find((item) => item.id === destino)?.codigo ?? destino
        }.`,
        error: false,
      });
      await onDuplicada();
    } catch (cause) {
      setMsg({
        texto: cause instanceof Error ? cause.message : "No se pudo duplicar.",
        error: true,
      });
    } finally {
      setCopying(false);
    }
  }

  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
      <select
        className="min-h-8 w-auto rounded-[7px] border border-border bg-canvas px-1.5 font-mono text-[0.66rem] text-steel transition-colors duration-150 hover:border-[rgba(15,23,42,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
        value={destino}
        onChange={(e) => {
          setDestino(e.target.value);
          setMsg(null);
        }}
        disabled={copying}
        aria-label="Sección destino del duplicado"
      >
        {destinos.map((s) => (
          <option key={s.id} value={s.id}>
            {s.codigo}
          </option>
        ))}
      </select>
      <button type="button" className={ACCION} disabled={copying} onClick={onDuplicar}>
        <Copy size={13} aria-hidden="true" /> Duplicar
      </button>
      {msg && (
        <span
          role="status"
          className={`font-mono text-[0.62rem] leading-[1.5] ${
            msg.error ? "text-rose" : "text-emerald-strong"
          }`}
        >
          {msg.texto}
        </span>
      )}
    </span>
  );
}

export default function ActivitiesPage() {
  const { user } = useAuth();
  const { assignments, entregas } = useServices();
  const { sectionId: seccionId, section, sections: secciones } = useTeacherSection();
  const alive = useRef(true);
  const request = useRef(0);
  const [items, setItems] = useState<Assignment[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [conteos, setConteos] = useState<Record<string, number>>({});

  const [editingId, setEditingId] = useState<string | null>(null);
  const [tipo, setTipo] = useState<AssignmentType>("tarea");
  const [estado, setEstado] = useState<EstadoActividad>("borrador");
  const [titulo, setTitulo] = useState("");
  const [instrucciones, setInstrucciones] = useState("");
  const [inicio, setInicio] = useState(aInput(new Date().toISOString()));
  const [fin, setFin] = useState(
    aInput(new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()),
  );
  const [duracion, setDuracion] = useState("60");
  const [rubrica, setRubrica] = useState<RubricaCriterio[]>([]);
  const [creando, setCreando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const maxTotal = rubrica.reduce((acc, c) => acc + (Number(c.maxPuntos) || 0), 0);

  async function recargar() {
    const current = ++request.current;
    setListError(null);
    const response = await assignments.listForDocente(user?.id ?? "", seccionId);
    if (!alive.current || current !== request.current) return;
    const all = response.filter((activity) => activity.seccionId === seccionId);
    setItems(all);
    const deLaSeccion = await entregas.listarEntregasPorSeccion(seccionId);
    if (!alive.current || current !== request.current) return;
    const porActividad: Record<string, number> = {};
    for (const entrega of deLaSeccion) {
      porActividad[entrega.assignmentId] = (porActividad[entrega.assignmentId] ?? 0) + 1;
    }
    setConteos(porActividad);
  }

  useEffect(() => {
    alive.current = true;
    recargar().catch((cause) => alive.current && setListError(cause instanceof Error ? cause.message : "No se pudieron cargar las actividades."));
    return () => { alive.current = false; request.current += 1; };
    // Route content is keyed by sectionId, so a context change remounts all form state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seccionId]);

  function limpiarForm() {
    setEditingId(null);
    setTipo("tarea");
    setEstado("borrador");
    setTitulo("");
    setInstrucciones("");
    setDuracion("60");
    setRubrica([]);
    setInicio(aInput(new Date().toISOString()));
    setFin(aInput(new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()));
  }

  function onEditar(a: Assignment) {
    setEditingId(a.id);
    setTipo(a.tipo);
    setEstado(a.estado);
    setTitulo(a.titulo);
    setInstrucciones(a.instrucciones);
    setInicio(aInput(a.ventanaInicio));
    setFin(aInput(a.ventanaFin));
    setDuracion(a.duracionMin ? String(a.duracionMin) : "60");
    setRubrica(a.rubrica.map((c) => ({ ...c })));
    setMsg(null);
    setFormError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onGuardar(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setMsg(null);
    if (titulo.trim().length < 4) {
      setFormError("El título necesita al menos 4 caracteres.");
      return;
    }
    if (instrucciones.trim().length < 10) {
      setFormError("Describe la consigna con al menos 10 caracteres.");
      return;
    }
    const ini = new Date(inicio);
    const end = new Date(fin);
    if (Number.isNaN(ini.getTime()) || Number.isNaN(end.getTime()) || end <= ini) {
      setFormError("La ventana es inválida: el fin debe ser posterior al inicio.");
      return;
    }
    const dur = Number(duracion);
    if (!Number.isFinite(dur) || dur < 5 || dur > 480) {
      setFormError("El tiempo máximo va de 5 a 480 minutos.");
      return;
    }
    for (const c of rubrica) {
      if (!c.nombre.trim() || c.maxPuntos <= 0) {
        setFormError("Cada criterio necesita nombre y puntos mayores a 0.");
        return;
      }
    }
    if (maxTotal > 20) {
      setFormError(`La rúbrica suma ${maxTotal}: el máximo es 20 puntos.`);
      return;
    }
    setCreando(true);
    try {
      const payload = {
        tipo,
        estado,
        titulo: titulo.trim(),
        seccionId,
        instrucciones: instrucciones.trim(),
        ventanaInicio: ini.toISOString(),
        ventanaFin: end.toISOString(),
        duracionMin: dur,
        rubrica: rubrica.map((c) => ({
          ...c,
          nombre: c.nombre.trim(),
          maxPuntos: Number(c.maxPuntos),
        })),
      };
      if (editingId) {
        await assignments.actualizar(editingId, payload);
        if (!alive.current) return;
        setMsg("Actividad actualizada.");
      } else {
        await assignments.create(payload);
        if (!alive.current) return;
        setMsg(
          estado === "publicada"
            ? "Actividad publicada. Ya la ven tus alumnos."
            : "Borrador guardado. Publícala cuando esté lista.",
        );
      }
      limpiarForm();
      await recargar();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setCreando(false);
    }
  }

  async function onEstado(id: string, nuevo: EstadoActividad) {
    try {
      await assignments.actualizar(id, { estado: nuevo });
      if (alive.current) await recargar();
    } catch (cause) {
      if (alive.current) setFormError(cause instanceof Error ? cause.message : "No se pudo cambiar el estado.");
    }
  }

  async function onEliminar(id: string) {
    if (!confirm("¿Eliminar esta actividad? Solo se puede eliminar si no tiene entregas.")) return;
    try {
      await assignments.eliminar(id);
      if (!alive.current) return;
      if (editingId === id) limpiarForm();
      await recargar();
    } catch (cause) {
      if (alive.current) setFormError(cause instanceof Error ? cause.message : "No se pudo eliminar la actividad.");
    }
  }

  return (
    <div className="grid min-w-0 gap-5">
      <header className="grid min-w-0 gap-2">
        <h1 className="m-0 text-[clamp(1.6rem,2.2vw+0.6rem,2rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance text-ink">
          Prácticas, tareas y exámenes
        </h1>
        <p className="m-0 font-mono text-[0.72rem] text-slate">
          Sección {section?.codigo ?? "—"} · Programa con ventana y tiempo máximo
        </p>
      </header>

      {listError && (
        <p role="alert" className={AVISO_ERROR}>
          {listError}
        </p>
      )}

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(330px,0.9fr)]">
        <section aria-labelledby="lista-actividades" className={`min-w-0 ${SUPERFICIE}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
            <h2
              id="lista-actividades"
              className="m-0 text-[0.92rem] font-bold tracking-[-0.01em] text-ink"
            >
              Publicadas y borradores
            </h2>
            <span className="font-mono text-[0.64rem] text-slate">
              {items === null
                ? "…"
                : `${items.length} ${items.length === 1 ? "actividad" : "actividades"}`}
            </span>
          </div>

          {!items ? (
            <p role="status" className="m-0 px-4 py-4 text-sm text-steel">
              Cargando…
            </p>
          ) : items.length === 0 ? (
            <p className="m-0 px-4 py-4 text-sm leading-[1.6] text-steel">Sin actividades todavía.</p>
          ) : (
            /* Filas divididas por una línea de 1px: una sola superficie, no una rejilla de cards. */
            <ul className="m-0 grid list-none gap-0 p-0">
              {items.map((a) => (
                <li
                  key={a.id}
                  className="grid min-w-0 gap-2.5 border-t border-border px-4 py-3.5 first:border-t-0"
                >
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-5 gap-y-2">
                    <div className="grid min-w-0 gap-1.5">
                      <h3 className="m-0 min-w-0 text-[0.95rem] leading-snug font-semibold tracking-[-0.01em] break-words text-ink">
                        {a.titulo}
                      </h3>
                      <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={`${PILDORA} ${TONO_ESTADO[a.estado]} font-semibold`}>
                          {ESTADO_LABEL[a.estado]}
                        </span>
                        <span className={`${PILDORA} border-border text-steel`}>
                          {TIPO_LABEL[a.tipo]}
                        </span>
                        <span className="font-mono text-[0.66rem] text-steel">
                          {a.duracionMin ? `${a.duracionMin} min en sala` : "sin límite de tiempo"}
                        </span>
                      </p>
                      <p className="m-0 font-mono text-[0.66rem] leading-[1.5] break-words text-slate">
                        {new Date(a.ventanaInicio).toLocaleString("es-PE")} →{" "}
                        {new Date(a.ventanaFin).toLocaleString("es-PE")}
                      </p>
                    </div>
                    <div className="grid shrink-0 justify-items-end gap-0.5">
                      <span className="font-mono text-[1.3rem] leading-none tabular-nums text-ink">
                        {conteos[a.id] ?? 0}
                      </span>
                      <span className="font-mono text-[0.56rem] tracking-[0.08em] uppercase text-slate">
                        {(conteos[a.id] ?? 0) === 1 ? "entrega" : "entregas"}
                      </span>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-1.5 border-t border-dashed border-border pt-2.5">
                    <span className="font-mono text-[0.64rem] text-slate">
                      {a.rubrica.length === 0
                        ? "nota directa"
                        : `${a.rubrica.length} ${a.rubrica.length === 1 ? "criterio" : "criterios"} de rúbrica`}
                      {" · "}
                      <Link to={`/docente/revision/${a.id}`} className={`font-semibold ${ENLACE}`}>
                        Revisar
                      </Link>
                    </span>

                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
                      <button type="button" className={ACCION} onClick={() => onEditar(a)}>
                        <Pencil size={13} aria-hidden="true" /> Editar
                      </button>
                      {a.estado !== "publicada" && (
                        <button
                          type="button"
                          className={ACCION}
                          onClick={() => onEstado(a.id, "publicada")}
                        >
                          <Upload size={13} aria-hidden="true" /> Publicar
                        </button>
                      )}
                      {a.estado === "publicada" && (
                        <>
                          <button
                            type="button"
                            className={ACCION}
                            onClick={() => onEstado(a.id, "borrador")}
                          >
                            <Pause size={13} aria-hidden="true" /> Pausar
                          </button>
                          <button
                            type="button"
                            className={ACCION}
                            onClick={() => onEstado(a.id, "cerrada")}
                          >
                            <Lock size={13} aria-hidden="true" /> Cerrar
                          </button>
                        </>
                      )}
                      {a.estado === "cerrada" && (
                        <button
                          type="button"
                          className={ACCION}
                          onClick={() => onEstado(a.id, "publicada")}
                        >
                          <RotateCcw size={13} aria-hidden="true" /> Reabrir
                        </button>
                      )}
                      <button type="button" className={ACCION_PELIGRO} onClick={() => onEliminar(a.id)}>
                        <Trash2 size={13} aria-hidden="true" /> Eliminar
                      </button>
                      <DuplicarBox actividad={a} secciones={secciones} onDuplicada={recargar} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {items && items.length > 0 && (
            <p className="m-0 border-t border-border bg-canvas px-4 py-2.5 font-mono text-[0.62rem] leading-[1.5] text-slate">
              El contador de entregas es real: incluye las calificadas y las pendientes.
            </p>
          )}
        </section>

        <section
          aria-labelledby="form-actividad"
          className={`min-w-0 ${SUPERFICIE}`}
          aria-busy={creando || undefined}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
            <h2 id="form-actividad" className="m-0 text-[0.92rem] font-bold tracking-[-0.01em] text-ink">
              {editingId ? "Editar actividad" : "Programar actividad"}
            </h2>
            <span className="font-mono text-[0.62rem] text-slate">
              {section?.codigo ?? "sin sección"}
            </span>
          </div>

          <form onSubmit={onGuardar} className="grid gap-3 p-4">
            {/* En el panel lateral (lg+) los campos van uno debajo del otro: un select
                de estado no cabe a media columna. A ancho completo (sm–lg) sí caben dos. */}
            <div className="grid gap-3 sm:max-lg:grid-cols-2">
              <label className="grid min-w-0 gap-1.5">
                <span className={ETIQUETA}>Tipo</span>
                <select
                  className={ENTRADA}
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as AssignmentType)}
                >
                  <option value="practica">Práctica</option>
                  <option value="tarea">Tarea</option>
                  <option value="examen">Examen</option>
                </select>
              </label>
              <label className="grid min-w-0 gap-1.5">
                <span className={ETIQUETA}>Estado</span>
                <select
                  className={ENTRADA}
                  value={estado}
                  onChange={(e) => setEstado(e.target.value as EstadoActividad)}
                >
                  <option value="borrador">Borrador (oculta)</option>
                  <option value="publicada">Publicada</option>
                  <option value="cerrada">Cerrada (sin entregas)</option>
                </select>
              </label>
            </div>

            <label className="grid min-w-0 gap-1.5">
              <span className={ETIQUETA}>Título</span>
              <input
                className={ENTRADA}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Examen 2: bucles y arreglos"
              />
            </label>

            <label className="grid min-w-0 gap-1.5">
              <span className={ETIQUETA}>Sección activa</span>
              <input
                className={`${CAMPO} min-h-10 cursor-default text-[0.82rem] text-steel`}
                value={section?.codigo ?? ""}
                readOnly
              />
            </label>

            <div className="grid gap-3">
              <label className="grid min-w-0 gap-1.5">
                <span className={ETIQUETA}>Inicio</span>
                <input
                  className={ENTRADA}
                  type="datetime-local"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                />
              </label>
              <label className="grid min-w-0 gap-1.5">
                <span className={ETIQUETA}>Fin</span>
                <input
                  className={ENTRADA}
                  type="datetime-local"
                  value={fin}
                  onChange={(e) => setFin(e.target.value)}
                />
              </label>
            </div>

            <label className="grid min-w-0 gap-1.5">
              <span className={ETIQUETA}>Tiempo máximo en sala (minutos)</span>
              <input
                className={`${ENTRADA} max-w-[120px] tabular-nums`}
                type="number"
                min={5}
                max={480}
                value={duracion}
                onChange={(e) => setDuracion(e.target.value)}
              />
            </label>

            <label className="grid min-w-0 gap-1.5">
              <span className={ETIQUETA}>Consigna</span>
              <textarea
                className={AREA}
                value={instrucciones}
                onChange={(e) => setInstrucciones(e.target.value)}
                rows={4}
              />
            </label>

            <div className="grid gap-2.5 border-t border-border pt-3">
              <p className={`${ETIQUETA} m-0`}>
                Rúbrica · {maxTotal}/20 puntos
              </p>
              {rubrica.map((c) => (
                <div
                  key={c.id}
                  className="grid grid-cols-[minmax(0,1fr)_72px_auto] items-center gap-2"
                >
                  <input
                    className={ENTRADA}
                    value={c.nombre}
                    onChange={(e) =>
                      setRubrica((r) =>
                        r.map((x) => (x.id === c.id ? { ...x, nombre: e.target.value } : x)),
                      )
                    }
                    placeholder="Criterio, ej: Lógica condicional"
                    aria-label="Nombre del criterio"
                  />
                  <input
                    className={`${ENTRADA} text-center tabular-nums`}
                    type="number"
                    min={1}
                    max={20}
                    value={c.maxPuntos}
                    onChange={(e) =>
                      setRubrica((r) =>
                        r.map((x) =>
                          x.id === c.id ? { ...x, maxPuntos: Number(e.target.value) } : x,
                        ),
                      )
                    }
                    aria-label="Puntos máximos"
                  />
                  <button
                    type="button"
                    className={ACCION_PELIGRO}
                    onClick={() => setRubrica((r) => r.filter((x) => x.id !== c.id))}
                  >
                    Quitar
                  </button>
                </div>
              ))}
              <button
                type="button"
                className={`${BOTON_SECUNDARIO} w-fit`}
                onClick={() => setRubrica((r) => [...r, nuevoCriterio()])}
              >
                <Plus size={14} aria-hidden="true" /> Agregar criterio
              </button>
            </div>

            {formError && (
              <p className={AVISO_ERROR} role="alert">
                {formError}
              </p>
            )}
            {msg && (
              <p className={AVISO_OK} role="status">
                {msg}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3">
              <button type="submit" className={BOTON_PRIMARIO} disabled={creando}>
                <Save size={14} aria-hidden="true" />
                {creando ? "Guardando…" : editingId ? "Guardar cambios" : estado === "borrador" ? "Guardar borrador" : "Guardar actividad"}
              </button>
              {editingId && (
                <button type="button" className={BOTON_SECUNDARIO} onClick={limpiarForm} disabled={creando}>
                  Cancelar edición
                </button>
              )}
              {creando && (
                <span role="status" className="font-mono text-[0.62rem] text-slate">
                  Guardando en {section?.codigo ?? "la sección"}…
                </span>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
