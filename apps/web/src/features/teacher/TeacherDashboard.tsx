import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Card } from "@algo/ui";
import { SECTIONS } from "@algo/mock-data";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { listarTodas } from "../evaluation/store";
import "./TeacherDashboard.css";

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { assignments } = useServices();
  const [stats, setStats] = useState({ actividades: 0, pendientes: 0 });

  const secciones = SECTIONS.filter((s) => user?.seccionIds.includes(s.id));

  useEffect(() => {
    let vivo = true;
    assignments
      .listForDocente(user?.id ?? "")
      .then((all) => {
        if (!vivo) return;
        const ids = new Set(all.map((a) => a.id));
        const pendientes = listarTodas().filter(
          (s) => ids.has(s.assignmentId) && s.notaManual === undefined,
        ).length;
        setStats({ actividades: all.length, pendientes });
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [assignments, user?.id]);

  return (
    <div className="tdoc">
      <h1>Resumen de tus cursos</h1>
      <p className="algo-meta">Docente · {user?.nombre}</p>
      <p className="tdoc__sub">
        Administras {secciones.length} secciones. Programa actividades con
        tiempo máximo y califica las entregas manualmente.
      </p>

      <div className="tdoc__stats">
        <Card>
          <span className="algo-mono tdoc__num">{secciones.length}</span>
          <p>Secciones a cargo</p>
          <Link to="/docente/secciones" className="link-icon">
            Ver secciones <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Card>
        <Card>
          <span className="algo-mono tdoc__num">{stats.actividades}</span>
          <p>Actividades publicadas</p>
          <Link to="/docente/actividades" className="link-icon">
            Programar <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Card>
        <Card>
          <span className="algo-mono tdoc__num">{stats.pendientes}</span>
          <p>Entregas sin calificar</p>
          <Link to="/docente/revisiones" className="link-icon">
            Revisar <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Card>
      </div>
    </div>
  );
}
