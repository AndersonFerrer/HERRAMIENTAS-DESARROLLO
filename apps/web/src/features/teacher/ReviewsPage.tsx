import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Card } from "@algo/ui";
import type { EntregaResumen } from "@algo/ports";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";
import "./ReviewsPage.css";

export default function ReviewsPage() {
  const { entregas } = useServices();
  const { section, sectionId } = useTeacherSection();
  const [pendientes, setPendientes] = useState<EntregaResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    setPendientes(null);
    entregas
      .listarEntregasPorSeccion(sectionId)
      .then((todas) => {
        if (!vivo) return;
        setError(null);
        setPendientes(todas.filter((entrega) => !entrega.calificada));
      })
      .catch((causa) => {
        if (!vivo) return;
        setError(causa instanceof Error ? causa.message : "No se pudieron cargar las entregas.");
        setPendientes([]);
      });
    return () => {
      vivo = false;
    };
  }, [entregas, sectionId]);

  return (
    <div className="revs">
      <h1>Pendientes de calificar · {section?.codigo}</h1>
      <p className="algo-meta">Calificación manual por rúbrica</p>
      {error && <p role="alert">{error}</p>}

      {!pendientes ? (
        <p>Cargando…</p>
      ) : pendientes.length === 0 ? (
        <Card>
          <h2>Todo calificado</h2>
          <p>No hay entregas pendientes en esta sección.</p>
        </Card>
      ) : (
        <div className="revs__grid">
          {pendientes.map((entrega) => (
            <Card key={entrega.id}>
              <span className="algo-mono revs__tag">
                {entrega.assignmentTipo.toUpperCase()} · {entrega.assignmentTitulo}
              </span>
              <h3>{entrega.alumnoNombre}</h3>
              <p>
                <span className="algo-mono">
                  {new Date(entrega.entregadoEn).toLocaleString("es-PE")}
                </span>{" "}
                · {entrega.incidencias} incidencias
              </p>
              <Link
                to={`/docente/revision/${entrega.assignmentId}`}
                className="link-icon"
              >
                Calificar <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
