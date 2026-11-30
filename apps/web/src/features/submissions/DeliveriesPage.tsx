import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@algo/ui";
import type { EntregaResumen } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import "./DeliveriesPage.css";

export default function DeliveriesPage() {
  const { user } = useAuth();
  const { entregas } = useServices();
  const [lista, setLista] = useState<EntregaResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    entregas
      .listarEntregas()
      .then((todas) => vivo && setLista(todas))
      .catch((causa) => {
        if (!vivo) return;
        setError(causa instanceof Error ? causa.message : "No se pudieron cargar tus entregas.");
        setLista([]);
      });
    return () => {
      vivo = false;
    };
  }, [entregas, user?.id]);

  if (!lista) {
    return (
      <div className="del__skel" aria-hidden="true">
        <span className="skel__line" />
        <span className="skel__line skel__line--short" />
      </div>
    );
  }

  return (
    <div className="del">
      <h1>Mis entregas</h1>
      <p className="algo-meta">Registro con fecha y hora</p>
      {error && <p role="alert">{error}</p>}

      {lista.length === 0 ? (
        <Card>
          <h2>Aún no entregas nada</h2>
          <p>
            Ve a <Link to="/evaluacion">Evaluación</Link> y entra a una sala
            para registrar tu primera entrega.
          </p>
        </Card>
      ) : (
        <div className="del__grid">
          {lista.map((entrega) => (
            <Card key={entrega.id} className="del__card">
              <span className="algo-mono del__tipo">
                {entrega.assignmentTipo.toUpperCase()}
              </span>
              <h2>{entrega.assignmentTitulo}</h2>
              <p className="algo-mono del__meta">
                Entregado: {new Date(entrega.entregadoEn).toLocaleString("es-PE")}
              </p>
              <p className="algo-mono del__meta">Incidencias: {entrega.incidencias}</p>
              <p className="del__nota">
                Nota:{" "}
                {entrega.notaFinal === undefined ? (
                  <strong>Pendiente de revisión docente</strong>
                ) : (
                  <strong className="algo-mono">{entrega.notaFinal}</strong>
                )}
              </p>
              {entrega.feedback && <p className="del__fb">{entrega.feedback}</p>}
              {entrega.detalleRubrica && entrega.detalleRubrica.length > 0 && (
                <ul className="algo-mono del__rub">
                  {entrega.detalleRubrica.map((detalle) => (
                    <li key={detalle.criterioId}>
                      {detalle.nombre}: {detalle.puntaje}/{detalle.max}
                    </li>
                  ))}
                </ul>
              )}
              <pre className="algo-mono del__code">{entrega.codigo}</pre>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
