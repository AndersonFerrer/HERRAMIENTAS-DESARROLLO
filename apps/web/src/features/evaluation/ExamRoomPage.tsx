import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Ban, Check, Timer } from "lucide-react";
import { Button, Card } from "@algo/ui";
import type { Assignment, IncidenciaEntrada } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import PseudocodeEditor from "../practice/PseudocodeEditor";
import "./ExamRoomPage.css";

const PLANTILLA_EXAMEN = `Algoritmo Examen
  // Lee los datos, procesa y reporta con Escribir
  Escribir "Tu solución aquí"
FinAlgoritmo`;

function formatoRestante(seg: number): string {
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function ExamRoomPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { assignments, entregas } = useServices();
  const alumnoId = user?.id ?? "";

  const [tarea, setTarea] = useState<Assignment | null | undefined>(undefined);
  const [codigo, setCodigo] = useState(PLANTILLA_EXAMEN);
  const [entregadoEn, setEntregadoEn] = useState<string | null>(null);
  const [incidenciasPrevias, setIncidenciasPrevias] = useState(0);
  const [pendientes, setPendientes] = useState<IncidenciaEntrada[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [restante, setRestante] = useState<number | null>(null);

  const codigoRef = useRef(codigo);
  codigoRef.current = codigo;
  const pendientesRef = useRef<IncidenciaEntrada[]>([]);
  const entregadoRef = useRef(false);
  const enviandoRef = useRef(false);

  const esExamen = tarea?.tipo === "examen";
  const incidencias = incidenciasPrevias + pendientes.length;

  useEffect(() => {
    let vivo = true;
    async function cargar() {
      const todas = await assignments.listForAlumno(alumnoId);
      if (!vivo) return;
      const encontrada = todas.find((a) => a.id === assignmentId) ?? null;
      setTarea(encontrada);
      if (!encontrada) return;
      try {
        const mias = await entregas.listarEntregas();
        if (!vivo) return;
        const previa = mias.find((e) => e.assignmentId === encontrada.id);
        if (!previa) return;
        setCodigo(previa.codigo);
        setEntregadoEn(previa.entregadoEn);
        setIncidenciasPrevias(previa.incidencias);
      } catch (causa) {
        if (!vivo) return;
        setAviso(
          causa instanceof Error && causa.message
            ? causa.message
            : "No pudimos recuperar tu entrega anterior.",
        );
      }
    }
    cargar().catch(() => {
      if (vivo) setTarea(null);
    });
    return () => {
      vivo = false;
    };
  }, [assignments, entregas, assignmentId, alumnoId]);

  useEffect(() => {
    if (!esExamen || !tarea) return;
    const anotar = (tipo: IncidenciaEntrada["tipo"]) => {
      const siguiente = [
        ...pendientesRef.current,
        { tipo, en: new Date().toISOString() },
      ];
      pendientesRef.current = siguiente;
      setPendientes(siguiente);
    };
    const onOculto = () => {
      if (document.hidden) anotar("tab-hide");
    };
    const onBlur = () => anotar("blur");
    document.addEventListener("visibilitychange", onOculto);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onOculto);
      window.removeEventListener("blur", onBlur);
    };
  }, [esExamen, tarea]);

  async function entregar(auto = false) {
    if (!tarea || tarea.estado === "cerrada") return;
    const codigoActual = codigoRef.current;
    if (codigoActual.trim().length === 0) return;
    if (auto && entregadoRef.current) return;
    if (enviandoRef.current) return;
    if (auto) entregadoRef.current = true;
    enviandoRef.current = true;
    setEnviando(true);
    setAviso(null);
    try {
      const fila = await entregas.registrarEntrega({
        assignmentId: tarea.id,
        codigo: codigoActual,
        incidencias: pendientesRef.current.length > 0 ? pendientesRef.current : undefined,
      });
      entregadoRef.current = true;
      pendientesRef.current = [];
      setPendientes([]);
      setEntregadoEn(fila.entregadoEn);
      setIncidenciasPrevias(fila.incidencias);
    } catch (causa) {
      setAviso(
        causa instanceof Error && causa.message
          ? causa.message
          : "No pudimos registrar tu entrega. Intenta de nuevo.",
      );
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  useEffect(() => {
    if (!tarea?.duracionMin) {
      setRestante(null);
      return;
    }
    const key = `algo.exam.start.${tarea.id}.${alumnoId}`;
    let inicio = Number(sessionStorage.getItem(key));
    if (!inicio) {
      inicio = Date.now();
      sessionStorage.setItem(key, String(inicio));
    }
    const limiteMs = tarea.duracionMin * 60 * 1000;
    const tick = () => {
      const queda = Math.max(0, Math.floor((inicio + limiteMs - Date.now()) / 1000));
      setRestante(queda);
      if (queda <= 0) void entregar(true);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarea?.id, tarea?.duracionMin, alumnoId]);

  if (tarea === undefined) {
    return (
      <div className="room__skel" aria-hidden="true">
        <span className="skel__line skel__line--short" />
        <span className="skel__line" />
      </div>
    );
  }
  if (tarea === null) {
    return (
      <Card>
        <h1>Sala no disponible</h1>
        <p>Esta actividad no pertenece a tu sección, está en borrador o no existe.</p>
        <Link to="/evaluacion" className="link-icon">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a evaluación
        </Link>
      </Card>
    );
  }

  const cerrada = tarea.estado === "cerrada";

  return (
    <div className="room">
      <Link to="/evaluacion" className="room__back link-icon">
        <ArrowLeft size={16} aria-hidden="true" /> Evaluación
      </Link>
      <h1>{tarea.titulo}</h1>
      <p className="algo-meta">
        {esExamen ? "Examen · sin tutor" : "Tarea · sin tutor en sala"} · ventana{" "}
        {tarea.ventanaInicio.slice(0, 10)} → {tarea.ventanaFin.slice(0, 10)}
      </p>
      <p className="room__consigna">{tarea.instrucciones}</p>
      {restante !== null && (
        <p
          className={`algo-mono room__timer ${restante < 300 ? "crit" : ""}`}
          role="timer"
          aria-label="Tiempo restante"
        >
          <Timer size={14} aria-hidden="true" style={{ verticalAlign: "-2px" }} />{" "}
          Tiempo restante: {formatoRestante(restante)}
          {restante <= 0
            ? " · tiempo agotado, entrega registrada"
            : ` · máximo ${tarea.duracionMin} min`}
        </p>
      )}

      <div className="room__avisos">
        <p className="room__aviso room__aviso--tutor link-icon" role="note" style={{ display: "inline-flex" }}>
          <Ban size={15} aria-hidden="true" />
          <span>
            Tutor deshabilitado en esta sala. Usa solo tu pseudocódigo y las
            salidas del editor.
          </span>
        </p>
        {esExamen && (
          <p className="room__aviso" role="note">
            Incidencias de visibilidad registradas:{" "}
            <strong className="algo-mono">{incidencias}</strong> — van a
            revisión docente, no descalifican.
          </p>
        )}
      </div>

      <PseudocodeEditor codigo={codigo} onCodigoChange={setCodigo} />

      <Card className="room__entrega">
        {aviso && (
          <p className="room__aviso" role="alert">
            {aviso}
          </p>
        )}
        {cerrada && !entregadoEn ? (
          <p className="room__aviso" role="note">
            Actividad cerrada: puedes seguir ejecutando tu código, pero ya no
            se aceptan entregas.
          </p>
        ) : entregadoEn ? (
          <>
            <p className="room__ok" role="status">
              Entregado el{" "}
              <span className="algo-mono">
                {new Date(entregadoEn).toLocaleString("es-PE")}
              </span>
              . Puedes seguir editando y re-entregar hasta el cierre.
            </p>
            <div className="room__entrega-actions">
              <Button onClick={() => void entregar()} disabled={enviando}>
                <span className="link-icon">
                  <Check size={15} aria-hidden="true" /> Re-entregar
                </span>
              </Button>
              <Link to="/entregas" className="link-icon">
                Ver mis entregas <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </>
        ) : (
          <>
            <p>
              Al entregar se registra fecha y hora. Tu docente califica
              manualmente después.
            </p>
            <Button
              onClick={() => void entregar()}
              disabled={enviando || codigo.trim().length === 0}
            >
              <span className="link-icon">
                <Check size={15} aria-hidden="true" /> Entregar{" "}
                {esExamen ? "examen" : "tarea"}
              </span>
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}
