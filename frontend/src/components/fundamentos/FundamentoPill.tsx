import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { Fundamento } from "../../api/types";
import { cn } from "../ui/cn";
import { etiquetaFundamento, nombreLey } from "./helpers";
import { FundamentoPopover } from "./FundamentoPopover";
import "./fundamentos.css";

export interface FundamentoPillProps {
  fundamento: Fundamento;
  className?: string;
  /** Si es true (por defecto), al pasar el cursor, enfocar o hacer clic se abre el FundamentoPopover. */
  interactive?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function FundamentoPill({ fundamento, className, interactive = true, onOpenChange }: FundamentoPillProps) {
  const [hover, setHover] = useState(false); // cursor sobre la píldora o la tarjeta
  const [fijado, setFijado] = useState(false); // clic: la tarjeta queda abierta
  const triggerRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const abierto = hover || fijado;

  const esTesis = fundamento.tipo === "tesis";
  const etiqueta = etiquetaFundamento(fundamento);
  const leyCompleta = nombreLey(fundamento);

  useEffect(() => onOpenChange?.(abierto), [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const entrar = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHover(true), 110);
  };
  const salir = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHover(false), 200);
  };
  const cerrar = () => {
    window.clearTimeout(timer.current);
    setHover(false);
    setFijado(false);
  };

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (fijado) cerrar();
    else setFijado(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === " ") event.stopPropagation();
  }

  const clases = cn("fd-pill", esTesis && "fd-pill-tesis", abierto && "fd-pill-abierta");

  if (!interactive) {
    return <span className={cn(clases, className)} title={leyCompleta}>{etiqueta}</span>;
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        onMouseEnter={entrar}
        onMouseLeave={salir}
        onFocus={entrar}
        onBlur={salir}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(clases, className)}
      >
        {etiqueta}
      </button>

      <FundamentoPopover
        fundamento={fundamento}
        open={abierto}
        onClose={cerrar}
        anchorEl={triggerRef.current}
        onHoverChange={(dentro) => (dentro ? (window.clearTimeout(timer.current), setHover(true)) : salir())}
      />
    </>
  );
}
