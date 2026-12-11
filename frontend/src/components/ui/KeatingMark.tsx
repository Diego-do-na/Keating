import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export interface KeatingMarkProps extends HTMLAttributes<HTMLSpanElement> {
  /** Tamaño en píxeles del icono de la balanza (por defecto 24). */
  size?: number;
  /** Muestra el wordmark "Keating" en Lora 600 junto al icono. */
  wordmark?: boolean;
}

export function KeatingMark({
  size = 24,
  wordmark = false,
  className,
  ...rest
}: KeatingMarkProps) {
  const wordmarkSize = Math.max(15, Math.round(size * 0.78));

  return (
    <span
      className={cn("inline-flex items-center gap-2 select-none", className)}
      {...rest}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        role={wordmark ? undefined : "img"}
        aria-label={wordmark ? undefined : "Keating"}
        aria-hidden={wordmark ? true : undefined}
        className="shrink-0"
      >
        {/* Fiel (columna central), pivote, base y cruz */}
        <path d="M14 4.5V23" />
        <path d="M9.5 23h9" />
        <path d="M5.5 9h17" />
        <circle cx="14" cy="9" r="1.4" fill="currentColor" stroke="none" />

        {/* Plato izquierdo en --kt-savings */}
        <g stroke="var(--kt-savings)">
          <path d="M6 9L3 16.5M6 9L9 16.5" />
          <path d="M2.5 16.5h7a3.5 3.5 0 0 1-7 0Z" />
        </g>

        {/* Plato derecho en currentColor */}
        <path d="M22 9L19 16.5M22 9L25 16.5" />
        <path d="M18.5 16.5h7a3.5 3.5 0 0 1-7 0Z" />
      </svg>

      {wordmark && (
        <span className="wordmark" style={{ fontSize: `${wordmarkSize}px` }}>
          Keating
        </span>
      )}
    </span>
  );
}
