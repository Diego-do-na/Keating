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
    label: "Bajo",
    nivel: 0,
    contenedor: "bg-riesgo-bajo/12 border-riesgo-bajo/40 text-riesgo-bajo",
    luzActiva: "bg-riesgo-bajo",
  },
  medio: {
    label: "Medio",
    nivel: 1,
    contenedor: "bg-riesgo-medio/12 border-riesgo-medio/40 text-riesgo-medio",
    luzActiva: "bg-riesgo-medio",
  },
  alto: {
    label: "Alto",
    nivel: 2,
    contenedor: "bg-riesgo-alto/12 border-riesgo-alto/45 text-riesgo-alto",
    luzActiva: "bg-riesgo-alto",
    pulso: true,
  },
};

const LUCES: readonly number[] = [0, 1, 2];

/**
 * Semáforo de riesgo (bajo, medio, alto) con la palabra siempre escrita.
 * Nunca depende solo del color: combina tres puntos de nivel y la etiqueta legible.
 */
export function RiesgoPill({ riesgo, className, ...rest }: RiesgoPillProps) {
  const { label, nivel, contenedor, luzActiva, pulso } = RIESGO_MAP[riesgo];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-sans font-medium text-[12px] leading-none",
        "px-2.5 py-[4px] rounded-[3px] border whitespace-nowrap",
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
                  ? { animation: "kt-led-danger 2.4s ease-out infinite" }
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
