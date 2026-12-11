import type { Riesgo } from "../../api/types";
import { cn } from "./cn";
import type { PillProps } from "./Pill";

export interface RiesgoPillProps extends Omit<PillProps, "tone" | "children"> {
  riesgo: Riesgo;
}

const RIESGO_MAP: Record<
  Riesgo,
  {
    label: string;
    nivel: 0 | 1 | 2;
    contenedor: string;
    luzActiva: string;
    pulso?: boolean;
  }
> = {
  bajo: {
    label: "BAJO",
    nivel: 0,
    contenedor: "bg-savings-soft border-savings-border text-savings-text",
    luzActiva: "bg-savings",
  },
  medio: {
    label: "MEDIO",
    nivel: 1,
    contenedor: "bg-attention-soft border-attention-border text-attention-text",
    luzActiva: "bg-attention",
  },
  alto: {
    label: "ALTO",
    nivel: 2,
    contenedor: "bg-danger-soft border-danger-border text-danger-text",
    luzActiva: "bg-danger",
    pulso: true,
  },
};

const LUCES: readonly number[] = [0, 1, 2];

/**
 * Semáforo de riesgo (bajo, medio, alto) con la palabra siempre escrita.
 * Nunca depende solo del color: combina tres luces de nivel y la etiqueta en mono.
 */
export function RiesgoPill({ riesgo, className, ...rest }: RiesgoPillProps) {
  const { label, nivel, contenedor, luzActiva, pulso } = RIESGO_MAP[riesgo];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono font-medium text-[10.5px] leading-none tracking-[0.04em]",
        "px-2 py-[3px] rounded-[3px] border whitespace-nowrap",
        contenedor,
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden="true"
        className="inline-flex items-center gap-[3px] shrink-0"
      >
        {LUCES.map((idx) => {
          const encendida = idx === nivel;
          return (
            <span
              key={idx}
              className={cn(
                "w-[5px] h-[5px] rounded-full transition-opacity duration-200",
                encendida ? luzActiva : "bg-current opacity-20",
              )}
              style={
                encendida && pulso
                  ? { animation: "kt-led-danger 2.2s ease-out infinite" }
                  : undefined
              }
            />
          );
        })}
      </span>
      <span>{label}</span>
    </span>
  );
}
