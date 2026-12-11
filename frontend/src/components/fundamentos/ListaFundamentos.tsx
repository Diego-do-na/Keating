import type { Fundamento } from "../../api/types";
import { cn } from "../ui/cn";
import { FundamentoPill } from "./FundamentoPill";
import { claveFundamento, unirFundamentos } from "./helpers";

export interface ListaFundamentosProps {
  fundamentos?: readonly Fundamento[];
  className?: string;
}

export function ListaFundamentos({
  fundamentos,
  className,
}: ListaFundamentosProps) {
  const unicos = unirFundamentos(fundamentos);
  if (unicos.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {unicos.map((fundamento) => (
        <FundamentoPill
          key={claveFundamento(fundamento)}
          fundamento={fundamento}
        />
      ))}
    </div>
  );
}
