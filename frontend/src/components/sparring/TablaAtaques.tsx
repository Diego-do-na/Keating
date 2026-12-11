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
    <div className="glass overflow-x-auto">
      <table className="w-full border-collapse text-left text-kt-base">
        <thead>
          <tr className="border-b border-borde">
            <th className="label px-4 py-3 w-[72px]">Cl.</th>
            <th className="label px-4 py-3">Cláusula</th>
            <th className="label px-4 py-3">Riesgo</th>
            <th className="label px-4 py-3">Fundamento</th>
            <th className="label px-4 py-3">Costo posible</th>
            <th className="label px-4 py-3 w-[120px]">Estado</th>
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
            const retrasoMs = esReciente ? 0 : Math.min(idx, 10) * 50;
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
                className="kt-in cursor-pointer border-b border-borde last:border-b-0 hover:bg-surface transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
              >
                <td className="px-4 py-3 align-top font-mono text-secundario whitespace-nowrap">CL. {a.n}</td>
                <td className="px-4 py-3 align-top">
                  <div className="font-medium text-texto">{cl?.titulo ?? `Cláusula ${a.n}`}</div>
                  <p className="m-0 mt-1 text-kt-sm text-secundario leading-snug line-clamp-2">
                    <StreamingText text={a.ataque} active={esReciente} charsPerSec={120} />
                  </p>
                </td>
                <td className="px-4 py-3 align-top"><RiesgoPill riesgo={a.riesgo} /></td>
                <td className="px-4 py-3 align-top">
                  {primerFundamento ? (
                    <div className="inline-flex items-center gap-1.5">
                      <FundamentoPill fundamento={primerFundamento} />
                      {extraFundamentos > 0 && (
                        <span className="font-mono text-[10.5px] text-muted">
                          +{extraFundamentos}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="font-mono text-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3 align-top font-mono text-secundario">{a.costo_posible || "—"}</td>
                <td className="px-4 py-3 align-top">
                  {perdida ? <Pill tone="danger">PERDIDA</Pill>
                    : defendida ? <Pill tone="savings">DEFENDIDA</Pill>
                    : <span className="text-muted text-kt-sm">Sin defender</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
