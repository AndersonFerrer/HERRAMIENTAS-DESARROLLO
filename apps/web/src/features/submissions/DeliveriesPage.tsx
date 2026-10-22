import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@algo/ui";
import type { Assignment, Submission } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { contarIncidencias, listarEntregas } from "../evaluation/store";
import "./DeliveriesPage.css";

export default function DeliveriesPage() {
  const { user } = useAuth();
  const { assignments } = useServices();
  const [entregas, setEntregas] = useState<Submission[] | null>(null);
  const [titulos, setTitulos] = useState<Record<string, Assignment>>({});

  useEffect(() => {
    setEntregas(listarEntregas(user?.id ?? ""));
    assignments
      .listForAlumno(user?.id ?? "")
      .then((all) =>
        setTitulos(Object.fromEntries(all.map((a) => [a.id, a]))),
      )
      .catch(() => undefined);
  }, [assignments, user?.id]);

  if (!entregas) {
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

      {entregas.length === 0 ? (
        <Card>
          <h2>Aún no entregas nada</h2>
          <p>
            Ve a <Link to="/evaluacion">Evaluación</Link> y entra a una sala
            para registrar tu primera entrega.
          </p>
        </Card>
      ) : (
        <div className="del__grid">
          {entregas.map((s) => {
            const a = titulos[s.assignmentId];
            const inc = contarIncidencias(s.id);
            return (
              <Card key={s.id} className="del__card">
                <span className="algo-mono del__tipo">
                  {a?.tipo?.toUpperCase() ?? "ACTIVIDAD"}
                </span>
                <h2>{a?.titulo ?? s.assignmentId}</h2>
                <p className="algo-mono del__meta">
                  Entregado: {new Date(s.entregadoEn).toLocaleString("es-PE")}
                </p>
                <p className="algo-mono del__meta">Incidencias: {inc}</p>
                <p className="del__nota">
                  Nota:{" "}
                  {s.notaManual === undefined ? (
                    <strong>Pendiente de revisión docente</strong>
                  ) : (
                    <strong className="algo-mono">{s.notaManual}</strong>
                  )}
                </p>
                {s.feedback && <p className="del__fb">{s.feedback}</p>}
                {s.detalleRubrica && s.detalleRubrica.length > 0 && (
                  <ul className="algo-mono del__rub">
                    {s.detalleRubrica.map((d) => (
                      <li key={d.criterioId}>
                        {d.nombre}: {d.puntaje}/{d.max}
                      </li>
                    ))}
                  </ul>
                )}
                <pre className="algo-mono del__code">{s.codigo}</pre>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
