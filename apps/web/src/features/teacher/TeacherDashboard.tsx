import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Card } from "@algo/ui";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";
import "./TeacherDashboard.css";

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { assignments, secciones } = useServices();
  const { section, sectionId } = useTeacherSection();
  const [stats, setStats] = useState<{ activities: number; students: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    Promise.all([assignments.listForDocente(user?.id ?? "", sectionId), secciones.listarAlumnos(sectionId)])
      .then(([activities, students]) => current && setStats({
        activities: activities.filter((activity) => activity.seccionId === sectionId && activity.estado === "publicada").length,
        students: students.length,
      }))
      .catch((cause) => current && setError(cause instanceof Error ? cause.message : "No se pudo cargar el resumen."));
    return () => { current = false; };
  }, [assignments, secciones, sectionId, user?.id]);

  return <div className="tdoc">
    <h1>Panel de {section?.codigo}</h1>
    <p className="algo-meta">Docente · {user?.nombre} · {section?.horario}</p>
    <p className="tdoc__sub">Toda la información de este panel corresponde a la sección activa.</p>
    {error && <p role="alert">{error}</p>}
    <div className="tdoc__stats">
      <Card><span className="algo-mono tdoc__num">{stats?.students ?? "…"}</span><p>Alumnos matriculados</p>
        <Link to="/docente/secciones" className="link-icon">Ver alumnos y material <ArrowRight size={16} aria-hidden="true" /></Link></Card>
      <Card><span className="algo-mono tdoc__num">{stats?.activities ?? "…"}</span><p>Actividades publicadas</p>
        <Link to="/docente/actividades" className="link-icon">Programar <ArrowRight size={16} aria-hidden="true" /></Link></Card>
    </div>
    <p>La conexión de entregas y calificaciones al backend está pendiente; aquí no se mezclan registros locales con actividades reales.</p>
  </div>;
}
