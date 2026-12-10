import { useMemo } from "react";
import { tokenizar, type TipoToken, type Token } from "../../lib/pseudocodigo";

/**
 * Highlight palette shared by the editor and every read-only code sample:
 * system tokens, not a new palette.
 */
export const COLOR_TOKEN: Record<TipoToken, string> = {
  llano: "text-ink",
  palabra: "font-semibold text-accent-strong",
  cadena: "text-emerald-strong",
  numero: "text-amber-strong",
  comentario: "italic text-slate",
  funcion: "text-accent",
};

/** One span per token; concatenating them always yields the original code. */
export function TokensCodigo({ tokens }: { tokens: Token[] }) {
  return (
    <>
      {tokens.map((token, indice) => (
        <span key={indice} className={COLOR_TOKEN[token.tipo]}>
          {token.texto}
        </span>
      ))}
    </>
  );
}

const BASE =
  "m-0 rounded-[10px] border border-border font-mono leading-[1.7] text-ink whitespace-pre [tab-size:2]";

/**
 * Read-only PSeInt code with the editor's colors. It never trims or rewrites the
 * text: the caller keeps its own size, background, padding and scroll classes.
 */
export default function CodigoPseInt({
  codigo,
  className,
}: {
  codigo: string;
  className?: string;
}) {
  const tokens = useMemo(() => tokenizar(codigo), [codigo]);
  return (
    <pre className={className ? `${BASE} ${className}` : BASE}>
      <TokensCodigo tokens={tokens} />
    </pre>
  );
}
