import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { AlumnoResumen, Assignment, Week } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";

const SUPERFICIE =
  "overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]";
const ETIQUETA =
  "font-mono text-[0.6rem] font-semibold tracking-[0.08em] uppercase text-slate";
const CAMPO =
  "w-full min-w-0 rounded-[8px] border border-border bg-canvas px-2.5 transition-colors duration-150 hover:border-[rgba(15,23,42,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const ENTRADA = `${CAMPO} min-h-10 text-[0.82rem] text-ink`;
const AVISO_ERROR = "m-0 border-l-[3px] border-rose pl-3 text-[0.78rem] leading-[1.5] text-ink";

/** Estado real del material de una semana para la sección activa. */
function estadoSemana(semana: Week, codigo: string) {
  const bloques = semana.clases.reduce((total, clase) => total + clase.secciones.length, 0);
  const conMaterial = semana.clases.filter((clase) => clase.secciones.length > 0).length;
  if (semana.clases.length === 0) return { texto: "sin clases", tono: "neutro" as const };
  if (bloques === 0) return { texto: `sin material en ${codigo}`, tono: "alerta" as const };
  if (conMaterial === semana.clases.length) {
    return {
      texto: `completo · ${bloques} ${bloques === 1 ? "bloque" : "bloques"}`,
      tono: "ok" as const,
    };
  }
  return {
    texto: `${conMaterial} de ${semana.clases.length} clases · ${bloques} ${
      bloques === 1 ? "bloque" : "bloques"
    }`,
    tono: "neutro" as const,
  };
}

const TONO = {
  ok: "border-[rgba(4,120,87,0.3)] bg-[rgba(5,150,105,0.07)] text-emerald-strong",
  alerta: "border-[rgba(180,83,9,0.3)] bg-[rgba(251,191,36,0.08)] text-amber-strong",
  neutro: "border-border text-steel",
};

export default function SectionsPage() {
  const { user } = useAuth();
  const { content, secciones, assignments } = useServices();
  const { section, sectionId, reloadSections } = useTeacherSection();
  const [weeks, setWeeks] = useState<Week[] | null>(null);
  const [alumnos, setAlumnos] = useState<AlumnoResumen[] | null>(null);
  const [actividades, setActividades] = useState<Assignment[] | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [codigo, setCodigo] = useState(section?.codigo ?? "");
  const [horario, setHorario] = useState(section?.horario ?? "");
  const [guardando, setGuardando] = useState(false);
  // Sólo se guarda el error: el éxito se ve en los datos, porque recargar las
  // secciones vuelve a montar la pantalla y se llevaría cualquier mensaje local.
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setErrorCarga(null);
    Promise.all([
      content.listWeeks(sectionId),
      secciones.listarAlumnos(sectionId),
      assignments.listForDocente(user?.id ?? "", sectionId),
    ])
      .then(([semanas, matricula, todas]) => {
        if (!vigente) return;
        setWeeks(semanas);
        setAlumnos(matricula);
        setActividades(todas.filter((actividad) => actividad.seccionId === sectionId));
      })
      .catch((causa) => {
        if (!vigente) return;
        setErrorCarga(
          causa instanceof Error ? causa.message : "No se pudo cargar la sección.",
        );
        setWeeks([]);
        setAlumnos([]);
        setActividades([]);
      })
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [content, secciones, assignments, sectionId, user?.id]);

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nuevoCodigo = codigo.trim();
    const nuevoHorario = horario.trim();
    if (!nuevoCodigo || !nuevoHorario) {
      setErrorGuardado(
        "El código y el horario no pueden quedar vacíos: la API rechaza el cambio.",
      );
      return;
    }
    setGuardando(true);
    setErrorGuardado(null);
    try {
      const actualizada = await secciones.actualizar(sectionId, {
        codigo: nuevoCodigo,
        horario: nuevoHorario,
      });
      setCodigo(actualizada.codigo);
      setHorario(actualizada.horario);
      await reloadSections();
    } catch (causa) {
      // El 409 del servidor llega con su propio mensaje ("Ese código de sección ya está en uso.").
      setErrorGuardado(
        causa instanceof Error ? causa.message : "No se pudo guardar la sección.",
      );
    } finally {
      setGuardando(false);
    }
  }

  const publicadas = (actividades ?? []).filter((actividad) => actividad.estado === "publicada");
  const borradores = (actividades ?? []).filter((actividad) => actividad.estado === "borrador");
  const cerradas = (actividades ?? []).filter((actividad) => actividad.estado === "cerrada");
  const conMaterial = (weeks ?? []).filter((semana) =>
    semana.clases.some((clase) => clase.secciones.length > 0),
  ).length;
  const codigoSeccion = section?.codigo ?? "la sección";

  const atajos = [
    {
      to: `/docente/secciones/${sectionId}/material`,
      titulo: "Material",
      cuenta: cargando
        ? "…"
        : `${conMaterial} de ${(weeks ?? []).length} semanas con material en ${codigoSeccion}`,
      accion: "Editar material",
    },
    {
      to: `/docente/secciones/${sectionId}/notas`,
      titulo: "Registro de notas",
      cuenta: cargando ? "…" : `${(alumnos ?? []).length} alumnos matriculados`,
      accion: "Abrir registro",
    },
    {
      to: "/docente/actividades",
      titulo: "Actividades",
      cuenta: cargando
        ? "…"
        : `${publicadas.length} ${publicadas.length === 1 ? "publicada" : "publicadas"} · ${
            borradores.length
          } en borrador${cerradas.length > 0 ? ` · ${cerradas.length} cerradas` : ""}`,
      accion: "Ver actividades",
    },
  ];

  return (
    <div className="grid min-w-0 max-w-[1000px] gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid min-w-0 gap-2">
          <h1 className="m-0 text-[2rem] leading-[1.1] font-extrabold tracking-[-0.025em] text-balance text-ink">
            Sección {section?.codigo}
          </h1>
          <p className="m-0 font-mono text-[0.72rem] text-slate">
            {section?.horario ?? "—"} ·{" "}
            {cargando ? "…" : `${(alumnos ?? []).length} alumnos activos`} ·{" "}
            {cargando ? "…" : `${(weeks ?? []).length} semanas en el sílabo`}
          </p>
        </div>
      </header>

      {errorCarga && (
        <p role="alert" className={AVISO_ERROR}>
          {errorCarga}
        </p>
      )}

      <form onSubmit={guardar} className={SUPERFICIE} aria-label="Datos de la sección">
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1.5">
            <span className={ETIQUETA}>Código</span>
            <input
              value={codigo}
              maxLength={10}
              onChange={(evento) => setCodigo(evento.target.value)}
              className={`${ENTRADA} font-mono tracking-[0.04em]`}
              aria-describedby="nota-datos"
            />
          </label>
          <label className="grid min-w-0 gap-1.5">
            <span className={ETIQUETA}>Horario</span>
            <input
              value={horario}
              maxLength={60}
              onChange={(evento) => setHorario(evento.target.value)}
              className={ENTRADA}
              aria-describedby="nota-datos"
            />
          </label>
          <label className="grid min-w-0 gap-1.5">
            <span className={ETIQUETA}>Docente</span>
            <input
              value={section?.docente ?? "—"}
              readOnly
              className={`${CAMPO} min-h-10 cursor-default text-[0.82rem] text-steel`}
              aria-describedby="nota-datos"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border bg-canvas px-4 py-2.5">
          <div className="grid min-w-0 gap-1">
            <span id="nota-datos" className="font-mono text-[0.62rem] leading-[1.5] text-slate">
              El código no se repite entre secciones del curso · los alumnos no se editan acá
            </span>
            {errorGuardado && (
              <span role="alert" className={AVISO_ERROR}>
                {errorGuardado}
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={guardando}
            className="inline-flex min-h-9 items-center gap-2 rounded-[9px] bg-accent-strong px-3.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#1a45c0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
          >
            {guardando ? "Guardando…" : "Guardar sección"}
          </button>
        </div>
      </form>

      <section aria-label="Atajos de la sección" className={`grid min-w-0 sm:grid-cols-3 ${SUPERFICIE}`}>
        {atajos.map((atajo, indice) => (
          <Link
            key={atajo.titulo}
            to={atajo.to}
            className={`grid min-w-0 content-start gap-1.5 px-4 py-3.5 text-ink no-underline transition-colors duration-150 hover:bg-[#fbfcfd] ${
              indice === 0 ? "" : "border-t border-border sm:border-t-0 sm:border-l"
            }`}
          >
            <b className="text-[0.86rem] font-bold text-ink">{atajo.titulo}</b>
            <span className="font-mono text-[0.66rem] leading-[1.5] break-words text-slate">
              {atajo.cuenta}
            </span>
            <span className="inline-flex items-center gap-1.5 pt-0.5 text-[0.72rem] font-semibold text-accent-strong">
              {atajo.accion}
              <ArrowRight size={13} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </section>

      <section aria-label="Alumnos matriculados" className={SUPERFICIE}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
          <h2 className="m-0 text-[0.92rem] font-bold tracking-[-0.01em] text-ink">
            Alumnos matriculados
          </h2>
          <span className="font-mono text-[0.64rem] text-slate">
            sólo lectura · {cargando ? "…" : `${(alumnos ?? []).length} activos`}
          </span>
        </div>
        {cargando ? (
          <div className="grid gap-2 p-4" aria-hidden="true">
            <span className="h-4 w-2/3 rounded bg-canvas" />
            <span className="h-4 w-1/2 rounded bg-canvas" />
          </div>
        ) : (alumnos ?? []).length === 0 ? (
          <p className="m-0 px-4 py-4 text-sm leading-[1.6] text-steel">
            Nadie matriculado todavía. Los alumnos aparecen acá cuando se registran en esta sección.
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {(alumnos ?? []).map((alumno) => (
              <li
                key={alumno.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-t border-border px-4 py-2.5 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
              >
                <span className="min-w-0 text-[0.83rem] font-semibold break-words text-ink">
                  {alumno.nombre}
                </span>
                <span className="order-3 min-w-0 font-mono text-[0.65rem] break-all text-slate sm:order-none">
                  {alumno.email}
                </span>
                <span className="justify-self-end rounded-full border border-[rgba(4,120,87,0.3)] bg-[rgba(5,150,105,0.07)] px-2 py-0.5 font-mono text-[0.6rem] text-emerald-strong">
                  activo
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Material de la sección" className={SUPERFICIE}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
          <h2 className="m-0 text-[0.92rem] font-bold tracking-[-0.01em] text-ink">
            Material de la sección
          </h2>
          <span className="font-mono text-[0.64rem] text-slate">
            {cargando ? "…" : `resumen de las ${(weeks ?? []).length} semanas`}
          </span>
        </div>
        {cargando ? (
          <div className="grid gap-2 p-4" aria-hidden="true">
            <span className="h-4 w-3/4 rounded bg-canvas" />
            <span className="h-4 w-2/3 rounded bg-canvas" />
            <span className="h-4 w-1/2 rounded bg-canvas" />
          </div>
        ) : (weeks ?? []).length === 0 ? (
          <p className="m-0 px-4 py-4 text-sm leading-[1.6] text-steel">
            El sílabo de este curso todavía no tiene semanas.
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {(weeks ?? []).map((semana) => {
              const estado = estadoSemana(semana, codigoSeccion);
              return (
                <li
                  key={semana.numero}
                  className="grid grid-cols-[2.2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 border-t border-border px-4 py-2 first:border-t-0 sm:grid-cols-[2.2rem_minmax(0,1fr)_auto]"
                >
                  <span className="font-mono text-[0.7rem] tabular-nums text-slate">
                    {String(semana.numero).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 text-[0.82rem] leading-snug break-words text-ink">
                    {semana.titulo}
                  </span>
                  <span
                    className={`col-span-2 justify-self-start rounded-full border px-2 py-0.5 font-mono text-[0.6rem] whitespace-nowrap sm:col-span-1 sm:justify-self-end ${TONO[estado.tono]}`}
                  >
                    {estado.texto}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border bg-canvas px-4 py-2.5">
          <span className="font-mono text-[0.62rem] text-slate">Se edita en Material, no acá</span>
          <Link
            to={`/docente/secciones/${sectionId}/material`}
            className="inline-flex items-center gap-1.5 font-mono text-[0.66rem] text-accent-strong hover:text-accent"
          >
            Editar el material de {codigoSeccion}
            <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
