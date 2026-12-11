import { Fragment, useMemo } from "react";
import { GLOSARIO, type TerminoGlosario } from "../../data/glosario";
import { LEY_NOMBRES } from "../fundamentos/helpers";
import { Flotante, useTarjeta } from "./Flotante";

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const INDICE = new Map<string, TerminoGlosario>();
for (const t of GLOSARIO) for (const v of t.variantes) INDICE.set(v.toLowerCase(), t);
// Las variantes más largas primero, para que "daños y perjuicios" gane a "daños".
const PATRON = new RegExp(
  `(?<![\\p{L}])(${[...INDICE.keys()].sort((a, b) => b.length - a.length).map(escapar).join("|")})(?![\\p{L}])`,
  "giu",
);

function Termino({ texto, termino }: { texto: string; termino: TerminoGlosario }) {
  const { ancla, abrir, cerrar, mantener, cerrarYa } = useTarjeta();
  return (
    <>
      <span
        className="ex-term"
        tabIndex={0}
        onMouseEnter={(e) => abrir(e.currentTarget)}
        onMouseLeave={cerrar}
        onFocus={(e) => abrir(e.currentTarget)}
        onBlur={cerrar}
        onClick={(e) => e.stopPropagation()}
      >
        {texto}
      </span>
      <Flotante ancla={ancla} onEnter={mantener} onLeave={cerrar} onEscape={cerrarYa}>
        <span className="ex-pop-etq">Glosario</span>
        <h4>{termino.termino}</h4>
        <p>{termino.definicion}</p>
        <div className="ex-pop-ref">
          {termino.referencias.map((r) => `${LEY_NOMBRES[r.ley] ?? r.ley}, art. ${r.articulo}`).join(" · ")}
        </div>
      </Flotante>
    </>
  );
}

/** Subraya los términos del glosario y los explica al pasar el cursor. */
export function TextoConGlosario({ texto }: { texto: string }) {
  const partes = useMemo(() => {
    const salida: Array<string | { texto: string; termino: TerminoGlosario }> = [];
    let ultimo = 0;
    for (const m of texto.matchAll(PATRON)) {
      const t = INDICE.get(m[0].toLowerCase());
      if (!t || m.index === undefined) continue;
      if (m.index > ultimo) salida.push(texto.slice(ultimo, m.index));
      salida.push({ texto: m[0], termino: t });
      ultimo = m.index + m[0].length;
    }
    if (ultimo < texto.length) salida.push(texto.slice(ultimo));
    return salida;
  }, [texto]);

  return (
    <>
      {partes.map((p, i) =>
        typeof p === "string" ? <Fragment key={i}>{p}</Fragment> : <Termino key={i} texto={p.texto} termino={p.termino} />,
      )}
    </>
  );
}
