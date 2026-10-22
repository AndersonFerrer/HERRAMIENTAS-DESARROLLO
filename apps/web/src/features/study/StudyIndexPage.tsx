import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@algo/ui";
import type { Week } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import "./StudyIndexPage.css";

function Esqueleto() {
  return (
    <div className="study">
      <p className="algo-meta">Estudio · cargando semanas…</p>
      <div className="study__grid" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="study__skel">
            <span className="skel__line" />
            <span className="skel__line skel__line--short" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function StudyIndexPage() {
  const { user } = useAuth();
  const { content } = useServices();
  const seccionId = user?.seccionIds[0] ?? "";
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("");

  useEffect(() => {
    let vivo = true;
    content
      .listWeeks(seccionId)
      .then((w) => vivo && setWeeks(w))
      .catch((e: unknown) =>
        vivo && setError(e instanceof Error ? e.message : "No se pudo cargar el contenido."),
      );
    return () => {
      vivo = false;
    };
  }, [content, seccionId]);

  const visibles = useMemo(() => {
    if (!weeks) return [];
    const q = filtro.trim().toLowerCase();
    if (!q) return weeks;
    return weeks.filter((w) => w.titulo.toLowerCase().includes(q));
  }, [weeks, filtro]);

  if (error) {
    return (
      <Card>
        <h1>Estudio</h1>
        <p role="alert" className="study__error">
          {error}
        </p>
      </Card>
    );
  }
  if (!weeks) return <Esqueleto />;

  return (
    <div className="study">
      <h1>Contenido autorizado del curso</h1>
      <p className="algo-meta">
        {weeks.length} semanas · Sección {seccionId}
      </p>
      <p className="study__sub">
        Organizado por semanas, clases y secciones. Abre una clase para leer
        el material y consultar al tutor con referencias.
      </p>

      <input
        className="algo-input study__search"
        type="search"
        placeholder="Filtrar semanas, ej: condicionales, arreglos…"
        value={filtro}
        onChange={(e) => setFiltro(e.target.value)}
        aria-label="Filtrar semanas"
      />

      {visibles.length === 0 ? (
        <Card>
          <h2>Sin resultados</h2>
          <p>
            Ninguna semana coincide con “{filtro}”. Prueba con “bucles”,
            “arreglos” o limpia el filtro.
          </p>
        </Card>
      ) : (
        <div className="study__grid">
          {visibles.map((w, i) => (
            <Card key={w.numero} className="study__card">
              <span
                className="algo-mono study__num"
                style={{ ["--index" as string]: i }}
              >
                S{w.numero.toString().padStart(2, "0")}
              </span>
              <h2>{w.titulo}</h2>
              <ul className="study__clases">
                {w.clases.map((c) => (
                  <li key={c.id}>
                    <Link to={`/estudio/clase/${c.id}`}>{c.titulo}</Link>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
