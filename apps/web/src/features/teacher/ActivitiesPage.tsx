import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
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
import { Button, Card, Field } from "@algo/ui";
import type {
  Assignment,
  AssignmentType,
  EstadoActividad,
  RubricaCriterio,
  Section,
} from "@algo/ports";
import { SECTIONS } from "@algo/mock-data";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { listarTodas } from "../evaluation/store";
import "./ActivitiesPage.css";

function aInput(iso: string): string {
  return iso.slice(0, 16);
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

function DuplicarBox({
  actividad,
  secciones,
  onDuplicada,
}: {
  actividad: Assignment;
  secciones: Section[];
  onDuplicada: () => void;
}) {
  const { assignments } = useServices();
  const destinos = secciones.filter((s) => s.id !== actividad.seccionId);
  const [destino, setDestino] = useState(destinos[0]?.id ?? "");
  const [msg, setMsg] = useState<string | null>(null);

  if (destinos.length === 0) return null;

  async function onDuplicar() {
    if (!destino) return;
    const copia = await assignments.duplicar(actividad.id, destino);
    setMsg(`Copiada como borrador a ${destino}.`);
    onDuplicada();
    void copia;
  }

  return (
    <span className="acts__dup">
      <select
        className="algo-select acts__dup-sel"
        value={destino}
        onChange={(e) => {
          setDestino(e.target.value);
          setMsg(null);
        }}
        aria-label="Sección destino del duplicado"
      >
        {destinos.map((s) => (
          <option key={s.id} value={s.id}>
            {s.codigo}
          </option>
        ))}
      </select>
      <button type="button" className="acts__link link-icon" onClick={onDuplicar}>
        <Copy size={14} aria-hidden="true" /> Duplicar
      </button>
      {msg && <span className="algo-mono acts__dup-msg">{msg}</span>}
    </span>
  );
}

export default function ActivitiesPage() {
  const { user } = useAuth();
  const { assignments } = useServices();
  const [items, setItems] = useState<Assignment[] | null>(null);
  const [conteos, setConteos] = useState<Record<string, number>>({});

  const [editingId, setEditingId] = useState<string | null>(null);
  const [tipo, setTipo] = useState<AssignmentType>("tarea");
  const [estado, setEstado] = useState<EstadoActividad>("borrador");
  const [titulo, setTitulo] = useState("");
  const [seccionId, setSeccionId] = useState(user?.seccionIds[0] ?? "");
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

  const secciones = SECTIONS.filter((s) => user?.seccionIds.includes(s.id));
  const maxTotal = rubrica.reduce((acc, c) => acc + (Number(c.maxPuntos) || 0), 0);

  async function recargar() {
    const all = await assignments.listForDocente(user?.id ?? "");
    setItems(all);
    const todas = listarTodas();
    const porActividad: Record<string, number> = {};
    for (const s of todas) {
      if (all.some((a) => a.id === s.assignmentId)) {
        porActividad[s.assignmentId] = (porActividad[s.assignmentId] ?? 0) + 1;
      }
    }
    setConteos(porActividad);
  }

  useEffect(() => {
    recargar().catch(() => setItems([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setSeccionId(a.seccionId);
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
        setMsg("Actividad actualizada.");
      } else {
        await assignments.create(payload);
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
    await assignments.actualizar(id, { estado: nuevo });
    await recargar();
  }

  async function onEliminar(id: string) {
    if (!confirm("¿Eliminar esta actividad? Sus entregas locales se conservan.")) return;
    await assignments.eliminar(id);
    if (editingId === id) limpiarForm();
    await recargar();
  }

  return (
    <div className="acts">
      <h1>Prácticas, tareas y exámenes</h1>
      <p className="algo-meta">Programa con ventana y tiempo máximo</p>

      <div className="acts__cols">
        <section>
          <h2>Publicadas y borradores</h2>
          {!items ? (
            <p>Cargando…</p>
          ) : (
            <div className="acts__grid">
              {items.map((a) => (
                <Card key={a.id}>
                  <span className={`algo-mono acts__tag acts__tag--${a.estado}`}>
                    {ESTADO_LABEL[a.estado]} · {a.tipo.toUpperCase()} · {a.seccionId} ·{" "}
                    {a.duracionMin ? `${a.duracionMin} min` : "sin límite"}
                  </span>
                  <h3>{a.titulo}</h3>
                  <p className="algo-mono acts__ventana">
                    {new Date(a.ventanaInicio).toLocaleString("es-PE")} →{" "}
                    {new Date(a.ventanaFin).toLocaleString("es-PE")}
                  </p>
                  <p>
                    {conteos[a.id] ?? 0} entregas · {a.rubrica.length} criterios ·{" "}
                    <Link to={`/docente/revision/${a.id}`} className="link-icon">
                      Revisar <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </p>
                  <div className="acts__row-btns">
                    <button type="button" className="acts__link link-icon" onClick={() => onEditar(a)}>
                      <Pencil size={14} aria-hidden="true" /> Editar
                    </button>
                    {a.estado !== "publicada" && (
                      <button type="button" className="acts__link link-icon" onClick={() => onEstado(a.id, "publicada")}>
                        <Upload size={14} aria-hidden="true" /> Publicar
                      </button>
                    )}
                    {a.estado === "publicada" && (
                      <>
                        <button type="button" className="acts__link link-icon" onClick={() => onEstado(a.id, "borrador")}>
                          <Pause size={14} aria-hidden="true" /> Pausar
                        </button>
                        <button type="button" className="acts__link link-icon" onClick={() => onEstado(a.id, "cerrada")}>
                          <Lock size={14} aria-hidden="true" /> Cerrar
                        </button>
                      </>
                    )}
                    {a.estado === "cerrada" && (
                      <button type="button" className="acts__link link-icon" onClick={() => onEstado(a.id, "publicada")}>
                        <RotateCcw size={14} aria-hidden="true" /> Reabrir
                      </button>
                    )}
                    <button type="button" className="acts__del link-icon" onClick={() => onEliminar(a.id)}>
                      <Trash2 size={14} aria-hidden="true" /> Eliminar
                    </button>
                    <DuplicarBox actividad={a} secciones={secciones} onDuplicada={recargar} />
                  </div>
                </Card>
              ))}
              {items.length === 0 && <p>Sin actividades todavía.</p>}
            </div>
          )}
        </section>

        <Card className="acts__crear">
          <h2>{editingId ? "Editar actividad" : "Programar actividad"}</h2>
          <form onSubmit={onGuardar} className="acts__form">
            <div className="acts__row">
              <Field label="Tipo">
                <select
                  className="algo-select"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as AssignmentType)}
                >
                  <option value="practica">Práctica</option>
                  <option value="tarea">Tarea</option>
                  <option value="examen">Examen</option>
                </select>
              </Field>
              <Field label="Estado">
                <select
                  className="algo-select"
                  value={estado}
                  onChange={(e) => setEstado(e.target.value as EstadoActividad)}
                >
                  <option value="borrador">Borrador (oculta)</option>
                  <option value="publicada">Publicada</option>
                  <option value="cerrada">Cerrada (sin entregas)</option>
                </select>
              </Field>
            </div>
            <Field label="Título">
              <input
                className="algo-input"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Examen 2: bucles y arreglos"
              />
            </Field>
            <Field label="Sección">
              <select
                className="algo-select"
                value={seccionId}
                onChange={(e) => setSeccionId(e.target.value)}
              >
                {secciones.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.codigo}
                  </option>
                ))}
              </select>
            </Field>
            <div className="acts__row">
              <Field label="Inicio">
                <input
                  className="algo-input"
                  type="datetime-local"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                />
              </Field>
              <Field label="Fin">
                <input
                  className="algo-input"
                  type="datetime-local"
                  value={fin}
                  onChange={(e) => setFin(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Tiempo máximo en sala (minutos)">
              <input
                className="algo-input"
                type="number"
                min={5}
                max={480}
                value={duracion}
                onChange={(e) => setDuracion(e.target.value)}
              />
            </Field>
            <Field label="Consigna">
              <textarea
                className="algo-input acts__textarea"
                value={instrucciones}
                onChange={(e) => setInstrucciones(e.target.value)}
                rows={4}
              />
            </Field>

            <div className="acts__rubrica">
              <p className="algo-mono acts__rubrica-title">
                Rúbrica · {maxTotal}/20 puntos
              </p>
              {rubrica.map((c) => (
                <div key={c.id} className="acts__crit">
                  <input
                    className="algo-input"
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
                    className="algo-input acts__pts"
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
                    className="acts__del"
                    onClick={() => setRubrica((r) => r.filter((x) => x.id !== c.id))}
                  >
                    Quitar
                  </button>
                </div>
              ))}
              <Button
                variant="ghost"
                onClick={() => setRubrica((r) => [...r, nuevoCriterio()])}
              >
                <span className="link-icon">
                  <Plus size={15} aria-hidden="true" /> Agregar criterio
                </span>
              </Button>
            </div>

            {formError && <p className="acts__error" role="alert">{formError}</p>}
            {msg && <p className="acts__ok" role="status">{msg}</p>}
            <div className="acts__row-btns">
              <Button type="submit" disabled={creando}>
                <span className="link-icon">
                  <Save size={15} aria-hidden="true" />
                  {creando ? "Guardando…" : editingId ? "Guardar cambios" : "Publicar actividad"}
                </span>
              </Button>
              {editingId && (
                <Button variant="ghost" onClick={limpiarForm}>
                  Cancelar edición
                </Button>
              )}
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
