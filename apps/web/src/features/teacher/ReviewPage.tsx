import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import { Button, Card, Field } from "@algo/ui";
import type {
  Assignment,
  EntregaDetalle,
  EntregaResumen,
  RubricaCriterio,
} from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";
import "./ReviewPage.css";

function NotasForm({
  entrega,
  rubrica,
  onCalificada,
}: {
  entrega: EntregaResumen;
  rubrica: RubricaCriterio[];
  onCalificada: (actualizada: EntregaResumen) => void;
}) {
  const { entregas } = useServices();
  const [detalle, setDetalle] = useState<EntregaDetalle | null>(null);
  const inicial: Record<string, string> = {};
  for (const criterio of rubrica) {
    const previo = entrega.detalleRubrica?.find((d) => d.criterioId === criterio.id);
    inicial[criterio.id] = previo ? String(previo.puntaje) : "";
  }
  const [puntos, setPuntos] = useState<Record<string, string>>(inicial);
  const [notaDirecta, setNotaDirecta] = useState(
    entrega.notaManual === undefined ? "" : String(entrega.notaManual),
  );
  const [feedback, setFeedback] = useState(entrega.feedback ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    entregas
      .obtenerEntrega(entrega.id)
      .then((completa) => vivo && setDetalle(completa))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [entregas, entrega.id]);

  const usaRubrica = rubrica.length > 0;
  const totalRubrica = rubrica.reduce(
    (acc, criterio) => acc + (Number(puntos[criterio.id]) || 0),
    0,
  );

  async function onGuardar() {
    setError(null);
    setMsg(null);

    const payload: { notaManual?: number; feedback?: string; detalleRubrica?: Array<{ criterioId: string; puntaje: number }> } = {};
    if (usaRubrica) {
      const filas: Array<{ criterioId: string; puntaje: number }> = [];
      for (const criterio of rubrica) {
        const valor = Number(puntos[criterio.id]);
        if (puntos[criterio.id] === "" || !Number.isFinite(valor) || valor < 0 || valor > criterio.maxPuntos) {
          setError(`“${criterio.nombre}” va de 0 a ${criterio.maxPuntos} puntos.`);
          return;
        }
        filas.push({ criterioId: criterio.id, puntaje: valor });
      }
      payload.detalleRubrica = filas;
    } else {
      const nota = Number(notaDirecta);
      if (notaDirecta === "" || !Number.isFinite(nota) || nota < 0 || nota > 20) {
        setError("La nota va de 0 a 20.");
        return;
      }
      payload.notaManual = nota;
    }
    if (feedback.trim()) payload.feedback = feedback.trim();

    setGuardando(true);
    try {
      const actualizada = await entregas.calificarEntrega(entrega.id, payload);
      onCalificada(actualizada);
      setMsg(`Calificación guardada el ${new Date().toLocaleString("es-PE")}.`);
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo guardar la calificación.");
    } finally {
      setGuardando(false);
    }
  }

  const incidencias = detalle?.incidenciaDetalle ?? [];

  return (
    <Card className="rev__entrega">
      <div className="rev__head">
        <div>
          <span className="algo-mono rev__tag">Entrega {entrega.id}</span>
          <h3>{entrega.alumnoNombre}</h3>
          <p className="algo-mono rev__meta">
            Entregado: {new Date(entrega.entregadoEn).toLocaleString("es-PE")} ·
            Incidencias: {entrega.incidencias}
          </p>
        </div>
        <span className={`rev__estado ${entrega.calificada ? "ok" : "pend"}`}>
          {entrega.notaFinal === undefined ? "Sin calificar" : `Nota ${entrega.notaFinal}`}
        </span>
      </div>

      <pre className="algo-mono rev__code">{entrega.codigo}</pre>

      {incidencias.length > 0 && (
        <details className="rev__incs">
          <summary>
            Ver {incidencias.length} incidencia{incidencias.length === 1 ? "" : "s"} de
            visibilidad (solo revisión)
          </summary>
          <ul className="algo-mono">
            {incidencias.map((incidencia) => (
              <li key={incidencia.id}>
                {incidencia.tipo === "blur" ? "Ventana perdió foco" : "Pestaña oculta"} ·{" "}
                {new Date(incidencia.en).toLocaleString("es-PE")}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="rev__form">
        {usaRubrica ? (
          <>
            <p className="algo-mono rev__total">
              Total rúbrica: {totalRubrica} /{" "}
              {rubrica.reduce((acc, criterio) => acc + criterio.maxPuntos, 0)}
            </p>
            {rubrica.map((criterio) => (
              <Field key={criterio.id} label={`${criterio.nombre} (máx ${criterio.maxPuntos})`}>
                <input
                  className="algo-input rev__nota"
                  type="number"
                  min={0}
                  max={criterio.maxPuntos}
                  value={puntos[criterio.id] ?? ""}
                  onChange={(e) =>
                    setPuntos((previo) => ({ ...previo, [criterio.id]: e.target.value }))
                  }
                />
              </Field>
            ))}
          </>
        ) : (
          <Field label="Nota manual (0–20)">
            <input
              className="algo-input rev__nota"
              type="number"
              min={0}
              max={20}
              value={notaDirecta}
              onChange={(e) => setNotaDirecta(e.target.value)}
            />
          </Field>
        )}
        <Field label="Feedback para el alumno">
          <textarea
            className="algo-input rev__fb"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={3}
            placeholder="Qué hizo bien y qué debe repasar de las semanas…"
          />
        </Field>
        {error && (
          <p className="rev__error" role="alert">
            {error}
          </p>
        )}
        {msg && (
          <p className="rev__ok" role="status">
            {msg}
          </p>
        )}
        <Button onClick={onGuardar} disabled={guardando}>
          <span className="link-icon">
            <Save size={15} aria-hidden="true" />
            {guardando ? "Guardando…" : "Guardar calificación"}
          </span>
        </Button>
      </div>
    </Card>
  );
}

export default function ReviewPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { assignments, entregas } = useServices();
  const { sectionId, section } = useTeacherSection();
  const [tarea, setTarea] = useState<Assignment | null | undefined>(undefined);
  const [lista, setLista] = useState<EntregaResumen[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    assignments
      .listForDocente(user?.id ?? "", sectionId)
      .then((all) => {
        if (!vivo) return;
        const encontrada = all.find((a) => a.id === assignmentId && a.seccionId === sectionId) ?? null;
        setTarea(encontrada);
        if (!encontrada) return;
        return entregas
          .listarEntregasPorSeccion(sectionId)
          .then((todas) => {
            if (!vivo) return;
            setError(null);
            setLista(todas.filter((entrega) => entrega.assignmentId === encontrada.id));
          })
          .catch((causa) => {
            if (!vivo) return;
            setError(causa instanceof Error ? causa.message : "No se pudieron cargar las entregas.");
          });
      })
      .catch(() => vivo && setTarea(null));
    return () => {
      vivo = false;
    };
  }, [assignments, entregas, assignmentId, user?.id, sectionId]);

  function actualizar(actualizada: EntregaResumen) {
    setLista((previas) =>
      previas.map((entrega) => (entrega.id === actualizada.id ? actualizada : entrega)),
    );
  }

  if (tarea === undefined) return <p>Cargando revisión…</p>;
  if (tarea === null) {
    return (
      <Card>
        <h1>Sin acceso</h1>
        <p>Esta actividad no pertenece a la sección activa.</p>
        <Link to="/docente" className="link-icon">
          <ArrowLeft size={16} aria-hidden="true" /> Volver al panel
        </Link>
      </Card>
    );
  }

  return (
    <div className="rev">
      <Link to="/docente" className="rev__back link-icon">
        <ArrowLeft size={16} aria-hidden="true" /> Panel docente
      </Link>
      <h1>{tarea.titulo}</h1>
      <p className="algo-meta">
        Revisión · {tarea.tipo} · {section?.codigo ?? tarea.seccionId}
      </p>
      <p className="rev__consigna">{tarea.instrucciones}</p>
      {error && <p role="alert">{error}</p>}

      {lista.length === 0 ? (
        <Card>
          <h2>Sin entregas todavía</h2>
          <p>Cuando tus alumnos entreguen desde la sala, aparecen aquí.</p>
        </Card>
      ) : (
        <div className="rev__lista">
          {lista.map((entrega) => (
            <NotasForm
              key={entrega.id}
              entrega={entrega}
              rubrica={tarea.rubrica}
              onCalificada={actualizar}
            />
          ))}
        </div>
      )}
    </div>
  );
}
