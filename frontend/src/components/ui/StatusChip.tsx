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
        "inline-flex items-center gap-2 min-h-[30px] px-3 rounded-[4px] border border-linea bg-papel text-[12px] leading-none",
        on ? "text-tinta" : "text-tinta-suave",
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden="true"
        className={cn(
          "w-2 h-2 rounded-full shrink-0",
          on ? "bg-riesgo-bajo" : "bg-linea",
        )}
        style={on ? { animation: "kt-led 2.2s ease-out infinite" } : undefined}
      />
      <span className="font-medium">{label}</span>
      {detail && (
        <span className="text-[11.5px] text-tinta-suave">{detail}</span>
      )}
    </span>
  );
}
