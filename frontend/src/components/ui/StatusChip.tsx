import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export interface StatusChipProps extends HTMLAttributes<HTMLSpanElement> {
  on: boolean;
  label: string;
  detail?: string;
}

export function StatusChip({
  on,
  label,
  detail,
  className,
  ...rest
}: StatusChipProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      data-on={on ? "" : undefined}
      className={cn(
        "glass-control inline-flex items-center gap-2 min-h-[32px] px-3 text-[12px] leading-none",
        on ? "text-texto" : "text-secundario",
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden="true"
        className={cn(
          "w-2 h-2 rounded-full shrink-0",
          on ? "bg-savings" : "bg-borde-fuerte",
        )}
        style={
          on ? { animation: "kt-led 2s ease-out infinite" } : undefined
        }
      />
      <span>{label}</span>
      {detail && (
        <span className="font-mono text-[11px] text-muted">{detail}</span>
      )}
    </span>
  );
}
