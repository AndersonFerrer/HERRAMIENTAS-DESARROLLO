import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Card } from "@algo/ui";
import type { Assignment } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import TutorPanel from "../study/TutorPanel";
import PseudocodeEditor from "./PseudocodeEditor";
import "./PracticeEditorPage.css";

const PLANTILLA_PROMEDIOS = `Algoritmo Promedio3
  // Lee 3 notas y escribe el promedio
  Escribir "Ingresa nota 1"
  Leer n1
  Escribir "Ingresa nota 2"
  Leer n2
  Escribir "Ingresa nota 3"
  Leer n3
  Escribir "Calcula el promedio y muéstralo con Escribir"
FinAlgoritmo`;

export default function PracticeEditorPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { assignments } = useServices();
  const [tarea, setTarea] = useState<Assignment | null | undefined>(undefined);

  const esLibre = assignmentId === "libre";

  useEffect(() => {
    if (esLibre) {
      setTarea(null);
      return;
    }
    let vivo = true;
    assignments
      .listForAlumno(user?.id ?? "")
      .then((all) => vivo && setTarea(all.find((a) => a.id === assignmentId) ?? null))
      .catch(() => vivo && setTarea(null));
    return () => {
      vivo = false;
    };
  }, [assignments, assignmentId, esLibre, user?.id]);

  if (!esLibre && tarea === undefined) {
    return (
      <div className="pex__skel" aria-hidden="true">
        <span className="skel__line skel__line--short" />
        <span className="skel__line" />
      </div>
    );
  }
  if (!esLibre && tarea === null) {
    return (
      <Card>
        <h1>Práctica no encontrada</h1>
        <p>No pertenece a tu sección o no existe.</p>
        <Link to="/practica" className="link-icon">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a prácticas
        </Link>
      </Card>
    );
  }

  return (
    <div className="pex">
      <Link to="/practica" className="pex__back link-icon">
        <ArrowLeft size={16} aria-hidden="true" /> Prácticas
      </Link>
      <h1>{esLibre ? "Patio de juegos PSeInt" : tarea?.titulo}</h1>
      <p className="algo-meta">
        {esLibre ? "Práctica libre · sin nota" : `Práctica · ${tarea?.id}`}
      </p>
      {!esLibre && tarea && <p className="pex__consigna">{tarea.instrucciones}</p>}

      <div className="pex__layout">
        <PseudocodeEditor
          initialCode={esLibre ? undefined : PLANTILLA_PROMEDIOS}
        />
        <TutorPanel modo="practica" titulo="Pide una pista al tutor" />
      </div>
    </div>
  );
}
