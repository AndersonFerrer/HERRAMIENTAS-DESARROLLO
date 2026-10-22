import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Card } from "@algo/ui";
import type { CourseClass } from "@algo/ports";
import { useServices } from "../../app/service-context";
import TutorPanel from "./TutorPanel";
import "./ClassReaderPage.css";

export default function ClassReaderPage() {
  const { classId = "" } = useParams();
  const { content } = useServices();
  const [clase, setClase] = useState<CourseClass | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    content
      .getClass(classId)
      .then((c) => vivo && (c ? setClase(c) : setError("Clase no encontrada.")))
      .catch((e: unknown) =>
        vivo && setError(e instanceof Error ? e.message : "No se pudo cargar la clase."),
      );
    return () => {
      vivo = false;
    };
  }, [content, classId]);

  if (error) {
    return (
      <Card>
        <p role="alert" className="reader__error">
          {error}
        </p>
        <Link to="/estudio" className="link-icon">
          <ArrowLeft size={16} aria-hidden="true" /> Volver al índice
        </Link>
      </Card>
    );
  }
  if (!clase) {
    return (
      <div className="reader__skel" aria-hidden="true">
        <span className="skel__line skel__line--short" />
        <span className="skel__line" />
        <span className="skel__line" />
      </div>
    );
  }

  return (
    <div className="reader">
      <Link to="/estudio" className="reader__back link-icon">
        <ArrowLeft size={16} aria-hidden="true" /> Índice de semanas
      </Link>
      <h1>{clase.titulo}</h1>
      <p className="algo-meta">
        Semana {clase.week} · {clase.id}
      </p>

      <div className="reader__layout">
        <div className="reader__cols">
          {clase.secciones.map((s) => (
            <Card key={s.id}>
              <p className="algo-mono reader__sec">{s.titulo}</p>
              <p className="reader__resumen">{s.resumen}</p>
              {s.titulo.toLowerCase().includes("ejemplo") ||
              s.cuerpo.includes("Algoritmo") ? (
                <pre className="algo-mono reader__code">{s.cuerpo}</pre>
              ) : (
                <p className="reader__cuerpo">{s.cuerpo}</p>
              )}
            </Card>
          ))}
        </div>
        <TutorPanel classId={clase.id} />
      </div>
    </div>
  );
}
