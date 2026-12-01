import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Download } from "lucide-react";
import type { AlumnoResumen, Assignment, EntregaResumen } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import { useTeacherSection } from "../../app/teacher-section";

const SUPERFICIE =
  "overflow-hidden rounded-card border border-border bg-surface shadow-[0_12px_28px_-18px_rgba(15,23,42,0.25)]";
const TH =
  "px-4 pt-3.5 pb-2.5 text-left align-bottom font-mono text-[0.6rem] font-semibold tracking-[0.08em] uppercase text-slate";
/* La celda no fija familia ni color: cada celda los declara, para no depender
   del orden en que Tailwind emite dos utilidades del mismo grupo. */
const TD = "border-t border-border px-4 py-3 align-middle tabular-nums";
const ENLACE = "text-accent-strong underline underline-offset-4 hover:text-accent";

export default function GradebookPage() {
  const { seccionId = "" } = useParams();
  const { sectionId } = useTeacherSection();
  if (seccionId !== sectionId) {
    return <Navigate to={`/docente/secciones/${sectionId}/notas`} replace />;
  }
  return <Gradebook />;
}

function Gradebook() {
  const { user } = useAuth();
  const { assignments, secciones, entregas } = useServices();
  const { section, sectionId } = useTeacherSection();
  const [alumnos, setAlumnos] = useState<AlumnoResumen[] | null>(null);
  const [actividades, setActividades] = useState<Assignment[] | null>(null);
  const [lista, setLista] = useState<EntregaResumen[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    setError(null);
    Promise.all([
      secciones.listarAlumnos(sectionId),
      assignments.listForDocente(user?.id ?? "", sectionId),
      entregas.listarEntregasPorSeccion(sectionId),
    ])
      .then(([matricula, todas, calificadas]) => {
        if (!vivo) return;
        setAlumnos(matricula);
        setActividades(todas.filter((actividad) => actividad.seccionId === sectionId));
        setLista(calificadas);
      })
      .catch((causa) => {
        if (!vivo) return;
        setError(causa instanceof Error ? causa.message : "No se pudo cargar el registro de notas.");
        setAlumnos([]);
        setActividades([]);
        setLista([]);
      });
    return () => {
      vivo = false;
    };
  }, [assignments, secciones, entregas, sectionId, user?.id]);

  function entregaDe(alumnoId: string, assignmentId: string): EntregaResumen | undefined {
    return lista.find(
      (entrega) => entrega.alumnoId === alumnoId && entrega.assignmentId === assignmentId,
    );
  }

  /** Media de las notas que existen: null cuando no hay ninguna, nunca un cero inventado. */
  function media(notas: number[]): number | null {
    if (notas.length === 0) return null;
    return notas.reduce((acc, nota) => acc + nota, 0) / notas.length;
  }

  function texto(valor: number | null): string {
    return valor === null ? "—" : valor.toFixed(1);
  }

  function promedioNum(alumnoId: string): number | null {
    return media(
      (actividades ?? [])
        .map((actividad) => entregaDe(alumnoId, actividad.id)?.notaFinal)
        .filter((nota): nota is number => nota !== undefined),
    );
  }

  function promedio(alumnoId: string): string {
    return texto(promedioNum(alumnoId));
  }

  function promedioActividad(assignmentId: string): string {
    return texto(
      media(
        (alumnos ?? [])
          .map((alumno) => entregaDe(alumno.id, assignmentId)?.notaFinal)
          .filter((nota): nota is number => nota !== undefined),
      ),
    );
  }

  function promedioSeccion(): string {
    return texto(
      media(
        (alumnos ?? [])
          .map((alumno) => promedioNum(alumno.id))
          .filter((nota): nota is number => nota !== null),
      ),
    );
  }

  function exportarCSV() {
    if (!actividades || !alumnos) return;
    const head = ["Alumno", ...actividades.map((actividad) => actividad.titulo), "Promedio"];
    const filas = alumnos.map((alumno) => [
      alumno.nombre,
      ...actividades.map((actividad) => {
        const entrega = entregaDe(alumno.id, actividad.id);
        if (!entrega) return "sin entrega";
        return entrega.notaFinal === undefined ? "sin calificar" : String(entrega.notaFinal);
      }),
      promedio(alumno.id),
    ]);
    const csv = [head, ...filas]
      .map((fila) => fila.map((celda) => `"${celda.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `notas-${sectionId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const porCalificar = lista.filter((entrega) => entrega.notaFinal === undefined).length;

  return (
    <div className="grid min-w-0 gap-5">
      <Link
        to="/docente/secciones"
        className="inline-flex w-fit items-center gap-1.5 font-mono text-[0.72rem] text-accent-strong hover:text-accent"
      >
        <ArrowLeft size={14} aria-hidden="true" /> Secciones
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid min-w-0 gap-2">
          <h1 className="m-0 text-[clamp(1.6rem,2.2vw+0.6rem,2rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance text-ink">
            Registro de notas
            {section ? ` · ${section.codigo}` : ""}
          </h1>
          <p className="m-0 font-mono text-[0.72rem] text-slate">
            {alumnos?.length ?? "…"} alumnos · {actividades?.length ?? "…"} actividades
            {porCalificar > 0
              ? ` · ${porCalificar} ${porCalificar === 1 ? "entrega por calificar" : "entregas por calificar"}`
              : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={exportarCSV}
          className="inline-flex min-h-[38px] items-center gap-2 rounded-[9px] border border-border bg-surface px-3.5 text-[0.78rem] font-semibold text-ink transition-colors duration-150 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Download size={15} aria-hidden="true" /> Exportar CSV
        </button>
      </header>

      {error && (
        <p
          role="alert"
          className="m-0 border-l-[3px] border-rose pl-3 text-[0.9rem] leading-[1.6] text-ink"
        >
          {error}
        </p>
      )}

      {!actividades ? (
        <p className="m-0 text-sm text-steel">Cargando…</p>
      ) : actividades.length === 0 ? (
        <div className={`grid max-w-[560px] min-w-0 justify-items-start gap-2 p-5 ${SUPERFICIE}`}>
          <h2 className="m-0 text-base font-semibold text-ink">Sin actividades en esta sección</h2>
          <p className="m-0 text-[0.88rem] leading-[1.6] text-steel">
            <Link
              to="/docente/actividades"
              className={`inline-flex items-center gap-1.5 font-semibold ${ENLACE}`}
            >
              Programa la primera <ArrowRight size={14} aria-hidden="true" />
            </Link>{" "}
            o duplica una existente desde otra sección.
          </p>
        </div>
      ) : !alumnos || alumnos.length === 0 ? (
        <p className="m-0 text-sm text-steel">No hay alumnos activos en esta sección.</p>
      ) : (
        <section
          aria-label="Notas por alumno y actividad"
          className={`min-w-0 ${SUPERFICIE}`}
        >
          {/* El scroll horizontal vive sólo aquí: la página nunca se desplaza de lado. */}
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Alumno
                  </th>
                  {actividades.map((actividad) => (
                    <th key={actividad.id} scope="col" className={TH}>
                      <Link
                        to={`/docente/revision/${actividad.id}`}
                        className="block font-sans text-[0.72rem] font-semibold tracking-normal normal-case text-ink hover:text-accent-strong"
                      >
                        {actividad.titulo}
                      </Link>
                      <span className="mt-0.5 block font-mono text-[0.58rem] font-normal tracking-normal normal-case text-slate">
                        {actividad.tipo} ·{" "}
                        {actividad.rubrica.length > 0
                          ? `rúbrica ${actividad.rubrica.length} ${actividad.rubrica.length === 1 ? "criterio" : "criterios"}`
                          : "nota directa"}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className={TH}>
                    Promedio
                  </th>
                </tr>
              </thead>
              <tbody>
                {alumnos.map((alumno) => {
                  const mediaAlumno = promedioNum(alumno.id);
                  return (
                    <tr
                      key={alumno.id}
                      className="transition-colors duration-150 hover:bg-[#fbfcfd]"
                    >
                      <td className={`${TD} font-sans`}>
                        <span className="block text-[0.83rem] font-semibold text-ink">
                          {alumno.nombre}
                        </span>
                        <span className="block font-mono text-[0.62rem] font-normal text-slate">
                          {alumno.email}
                        </span>
                      </td>
                      {actividades.map((actividad) => {
                        const entrega = entregaDe(alumno.id, actividad.id);
                        return (
                          <td key={actividad.id} className={`${TD} font-mono text-[0.8rem] text-ink`}>
                            {!entrega ? (
                              <span className="text-slate">—</span>
                            ) : entrega.notaFinal === undefined ? (
                              <Link
                                to={`/docente/revision/${actividad.id}`}
                                className={`font-sans text-[0.72rem] font-semibold ${ENLACE}`}
                              >
                                por calificar
                              </Link>
                            ) : (
                              <strong
                                className={`font-semibold ${
                                  entrega.notaFinal < 11 ? "text-rose" : "text-emerald-strong"
                                }`}
                              >
                                {entrega.notaFinal}
                              </strong>
                            )}
                          </td>
                        );
                      })}
                      <td
                        className={`${TD} font-mono text-[0.8rem] font-semibold ${
                          mediaAlumno !== null && mediaAlumno < 11 ? "text-rose" : "text-ink"
                        }`}
                      >
                        {texto(mediaAlumno)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td className={`${TD} bg-canvas font-sans text-[0.72rem] font-semibold text-steel`}>
                    Promedio de la sección
                  </td>
                  {actividades.map((actividad) => (
                    <td key={actividad.id} className={`${TD} bg-canvas font-mono text-[0.75rem] text-steel`}>
                      {promedioActividad(actividad.id)}
                    </td>
                  ))}
                  <td className={`${TD} bg-canvas font-mono text-[0.75rem] text-steel`}>
                    {promedioSeccion()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="m-0 flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-border px-4 py-3 font-mono text-[0.66rem] leading-[1.5] text-slate">
            <span>— sin entrega · el promedio usa sólo las notas existentes</span>
            <span>
              rojo: por debajo de 11 · la nota de la actividad sale de su rúbrica cuando tiene
              criterios; si no, de la nota directa
            </span>
          </p>
        </section>
      )}
    </div>
  );
}
