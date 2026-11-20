import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Download } from "lucide-react";
import { Button, Card } from "@algo/ui";
import type { AlumnoResumen, Assignment, Submission } from "@algo/ports";
import { SECTIONS, USERS } from "@algo/mock-data";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { listarTodas } from "../evaluation/store";
import { useTeacherSection } from "../../app/teacher-section";
import "./GradebookPage.css";

export default function GradebookPage() {
  const { seccionId = "" } = useParams();
  const { backend } = useServices();
  const { sectionId } = useTeacherSection();
  if (seccionId !== sectionId) return <Navigate to={`/docente/secciones/${sectionId}/notas`} replace />;
  return backend === "http" ? <RealGradebookPage /> : <MockGradebookPage />;
}

function RealGradebookPage() {
  const { secciones } = useServices();
  const { section, sectionId } = useTeacherSection();
  const [students, setStudents] = useState<AlumnoResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    secciones.listarAlumnos(sectionId).then((loaded) => current && setStudents(loaded))
      .catch((cause) => current && setError(cause instanceof Error ? cause.message : "No se pudo cargar la matrícula."));
    return () => { current = false; };
  }, [secciones, sectionId]);
  return <div className="gb">
    <Link to="/docente/secciones">Volver a la sección</Link>
    <h1>Registro de notas · {section?.codigo}</h1>
    <p>La matrícula que ves es real. La conexión de entregas y calificaciones al backend está pendiente; todavía no se muestran ni exportan notas locales como reales.</p>
    {error ? <p role="alert">{error}</p> : students === null ? <p>Cargando alumnos…</p> : students.length === 0 ? <p>No hay alumnos activos en esta sección.</p> :
      <ul>{students.map((student) => <li key={student.id}>{student.nombre} · {student.email}</li>)}</ul>}
  </div>;
}

function MockGradebookPage() {
  const { seccionId = "" } = useParams();
  const { user } = useAuth();
  const { assignments } = useServices();
  const [actividades, setActividades] = useState<Assignment[] | null>(null);
  const [entregas, setEntregas] = useState<Submission[]>([]);

  const seccion = SECTIONS.find(
    (s) => s.id === seccionId && user?.seccionIds.includes(s.id),
  );
  const alumnos = useMemo(
    () =>
      USERS.filter((u) => u.rol === "alumno" && u.seccionIds.includes(seccionId)),
    [seccionId],
  );

  useEffect(() => {
    let vivo = true;
    assignments
      .listForDocente(user?.id ?? "")
      .then((all) => {
        if (!vivo) return;
        setActividades(all.filter((a) => a.seccionId === seccionId));
        setEntregas(
          listarTodas().filter((s) =>
            all.some((a) => a.id === s.assignmentId && a.seccionId === seccionId),
          ),
        );
      })
      .catch(() => vivo && setActividades([]));
    return () => {
      vivo = false;
    };
  }, [assignments, seccionId, user?.id]);

  function notaDe(alumnoId: string, assignmentId: string): Submission | undefined {
    return entregas.find(
      (s) => s.alumnoId === alumnoId && s.assignmentId === assignmentId,
    );
  }

  function promedio(alumnoId: string): string {
    const notas = (actividades ?? [])
      .map((a) => notaDe(alumnoId, a.id)?.notaManual)
      .filter((n): n is number => n !== undefined);
    if (notas.length === 0) return "—";
    return (notas.reduce((acc, n) => acc + n, 0) / notas.length).toFixed(1);
  }

  function exportarCSV() {
    if (!actividades) return;
    const head = ["Alumno", ...actividades.map((a) => a.titulo), "Promedio"];
    const filas = alumnos.map((al) => [
      al.nombre,
      ...actividades.map((a) => {
        const s = notaDe(al.id, a.id);
        if (!s) return "sin entrega";
        return s.notaManual === undefined ? "sin calificar" : String(s.notaManual);
      }),
      promedio(al.id),
    ]);
    const csv = [head, ...filas]
      .map((f) => f.map((c) => `"${c.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `notas-${seccionId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!seccion) {
    return (
      <Card>
        <h1>Sin acceso</h1>
        <p>Esta sección no está a tu cargo.</p>
        <Link to="/docente/secciones" className="link-icon">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a secciones
        </Link>
      </Card>
    );
  }

  return (
    <div className="gb">
      <Link to="/docente/secciones" className="gb__back link-icon">
        <ArrowLeft size={16} aria-hidden="true" /> Secciones
      </Link>
      <h1>{alumnos.length} alumnos · {actividades?.length ?? "…"} actividades</h1>
      <p className="algo-meta">
        Registro de notas · {seccion.codigo} · {seccion.horario}
      </p>

      <div className="gb__actions">
        <Button variant="ghost" onClick={exportarCSV}>
          <span className="link-icon">
            <Download size={15} aria-hidden="true" /> Exportar CSV
          </span>
        </Button>
      </div>

      {!actividades ? (
        <p>Cargando…</p>
      ) : actividades.length === 0 ? (
        <Card>
          <h2>Sin actividades en esta sección</h2>
          <p>
            <Link to="/docente/actividades" className="link-icon">
              Programa la primera <ArrowRight size={16} aria-hidden="true" />
            </Link>{" "}
            o duplica una existente desde otra sección.
          </p>
        </Card>
      ) : (
        <div className="gb__scroll">
          <table className="gb__tabla">
            <thead>
              <tr>
                <th>Alumno</th>
                {actividades.map((a) => (
                  <th key={a.id}>
                    <Link to={`/docente/revision/${a.id}`}>{a.titulo}</Link>
                    <span className="algo-mono gb__tipo">{a.tipo}</span>
                  </th>
                ))}
                <th>Prom.</th>
              </tr>
            </thead>
            <tbody>
              {alumnos.map((al) => (
                <tr key={al.id}>
                  <td className="gb__alumno">{al.nombre}</td>
                  {actividades.map((a) => {
                    const s = notaDe(al.id, a.id);
                    return (
                      <td key={a.id} className="algo-mono">
                        {!s ? (
                          <span className="gb__vacio">—</span>
                        ) : s.notaManual === undefined ? (
                          <Link to={`/docente/revision/${a.id}`} className="gb__pend">
                            por calificar
                          </Link>
                        ) : (
                          <strong className={s.notaManual < 11 ? "gb__jalado" : "gb__aprob"}>
                            {s.notaManual}
                          </strong>
                        )}
                      </td>
                    );
                  })}
                  <td className="algo-mono">
                    <strong>{promedio(al.id)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
