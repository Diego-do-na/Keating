import type { Ataque, Clausula } from "../../api/types";
import { FundamentoPill, unirFundamentos } from "../fundamentos";
import { Pill, RiesgoPill, StreamingText } from "../ui";

export interface TablaAtaquesProps {
  ataques: Ataque[];
  clausulas: Clausula[];
  perdidas: number[];
  defendidas: number[];
  /** Números de cláusula recién recibidos en streaming para revelar su texto con cursor. */
  recientes?: number[];
  onAbrir: (n: number) => void;
}

export function TablaAtaques({
  ataques,
  clausulas,
  perdidas,
  defendidas,
  recientes = [],
  onAbrir,
}: TablaAtaquesProps) {
  return (
    <div className="bg-papel border border-linea rounded-kt shadow-[var(--papel-sombra)] overflow-x-auto">
      <table className="w-full border-collapse text-left text-kt-base">
        <thead>
          <tr className="border-b border-linea bg-marfil/60">
            <th scope="col" className="px-4 py-3 text-[12px] font-medium text-tinta-suave w-[86px]">
              Cláusula
            </th>
            <th scope="col" className="px-4 py-3 text-[12px] font-medium text-tinta-suave">
              Objeción de la contraparte
            </th>
            <th scope="col" className="px-4 py-3 text-[12px] font-medium text-tinta-suave">
              Riesgo
            </th>
            <th scope="col" className="px-4 py-3 text-[12px] font-medium text-tinta-suave">
              Fundamento
            </th>
            <th scope="col" className="px-4 py-3 text-[12px] font-medium text-tinta-suave">
              Impacto estimado
            </th>
            <th scope="col" className="px-4 py-3 text-[12px] font-medium text-tinta-suave w-[132px]">
              Estado
            </th>
          </tr>
        </thead>
        <tbody>
          {ataques.map((a, idx) => {
            const cl = clausulas.find((c) => c.n === a.n);
            const perdida = perdidas.includes(a.n);
            const defendida = defendidas.includes(a.n);
            const esReciente = recientes.includes(a.n);
            const fundamentos = unirFundamentos(a.fundamentos);
            const primerFundamento = fundamentos[0];
            const extraFundamentos = fundamentos.length - 1;
            const retrasoMs = esReciente ? 0 : Math.min(idx, 10) * 45;
            return (
              <tr
                key={a.n}
                tabIndex={0}
                role="button"
                aria-label={`Abrir ataque a la cláusula ${a.n}`}
                onClick={() => onAbrir(a.n)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onAbrir(a.n);
                  }
                }}
                style={{ animationDelay: `${retrasoMs}ms` }}
                className="kt-in cursor-pointer border-b border-linea last:border-b-0 hover:bg-marfil/70 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-oro)] focus-visible:outline-offset-[-2px]"
              >
                <td className="px-4 py-3.5 align-top font-mono text-[12.5px] font-medium text-oro whitespace-nowrap">
                  Cl. {String(a.n).padStart(2, "0")}
                </td>
                <td className="px-4 py-3.5 align-top">
                  <div className="font-serif text-[16.5px] font-semibold text-tinta leading-snug">
                    {cl?.titulo ?? `Cláusula ${a.n}`}
                  </div>
                  <p className="m-0 mt-1 text-kt-sm text-tinta-suave leading-relaxed line-clamp-2">
                    <StreamingText text={a.ataque} active={esReciente} charsPerSec={120} />
                  </p>
                </td>
                <td className="px-4 py-3.5 align-top">
                  <RiesgoPill riesgo={a.riesgo} />
                </td>
                <td className="px-4 py-3.5 align-top">
                  {primerFundamento ? (
                    <div className="inline-flex items-center gap-1.5">
                      <FundamentoPill fundamento={primerFundamento} />
                      {extraFundamentos > 0 && (
                        <span className="font-mono text-[11px] text-tinta-suave">
                          +{extraFundamentos}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="font-mono text-tinta-suave/60">—</span>
                  )}
                </td>
                <td className="px-4 py-3.5 align-top font-mono text-[12.5px] text-tinta-suave">
                  {a.costo_posible || "—"}
                </td>
                <td className="px-4 py-3.5 align-top">
                  {perdida ? (
                    <Pill tone="danger">Perdida</Pill>
                  ) : defendida ? (
                    <Pill tone="savings">Defendida</Pill>
                  ) : (
                    <span className="text-tinta-suave text-kt-sm">Sin defender</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
