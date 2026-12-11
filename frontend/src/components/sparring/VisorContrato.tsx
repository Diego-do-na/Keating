import { useState } from "react";
import type { Ataque, Contrato, Riesgo } from "../../api/types";

const PESO: Record<Riesgo, number> = { alto: 3, medio: 2, bajo: 1 };
const COLOR: Record<Riesgo, string> = {
  alto: "var(--color-riesgo-alto)",
  medio: "var(--color-riesgo-medio)",
  bajo: "var(--color-riesgo-bajo)",
};
const ETIQUETA: Record<Riesgo, string> = { alto: "Riesgo alto", medio: "Riesgo medio", bajo: "Riesgo bajo" };

export interface VisorContratoProps {
  contrato: Contrato;
  ataques?: Ataque[];
  resaltar?: number[];
  titulo?: string;
}

/** Hoja del contrato visible dentro de la simulación, con las cláusulas objetadas teñidas por riesgo. */
export function VisorContrato({ contrato, ataques = [], resaltar = [], titulo = "Contrato en revisión" }: VisorContratoProps) {
  const [abierto, setAbierto] = useState(true);
  const porN = new Map<number, Riesgo>();
  for (const a of ataques) {
    const previo = porN.get(a.n);
    if (!previo || PESO[a.riesgo] > PESO[previo]) porN.set(a.n, a.riesgo);
  }
  const marcadas = new Set(resaltar);

  return (
    <section className="kt-vidrio rounded-kt-lg overflow-hidden" aria-label={titulo}>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="w-full flex items-center justify-between gap-3 px-5 py-3.5 bg-transparent border-0 text-left"
      >
        <span className="flex flex-col">
          <span className="text-[12px] font-medium text-oro">{titulo}</span>
          <span className="font-serif text-[18px] font-semibold text-tinta">{contrato.titulo}</span>
        </span>
        <span className="text-[12.5px] text-tinta-suave">
          {abierto ? "Ocultar hoja" : "Ver hoja"} · {contrato.clausulas.length} cláusulas
        </span>
      </button>

      {abierto && (
        <div className="max-h-[440px] overflow-y-auto border-t border-linea bg-papel/80">
          <article className="mx-auto max-w-[860px] px-8 py-7 font-serif text-[16px] leading-[1.65] text-tinta">
            {contrato.preambulo && (
              <p className="m-0 mb-5 text-tinta-suave whitespace-pre-line">{contrato.preambulo}</p>
            )}
            {contrato.clausulas.map((c) => {
              const riesgo = porN.get(c.n);
              const destacada = marcadas.has(c.n);
              return (
                <div
                  key={c.n}
                  className="kt-in relative mb-4 rounded-kt-sm px-4 py-3 transition-colors"
                  style={
                    riesgo
                      ? {
                          background: `color-mix(in srgb, ${COLOR[riesgo]} ${destacada ? 18 : 10}%, transparent)`,
                          borderLeft: `3px solid ${COLOR[riesgo]}`,
                        }
                      : { borderLeft: "3px solid transparent" }
                  }
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="m-0 text-[16px] font-semibold">{c.titulo}</h3>
                    {riesgo && (
                      <span className="font-sans text-[11.5px] font-medium" style={{ color: COLOR[riesgo] }}>
                        {ETIQUETA[riesgo]}
                      </span>
                    )}
                  </div>
                  <p className="m-0 mt-1 whitespace-pre-line">{c.texto}</p>
                </div>
              );
            })}
          </article>
        </div>
      )}
    </section>
  );
}
