import { forwardRef } from "react";
import type { Ataque, Contrato } from "../../api/types";
import { TextoConGlosario } from "./TextoConGlosario";

const PESO = { alto: 3, medio: 2, bajo: 1 } as const;

/** El ataque más grave por cláusula. */
export function ataquePrincipal(ataques: Ataque[]): Map<number, Ataque> {
  const mapa = new Map<number, Ataque>();
  for (const a of ataques) {
    const previo = mapa.get(a.n);
    if (!previo || PESO[a.riesgo] > PESO[previo.riesgo]) mapa.set(a.n, a);
  }
  return mapa;
}

export interface HojaContratoProps {
  contrato: Contrato;
  folio: string;
  version: number;
  ataques: Ataque[];
  activa: number | null;
  analizando: boolean;
  aceptadas: number[];
  onActivar: (n: number) => void;
}

/** La hoja del contrato, en serif sobre papel. Cada cláusula se tiñe al llegar su ataque. */
export const HojaContrato = forwardRef<HTMLDivElement, HojaContratoProps>(function HojaContrato(
  { contrato, folio, version, ataques, activa, analizando, aceptadas, onActivar },
  ref,
) {
  const porN = ataquePrincipal(ataques);
  return (
    <div className="ex-hoja-scroll" ref={ref} aria-label="Hoja del contrato">
      <div className="ex-hoja">
        {analizando && <div className="ex-scan" aria-hidden="true" />}
        <header className="ex-hoja-enc">
          <div className="ex-etiqueta">
            Expediente {folio} · versión {version}
          </div>
          <h2>{contrato.titulo}</h2>
          <hr className="ex-regla-oro" style={{ marginTop: "1rem" }} />
        </header>
        {contrato.preambulo && <p className="ex-preambulo"><TextoConGlosario texto={contrato.preambulo} /></p>}
        {contrato.clausulas.map((c) => {
          const a = porN.get(c.n);
          const activaEsta = activa === c.n;
          return (
            <section
              key={c.n}
              data-cl={c.n}
              data-riesgo={a?.riesgo}
              className={`ex-clausula${activaEsta ? " ex-activa" : ""}${a ? " ex-llega" : ""}`}
              tabIndex={a ? 0 : undefined}
              role={a ? "button" : undefined}
              aria-label={a ? `Cláusula ${c.n}, riesgo ${a.riesgo}. Ver hallazgo` : undefined}
              onClick={a ? () => onActivar(c.n) : undefined}
              onKeyDown={a ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onActivar(c.n)) : undefined}
            >
              <h3>
                <span className="ex-n">CL. {String(c.n).padStart(2, "0")}</span>
                <span>{c.titulo}</span>
                {aceptadas.includes(c.n) && <span className="ex-marca">Redacción aceptada</span>}
              </h3>
              <p><TextoConGlosario texto={c.texto} /></p>
            </section>
          );
        })}
      </div>
    </div>
  );
});
