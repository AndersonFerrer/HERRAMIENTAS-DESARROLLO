import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Download } from "lucide-react";
import { Button, Card } from "@algo/ui";
import type { AlumnoResumen, Assignment, EntregaResumen } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";
import "./GradebookPage.css";

export default function GradebookPage() {
  const { seccionId = "" } = useParams();
  const { sectionId } = useTeacherSection();
  if (seccionId !== sectionId) {
    return <Navigate to={`/docente/secciones/${sectionId}/notas`} replace />;
  }
  return <Gradebook />;
}

function Gradebook() {
  const { user } = useAuth();
  const { assignments, secciones, entregas } = useServices();
  const { section, sectionId } = useTeacherSection();
  const [alumnos, setAlumnos] = useState<AlumnoResumen[] | null>(null);
  const [actividades, setActividades] = useState<Assignment[] | null>(null);
  const [lista, setLista] = useState<EntregaResumen[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    setError(null);
    Promise.all([
      secciones.listarAlumnos(sectionId),
      assignments.listForDocente(user?.id ?? "", sectionId),
      entregas.listarEntregasPorSeccion(sectionId),
    ])
      .then(([matricula, todas, calificadas]) => {
        if (!vivo) return;
        setAlumnos(matricula);
        setActividades(todas.filter((actividad) => actividad.seccionId === sectionId));
        setLista(calificadas);
      })
      .catch((causa) => {
        if (!vivo) return;
        setError(causa instanceof Error ? causa.message : "No se pudo cargar el registro de notas.");
        setAlumnos([]);
        setActividades([]);
        setLista([]);
      });
    return () => {
      vivo = false;
    };
  }, [assignments, secciones, entregas, sectionId, user?.id]);

  function entregaDe(alumnoId: string, assignmentId: string): EntregaResumen | undefined {
    return lista.find(
      (entrega) => entrega.alumnoId === alumnoId && entrega.assignmentId === assignmentId,
    );
  }

  function promedio(alumnoId: string): string {
    const notas = (actividades ?? [])
      .map((actividad) => entregaDe(alumnoId, actividad.id)?.notaFinal)
      .filter((nota): nota is number => nota !== undefined);
    if (notas.length === 0) return "—";
    return (notas.reduce((acc, nota) => acc + nota, 0) / notas.length).toFixed(1);
  }

  function exportarCSV() {
    if (!actividades || !alumnos) return;
    const head = ["Alumno", ...actividades.map((actividad) => actividad.titulo), "Promedio"];
    const filas = alumnos.map((alumno) => [
      alumno.nombre,
      ...actividades.map((actividad) => {
        const entrega = entregaDe(alumno.id, actividad.id);
        if (!entrega) return "sin entrega";
        return entrega.notaFinal === undefined ? "sin calificar" : String(entrega.notaFinal);
      }),
      promedio(alumno.id),
    ]);
    const csv = [head, ...filas]
      .map((fila) => fila.map((celda) => `"${celda.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `notas-${sectionId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="gb">
      <Link to="/docente/secciones" className="gb__back link-icon">
        <ArrowLeft size={16} aria-hidden="true" /> Secciones
      </Link>
      <h1>
        Registro de notas · {section?.codigo}
      </h1>
      <p className="algo-meta">
        {alumnos?.length ?? "…"} alumnos · {actividades?.length ?? "…"} actividades
      </p>
      {error && <p role="alert">{error}</p>}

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
      ) : !alumnos || alumnos.length === 0 ? (
        <p>No hay alumnos activos en esta sección.</p>
      ) : (
        <div className="gb__scroll">
          <table className="gb__tabla">
            <thead>
              <tr>
                <th>Alumno</th>
                {actividades.map((actividad) => (
                  <th key={actividad.id}>
                    <Link to={`/docente/revision/${actividad.id}`}>{actividad.titulo}</Link>
                    <span className="algo-mono gb__tipo">{actividad.tipo}</span>
                  </th>
                ))}
                <th>Prom.</th>
              </tr>
            </thead>
            <tbody>
              {alumnos.map((alumno) => (
                <tr key={alumno.id}>
                  <td className="gb__alumno">{alumno.nombre}</td>
                  {actividades.map((actividad) => {
                    const entrega = entregaDe(alumno.id, actividad.id);
                    return (
                      <td key={actividad.id} className="algo-mono">
                        {!entrega ? (
                          <span className="gb__vacio">—</span>
                        ) : entrega.notaFinal === undefined ? (
                          <Link to={`/docente/revision/${actividad.id}`} className="gb__pend">
                            por calificar
                          </Link>
                        ) : (
                          <strong className={entrega.notaFinal < 11 ? "gb__jalado" : "gb__aprob"}>
                            {entrega.notaFinal}
                          </strong>
                        )}
                      </td>
                    );
                  })}
                  <td className="algo-mono">
                    <strong>{promedio(alumno.id)}</strong>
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
