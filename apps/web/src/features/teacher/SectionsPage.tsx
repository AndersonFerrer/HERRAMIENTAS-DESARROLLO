import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, ChevronRight, Pencil, Save } from "lucide-react";
import { Button, Card, Field } from "@algo/ui";
import type { CourseClass, SeccionResumen, Week } from "@algo/ports";
import { SECTIONS, USERS } from "@algo/mock-data";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import "./SectionsPage.css";

function EditorSeccion({
  classId,
  seccion,
  onGuardada,
}: {
  classId: string;
  seccion: { id: string; titulo: string; resumen: string; cuerpo: string };
  onGuardada: () => void;
}) {
  const { content } = useServices();
  const [abierto, setAbierto] = useState(false);
  const [titulo, setTitulo] = useState(seccion.titulo);
  const [resumen, setResumen] = useState(seccion.resumen);
  const [cuerpo, setCuerpo] = useState(seccion.cuerpo);
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function guardar() {
    setGuardando(true);
    setMsg(null);
    try {
      await content.updateClassSection(classId, seccion.id, {
        titulo: titulo.trim(),
        resumen: resumen.trim(),
        cuerpo: cuerpo.trim(),
      });
      setMsg("Sesión actualizada. Tus alumnos la ven de inmediato.");
      onGuardada();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="secc__sesion">
      <button
        type="button"
        className="secc__toggle"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
      >
        {abierto ? (
          <ChevronDown size={16} aria-hidden="true" />
        ) : (
          <ChevronRight size={16} aria-hidden="true" />
        )}{" "}
        {seccion.titulo}
      </button>
      {abierto && (
        <div className="secc__form">
          <Field label="Título de la sesión">
            <input
              className="algo-input"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
          </Field>
          <Field label="Resumen">
            <input
              className="algo-input"
              value={resumen}
              onChange={(e) => setResumen(e.target.value)}
            />
          </Field>
          <Field label="Cuerpo del material">
            <textarea
              className="algo-input secc__textarea"
              value={cuerpo}
              onChange={(e) => setCuerpo(e.target.value)}
              rows={5}
            />
          </Field>
          {msg && <p className="secc__ok" role="status">{msg}</p>}
          <Button onClick={guardar} disabled={guardando}>
            <span className="link-icon">
              <Save size={15} aria-hidden="true" />
              {guardando ? "Guardando…" : "Guardar sesión"}
            </span>
          </Button>
        </div>
      )}
    </div>
  );
}

export default function SectionsPage() {
  const { user } = useAuth();
  const { content, secciones: seccionesPort } = useServices();
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [listaSecciones, setListaSecciones] = useState<SeccionResumen[] | null>(null);
  const [semanaPedida, setSemanaPedida] = useState<number | null>(null);
  const [clasePedida, setClasePedida] = useState<string | null>(null);
  const [clase, setClase] = useState<CourseClass | null>(null);
  const [version, setVersion] = useState(0);

  const [editandoSec, setEditandoSec] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");

  useEffect(() => {
    seccionesPort
      .listarSecciones()
      .then(setListaSecciones)
      .catch(() => setListaSecciones([]));
  }, [seccionesPort]);

  useEffect(() => {
    content
      .listWeeks(user?.seccionIds[0] ?? "")
      .then(setWeeks)
      .catch(() => setWeeks([]));
  }, [content, user?.seccionIds]);

  const misSecciones = (listaSecciones ?? []).filter(
    (s) => !user?.seccionIds.length || user.seccionIds.includes(s.id),
  );

  // El listado de alumnos sigue viniendo de los datos mock: la API todavía no
  // expone matrículas. Se empareja por código para funcionar con ids reales.
  function alumnosDe(seccion: SeccionResumen) {
    const mock = SECTIONS.find((x) => x.codigo === seccion.codigo);
    const ids = new Set(
      [seccion.id, mock?.id].filter((x): x is string => Boolean(x)),
    );
    return USERS.filter(
      (u) => u.rol === "alumno" && u.seccionIds.some((id) => ids.has(id)),
    );
  }

  const semanas = weeks ?? [];
  const semana =
    semanas.find((w) => w.numero === semanaPedida) ?? semanas[0] ?? null;
  const clasesDeSemana = semana?.clases ?? [];
  const claseId =
    clasePedida && clasesDeSemana.some((c) => c.id === clasePedida)
      ? clasePedida
      : (clasesDeSemana[0]?.id ?? "");

  useEffect(() => {
    if (!claseId) {
      setClase(null);
      return;
    }
    let vivo = true;
    content
      .getClass(claseId)
      .then((c) => vivo && setClase(c))
      .catch(() => vivo && setClase(null));
    return () => {
      vivo = false;
    };
  }, [content, claseId, version]);

  function guardarCodigo(secId: string) {
    const s = SECTIONS.find((x) => x.id === secId);
    if (s && codigo.trim()) s.codigo = codigo.trim();
    setEditandoSec(null);
  }

  return (
    <div className="secc">
      <h1>Mis secciones</h1>
      <p className="algo-meta">Grupos y material por semana</p>

      <div className="secc__grid">
        {misSecciones.map((s) => {
          const alumnos = alumnosDe(s);
          return (
            <Card key={s.id}>
              <span className="algo-mono secc__tag">{s.codigo}</span>
              {editandoSec === s.id ? (
                <div className="secc__form">
                  <Field label="Código de sección">
                    <input
                      className="algo-input"
                      value={codigo}
                      onChange={(e) => setCodigo(e.target.value)}
                    />
                  </Field>
                  <Button onClick={() => guardarCodigo(s.id)}>Guardar</Button>
                </div>
              ) : (
                <>
                  <h3>
                    {s.codigo} · {s.horario}
                  </h3>
                  <p>
                    {alumnos.length} alumno(s):{" "}
                    {alumnos.map((a) => a.nombre).join(", ") || "sin alumnos registrados"}
                  </p>
                  <p>
                    <Link
                      to={`/docente/secciones/${s.id}/notas`}
                      className="link-icon"
                    >
                      Registro de notas <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </p>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setCodigo(s.codigo);
                      setEditandoSec(s.id);
                    }}
                  >
                    <span className="link-icon">
                      <Pencil size={15} aria-hidden="true" /> Modificar sección
                    </span>
                  </Button>
                </>
              )}
            </Card>
          );
        })}
      </div>

      <h2>Sesiones de material por semana</h2>
      <p className="secc__sub">
        Modifica el contenido autorizado que ven tus alumnos en modo estudio.
        Cambia títulos, resúmenes o ejemplos ejecutables.
      </p>

      <div className="secc__cols">
        <Card>
          <Field label="Semana">
            <select
              className="algo-select"
              value={semana?.numero ?? ""}
              onChange={(e) => {
                setSemanaPedida(Number(e.target.value));
                setClasePedida(null);
              }}
            >
              {semanas.map((w) => (
                <option key={w.numero} value={w.numero}>
                  {w.titulo}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Clase">
            <select
              className="algo-select"
              value={claseId}
              onChange={(e) => setClasePedida(e.target.value)}
            >
              {clasesDeSemana.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titulo}
                </option>
              ))}
            </select>
          </Field>
        </Card>

        <div>
          {!weeks ? (
            <p>Cargando clases…</p>
          ) : !claseId ? (
            <p>Esta semana no tiene clases disponibles.</p>
          ) : !clase ? (
            <p>Cargando clase…</p>
          ) : (
            clase.secciones.map((s) => (
              <EditorSeccion
                key={`${s.id}-${version}`}
                classId={clase.id}
                seccion={s}
                onGuardada={() => setVersion((v) => v + 1)}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
