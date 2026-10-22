import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Card } from "@algo/ui";
import type { Assignment, Submission } from "@algo/ports";
import { USERS } from "@algo/mock-data";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { contarIncidencias, listarTodas } from "../evaluation/store";
import "./ReviewsPage.css";

export default function ReviewsPage() {
  const { user } = useAuth();
  const { assignments } = useServices();
  const [pendientes, setPendientes] = useState<
    Array<{ entrega: Submission; actividad: Assignment }> | null
  >(null);

  useEffect(() => {
    let vivo = true;
    assignments
      .listForDocente(user?.id ?? "")
      .then((all) => {
        if (!vivo) return;
        const porId = new Map(all.map((a) => [a.id, a]));
        const lista = listarTodas()
          .filter((s) => porId.has(s.assignmentId) && s.notaManual === undefined)
          .map((s) => ({ entrega: s, actividad: porId.get(s.assignmentId)! }));
        setPendientes(lista);
      })
      .catch(() => vivo && setPendientes([]));
    return () => {
      vivo = false;
    };
  }, [assignments, user?.id]);

  return (
    <div className="revs">
      <h1>Pendientes de calificar</h1>
      <p className="algo-meta">Calificación manual por rúbrica</p>

      {!pendientes ? (
        <p>Cargando…</p>
      ) : pendientes.length === 0 ? (
        <Card>
          <h2>Todo calificado</h2>
          <p>No hay entregas pendientes en tus secciones.</p>
        </Card>
      ) : (
        <div className="revs__grid">
          {pendientes.map(({ entrega, actividad }) => (
            <Card key={entrega.id}>
              <span className="algo-mono revs__tag">
                {actividad.tipo.toUpperCase()} · {actividad.seccionId}
              </span>
              <h3>{actividad.titulo}</h3>
              <p>
                {USERS.find((u) => u.id === entrega.alumnoId)?.nombre ??
                  entrega.alumnoId}{" "}
                ·{" "}
                <span className="algo-mono">
                  {new Date(entrega.entregadoEn).toLocaleString("es-PE")}
                </span>{" "}
                · {contarIncidencias(entrega.id)} incidencias
              </p>
              <Link to={`/docente/revision/${actividad.id}`} className="link-icon">
                Calificar <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
