import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import { Button, Card, Field } from "@algo/ui";
import type {
  Assignment,
  DetalleRubrica,
  RubricaCriterio,
  Submission,
} from "@algo/ports";
import { USERS } from "@algo/mock-data";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import {
  actualizarCalificacion,
  listarIncidencias,
  listarTodas,
} from "../evaluation/store";
import { useTeacherSection } from "../../app/teacher-section";
import "./ReviewPage.css";

function nombreAlumno(id: string): string {
  return USERS.find((u) => u.id === id)?.nombre ?? id;
}

function NotasForm({
  entrega,
  rubrica,
}: {
  entrega: Submission;
  rubrica: RubricaCriterio[];
}) {
  const inicial: Record<string, string> = {};
  for (const c of rubrica) {
    const previo = entrega.detalleRubrica?.find((d) => d.criterioId === c.id);
    inicial[c.id] = previo ? String(previo.puntaje) : "";
  }
  const [puntos, setPuntos] = useState<Record<string, string>>(inicial);
  const [notaDirecta, setNotaDirecta] = useState(
    entrega.notaManual === undefined ? "" : String(entrega.notaManual),
  );
  const [feedback, setFeedback] = useState(entrega.feedback ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardada, setGuardada] = useState(entrega);

  const usaRubrica = rubrica.length > 0;
  const totalRubrica = rubrica.reduce(
    (acc, c) => acc + (Number(puntos[c.id]) || 0),
    0,
  );

  function onGuardar() {
    setError(null);
    setMsg(null);
    let nota: number;
    let detalle: DetalleRubrica[] | undefined;
    if (usaRubrica) {
      detalle = [];
      for (const c of rubrica) {
        const p = Number(puntos[c.id]);
        if (!Number.isFinite(p) || p < 0 || p > c.maxPuntos) {
          setError(`“${c.nombre}” va de 0 a ${c.maxPuntos} puntos.`);
          return;
        }
        detalle.push({ criterioId: c.id, nombre: c.nombre, puntaje: p, max: c.maxPuntos });
      }
      nota = detalle.reduce((acc, d) => acc + d.puntaje, 0);
    } else {
      nota = Number(notaDirecta);
      if (!Number.isFinite(nota) || nota < 0 || nota > 20) {
        setError("La nota va de 0 a 20.");
        return;
      }
    }
    const upd = actualizarCalificacion(entrega.id, nota, feedback.trim(), detalle);
    if (!upd) {
      setError("No se encontró la entrega.");
      return;
    }
    setGuardada(upd);
    setMsg(`Nota ${nota} guardada el ${new Date().toLocaleString("es-PE")}.`);
  }

  const incs = listarIncidencias(entrega.id);

  return (
    <Card className="rev__entrega">
      <div className="rev__head">
        <div>
          <span className="algo-mono rev__tag">{entrega.id}</span>
          <h3>{nombreAlumno(entrega.alumnoId)}</h3>
          <p className="algo-mono rev__meta">
            Entregado: {new Date(entrega.entregadoEn).toLocaleString("es-PE")} ·
            Incidencias: {incs.length}
          </p>
        </div>
        <span
          className={`rev__estado ${guardada.notaManual === undefined ? "pend" : "ok"}`}
        >
          {guardada.notaManual === undefined
            ? "Sin calificar"
            : `Nota ${guardada.notaManual}`}
        </span>
      </div>

      <pre className="algo-mono rev__code">{entrega.codigo}</pre>

      {incs.length > 0 && (
        <details className="rev__incs">
          <summary>
            Ver {incs.length} incidencia{incs.length === 1 ? "" : "s"} de
            visibilidad (solo revisión)
          </summary>
          <ul className="algo-mono">
            {incs.map((i) => (
              <li key={i.id}>
                {i.tipo === "blur" ? "Ventana perdió foco" : "Pestaña oculta"} ·{" "}
                {new Date(i.en).toLocaleString("es-PE")}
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
              {rubrica.reduce((acc, c) => acc + c.maxPuntos, 0)}
            </p>
            {rubrica.map((c) => (
              <Field key={c.id} label={`${c.nombre} (máx ${c.maxPuntos})`}>
                <input
                  className="algo-input rev__nota"
                  type="number"
                  min={0}
                  max={c.maxPuntos}
                  value={puntos[c.id] ?? ""}
                  onChange={(e) =>
                    setPuntos((p) => ({ ...p, [c.id]: e.target.value }))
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
        <Button onClick={onGuardar}>
          <span className="link-icon">
            <Save size={15} aria-hidden="true" /> Guardar calificación
          </span>
        </Button>
      </div>
    </Card>
  );
}

export default function ReviewPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { assignments, backend } = useServices();
  const { sectionId, section } = useTeacherSection();
  const [tarea, setTarea] = useState<Assignment | null | undefined>(undefined);
  const [entregas, setEntregas] = useState<Submission[]>([]);

  useEffect(() => {
    let vivo = true;
    assignments
      .listForDocente(user?.id ?? "", sectionId)
      .then((all) => {
        if (!vivo) return;
        const encontrada = all.find((a) => a.id === assignmentId && a.seccionId === sectionId) ?? null;
        setTarea(encontrada);
        if (encontrada && backend === "mock") {
          setEntregas(
            listarTodas().filter((s) => s.assignmentId === encontrada.id),
          );
        }
      })
      .catch(() => vivo && setTarea(null));
    return () => {
      vivo = false;
    };
  }, [assignments, assignmentId, user?.id, sectionId, backend]);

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
        Revisión · {tarea.tipo} · {tarea.seccionId}
      </p>
      <p className="rev__consigna">{tarea.instrucciones}</p>

      {backend === "http" ? <Card>
        <h2>Calificación pendiente de conectar</h2>
        <p>Actividad real de {section?.codigo}. Las entregas y las notas todavía no se consultan ni guardan en el backend; no se mezclan con datos locales.</p>
      </Card> : entregas.length === 0 ? (
        <Card>
          <h2>Sin entregas todavía</h2>
          <p>Cuando tus alumnos entreguen desde la sala, aparecen aquí.</p>
        </Card>
      ) : (
        <div className="rev__lista">
          {entregas.map((s) => (
            <NotasForm key={s.id} entrega={s} rubrica={tarea.rubrica} />
          ))}
        </div>
      )}
    </div>
  );
}
