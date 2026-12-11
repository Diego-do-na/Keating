import { useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { Fundamento } from "../../api/types";
import { Pill } from "../ui";
import { cn } from "../ui/cn";
import { etiquetaFundamento, nombreLey } from "./helpers";
import { FundamentoPopover } from "./FundamentoPopover";

export interface FundamentoPillProps {
  fundamento: Fundamento;
  className?: string;
  /** Si es true (por defecto), al hacer clic abre el FundamentoPopover. */
  interactive?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function FundamentoPill({
  fundamento,
  className,
  interactive = true,
  onOpenChange,
}: FundamentoPillProps) {
  const [abierto, setAbierto] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const esTesis = fundamento.tipo === "tesis";
  const tone = esTesis ? "savings" : "info";
  const etiqueta = etiquetaFundamento(fundamento);
  const leyCompleta = nombreLey(fundamento);

  function actualizar(siguiente: boolean) {
    setAbierto(siguiente);
    onOpenChange?.(siguiente);
  }

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    actualizar(!abierto);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.stopPropagation();
    }
  }

  if (!interactive) {
    return (
      <Pill tone={tone} className={className} title={leyCompleta}>
        {etiqueta}
      </Pill>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        title={`${etiqueta} · ${leyCompleta}`}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          "inline-flex items-center p-0 border-0 bg-transparent rounded-[3px] align-middle",
          "transition-transform duration-150 hover:-translate-y-[0.5px]",
          className,
        )}
      >
        <Pill
          tone={tone}
          className={cn(
            "transition-colors duration-150",
            esTesis
              ? abierto
                ? "bg-savings-soft"
                : "hover:bg-savings-soft"
              : abierto
                ? "bg-info-soft"
                : "hover:bg-info-soft",
          )}
        >
          {etiqueta}
        </Pill>
      </button>

      <FundamentoPopover
        fundamento={fundamento}
        open={abierto}
        onClose={() => actualizar(false)}
        anchorEl={triggerRef.current}
      />
    </>
  );
}
