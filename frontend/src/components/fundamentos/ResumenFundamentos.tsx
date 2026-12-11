import type { Fundamento } from "../../api/types";
import { cn } from "../ui/cn";
import { resumirFundamentos } from "./helpers";

export interface ResumenFundamentosProps {
  fundamentos: readonly Fundamento[];
  className?: string;
}

export function ResumenFundamentos({
  fundamentos,
  className,
}: ResumenFundamentosProps) {
  const resumen = resumirFundamentos(fundamentos);
  if (!resumen) return null;

  return (
    <p
      className={cn(
        "m-0 font-mono text-[11px] tracking-[0.02em] text-muted",
        className,
      )}
    >
      {resumen.texto}
    </p>
  );
}
