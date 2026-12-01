import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Card } from "@algo/ui";
import type { Assignment } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import "./PracticeListPage.css";

export default function PracticeListPage() {
  const { user } = useAuth();
  const { assignments } = useServices();
  const [items, setItems] = useState<Assignment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    assignments
      .listForAlumno(user?.id ?? "")
      .then((all) => vivo && setItems(all.filter((a) => a.tipo === "practica")))
      .catch((e: unknown) =>
        vivo && setError(e instanceof Error ? e.message : "No se pudieron cargar las prácticas."),
      );
    return () => {
      vivo = false;
    };
  }, [assignments, user?.id]);

  if (error) {
    return (
      <Card>
        <h1>Práctica</h1>
        <p role="alert">{error}</p>
      </Card>
    );
  }

  return (
    <div className="practice">
      <h1>Ejercicios sin nota</h1>
      <p className="algo-meta">Retroalimentación formativa · tutor disponible</p>
      <p className="practice__sub">
        Ejecuta, rompe, pregunta al tutor. Nada de lo que hagas aquí califica;
        todo te prepara para la evaluación.
      </p>

      {!items ? (
        <div className="practice__grid" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="study__skel">
              <span className="skel__line" />
              <span className="skel__line skel__line--short" />
            </div>
          ))}
        </div>
      ) : (
        <div className="practice__grid">
          <Card className="practice__card practice__card--libre">
            <span className="algo-mono practice__tag">Libre</span>
            <h2>Patio de juegos PSeInt</h2>
            <p>
              Editor vacío con plantilla base y tutor disponible. Aquí no se
              entrega nada y no cuenta para la nota.
            </p>
            <Link to="/practica/libre" className="link-icon">
              Abrir editor <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </Card>
          {items.map((a) => (
            <Card key={a.id} className="practice__card">
              <span className="algo-mono practice__tag">{a.tipo}</span>
              <h2>{a.titulo}</h2>
              <p>{a.instrucciones}</p>
              <Link to={`/practica/${a.id}`} className="link-icon">
                Resolver <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Card>
          ))}
          {items.length === 0 && (
            <Card>
              <h2>Sin prácticas asignadas</h2>
              <p>Usa el patio de juegos libre mientras tu docente publica.</p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
