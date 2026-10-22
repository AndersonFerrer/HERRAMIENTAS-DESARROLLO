import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Card } from "@algo/ui";
import type { Assignment } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { buscarEntrega } from "./store";
import "./EvaluationListPage.css";

export default function EvaluationListPage() {
  const { user } = useAuth();
  const { assignments } = useServices();
  const [items, setItems] = useState<Assignment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    assignments
      .listForAlumno(user?.id ?? "")
      .then((all) => vivo && setItems(all.filter((a) => a.tipo !== "practica")))
      .catch((e: unknown) =>
        vivo && setError(e instanceof Error ? e.message : "No se pudo cargar la evaluación."),
      );
    return () => {
      vivo = false;
    };
  }, [assignments, user?.id]);

  if (error) {
    return (
      <Card>
        <h1>Evaluación</h1>
        <p role="alert">{error}</p>
      </Card>
    );
  }

  return (
    <div className="eval">
      <h1>Tareas y exámenes</h1>
      <p className="algo-meta">Sin tutor · entrega registrada</p>
      <p className="eval__sub">
        En la sala no hay tutor. Cada entrega guarda fecha y hora. Si cambias
        de pestaña durante un examen se registra una incidencia para revisión
        de tu docente — no descalifica automáticamente.
      </p>

      {!items ? (
        <div className="eval__grid" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="study__skel">
              <span className="skel__line" />
              <span className="skel__line skel__line--short" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <h2>Nada pendiente</h2>
          <p>No tienes tareas ni exámenes en tu sección por ahora.</p>
        </Card>
      ) : (
        <div className="eval__grid">
          {items.map((a) => {
            const entregada = Boolean(buscarEntrega(a.id, user?.id ?? ""));
            return (
              <Card key={a.id} className="eval__card">
                <span className={`algo-mono eval__tipo eval__tipo--${a.tipo}`}>
                  {a.tipo === "examen" ? "EXAMEN" : "TAREA"}
                  {a.estado === "cerrada" ? " · CERRADA" : ""}
                  {entregada ? " · ENTREGADA" : ""}
                </span>
                <h2>{a.titulo}</h2>
                <p>{a.instrucciones}</p>
                <p className="algo-mono eval__ventana">
                  {a.ventanaInicio.slice(0, 10)} → {a.ventanaFin.slice(0, 10)}
                  {a.duracionMin ? ` · ${a.duracionMin} min en sala` : ""}
                </p>
                <Link to={`/evaluacion/${a.id}`} className="link-icon">
                  {entregada ? "Revisar / re-entregar" : "Entrar a la sala"}{" "}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
