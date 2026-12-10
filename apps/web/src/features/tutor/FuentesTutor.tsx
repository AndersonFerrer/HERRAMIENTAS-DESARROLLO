import { Link } from "react-router-dom";
import type { TutorCitation } from "@algo/ports";
import { detalleDeCita } from "../../lib/citas";

/**
 * Fuentes de una respuesta del tutor. Cada cita trae su `href`: la clase, la
 * lista de entregas o la actividad concreta. `compacto` es la variante del dock.
 */
export default function FuentesTutor({
  citas,
  compacto = false,
}: {
  citas: TutorCitation[];
  compacto?: boolean;
}) {
  if (citas.length === 0) return null;

  return (
    <div className="grid gap-1.5">
      <p className="m-0 font-mono text-[0.62rem] tracking-[0.1em] text-slate uppercase">
        Fuentes
      </p>
      <ul className="grid gap-1.5">
        {citas.map((cita, indice) => (
          <li key={`${cita.tipo}-${cita.href}-${indice}`}>
            <Link
              to={cita.href}
              className={
                compacto
                  ? "inline-flex max-w-full min-h-7 items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft px-2 py-0.5 text-[0.7rem] font-medium text-accent-strong transition-colors duration-150 hover:border-accent hover:bg-accent/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  : "inline-flex max-w-full min-h-8 items-center gap-2 rounded-full border border-accent/35 bg-accent-soft px-2.5 py-1 text-[0.76rem] font-medium text-accent-strong transition-colors duration-150 hover:border-accent hover:bg-accent/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              }
            >
              <span
                className={
                  compacto
                    ? "shrink-0 font-mono text-[0.62rem] font-semibold"
                    : "shrink-0 font-mono text-[0.68rem] font-semibold"
                }
              >
                {cita.etiqueta}
              </span>
              <span className="truncate">{detalleDeCita(cita)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
