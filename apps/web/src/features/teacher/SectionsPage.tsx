import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, ChevronRight, Pencil, Save } from "lucide-react";
import { Button, Card, Field } from "@algo/ui";
import type { AlumnoResumen, CourseClass, Week } from "@algo/ports";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";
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
  const { content, secciones } = useServices();
  const { section, sectionId, reloadSections } = useTeacherSection();
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [students, setStudents] = useState<AlumnoResumen[] | null>(null);
  const [weekNumber, setWeekNumber] = useState<number | null>(null);
  const [requestedClass, setRequestedClass] = useState<string | null>(null);
  const [courseClass, setCourseClass] = useState<CourseClass | null>(null);
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(section?.codigo ?? "");
  const [schedule, setSchedule] = useState(section?.horario ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [classError, setClassError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    Promise.all([content.listWeeks(sectionId), secciones.listarAlumnos(sectionId)])
      .then(([loadedWeeks, loadedStudents]) => {
        if (!current) return;
        setWeeks(loadedWeeks);
        setStudents(loadedStudents);
      })
      .catch((cause) => current && setError(cause instanceof Error ? cause.message : "No se pudo cargar la sección."));
    return () => { current = false; };
  }, [content, secciones, sectionId]);

  const week = (weeks ?? []).find((item) => item.numero === weekNumber) ?? weeks?.[0];
  const classes = week?.clases ?? [];
  const classId = classes.some((item) => item.id === requestedClass) ? requestedClass! : classes[0]?.id ?? "";

  useEffect(() => {
    if (!classId) return;
    let current = true;
    setCourseClass(null);
    setClassError(null);
    content.getClass(classId, sectionId)
      .then((loaded) => current && setCourseClass(loaded))
      .catch((cause) => current && setClassError(cause instanceof Error ? cause.message : "No se pudo cargar el material."));
    return () => { current = false; };
  }, [content, classId, sectionId, version]);

  async function saveSection() {
    setSaving(true);
    setError(null);
    try {
      await secciones.actualizar(sectionId, { codigo: code.trim(), horario: schedule.trim() });
      await reloadSections();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la sección.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="secc">
      <h1>Sección {section?.codigo}</h1>
      <p className="algo-meta">Alumnos y material de la sección activa</p>
      {error && <p role="alert">{error}</p>}
      <Card>
        {editing ? <div className="secc__form">
          <Field label="Código de sección"><input className="algo-input" value={code} maxLength={10} onChange={(event) => setCode(event.target.value)} /></Field>
          <Field label="Horario"><input className="algo-input" value={schedule} maxLength={60} onChange={(event) => setSchedule(event.target.value)} /></Field>
          <Button onClick={() => void saveSection()} disabled={saving}>{saving ? "Guardando…" : "Guardar sección"}</Button>
          <Button variant="ghost" onClick={() => setEditing(false)} disabled={saving}>Cancelar</Button>
        </div> : <>
          <h2>{section?.codigo} · {section?.horario}</h2>
          <Button variant="ghost" onClick={() => setEditing(true)}><span className="link-icon"><Pencil size={15} aria-hidden="true" /> Modificar sección</span></Button>
        </>}
        <h2>Alumnos matriculados</h2>
        {students === null ? <p>Cargando alumnos…</p> : students.length === 0 ? <p>No hay alumnos activos matriculados en esta sección.</p> :
          <ul>{students.map((student) => <li key={student.id}><strong>{student.nombre}</strong> · {student.email}</li>)}</ul>}
        <Link to={`/docente/secciones/${sectionId}/notas`} className="link-icon">Registro de notas <ArrowRight size={16} aria-hidden="true" /></Link>
      </Card>
      <h2>Sesiones de material por semana</h2>
      <p className="secc__sub">Los cambios se guardan solo para {section?.codigo} y los ven sus alumnos.</p>
      <div className="secc__cols">
        <Card>
          <Field label="Semana"><select className="algo-select" value={week?.numero ?? ""} onChange={(event) => { setWeekNumber(Number(event.target.value)); setRequestedClass(null); }}>
            {(weeks ?? []).map((item) => <option key={item.numero} value={item.numero}>{item.titulo}</option>)}
          </select></Field>
          <Field label="Clase"><select className="algo-select" value={classId} onChange={(event) => setRequestedClass(event.target.value)}>
            {classes.map((item) => <option key={item.id} value={item.id}>{item.titulo}</option>)}
          </select></Field>
        </Card>
        <div>
          {classError ? <p role="alert">{classError}</p> : weeks === null ? <p>Cargando clases…</p> : !classId ? <p>No hay clases disponibles.</p> : !courseClass ? <p>Cargando material…</p> : courseClass.secciones.map((material) =>
            <EditorSeccion key={`${sectionId}-${classId}-${material.id}-${version}`} classId={classId} seccion={material} onGuardada={() => setVersion((previous) => previous + 1)} />)}
        </div>
      </div>
    </div>
  );
}
