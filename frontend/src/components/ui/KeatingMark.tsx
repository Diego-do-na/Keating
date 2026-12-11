import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export interface KeatingMarkProps extends HTMLAttributes<HTMLSpanElement> {
  /** Tamaño en píxeles de la marca provisional K (por defecto 28). */
  size?: number;
  /** Muestra el wordmark "Keating" en Crimson Pro junto al monograma. */
  wordmark?: boolean;
}

export function KeatingMark({
  size = 28,
  wordmark = false,
  className,
  ...rest
}: KeatingMarkProps) {
  const monogramSize = Math.max(16, Math.round(size * 0.68));
  const wordmarkSize = Math.max(17, Math.round(size * 0.76));

  return (
    <span
      className={cn("inline-flex items-center gap-2.5 select-none", className)}
      {...rest}
    >
      <span
        role={wordmark ? undefined : "img"}
        aria-label={wordmark ? undefined : "Keating"}
        aria-hidden={wordmark ? true : undefined}
        style={{ width: `${size}px`, height: `${size}px`, fontSize: `${monogramSize}px` }}
        className="inline-flex items-center justify-center shrink-0 rounded-[4px] border border-oro/65 bg-marfil font-serif font-semibold leading-none text-oro"
      >
        K
      </span>

      {wordmark && (
        <span
          className="wordmark text-tinta"
          style={{ fontSize: `${wordmarkSize}px` }}
        >
          Keating
        </span>
      )}
    </span>
  );
}
