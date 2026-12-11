import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type PillTone = "savings" | "attention" | "danger" | "info";

export interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  tone: PillTone;
  children: ReactNode;
}

const TONE_CLASSES: Record<PillTone, string> = {
  savings: "text-riesgo-bajo border-riesgo-bajo/40 bg-riesgo-bajo/10",
  attention: "text-riesgo-medio border-riesgo-medio/40 bg-riesgo-medio/10",
  danger: "text-riesgo-alto border-riesgo-alto/40 bg-riesgo-alto/10",
  info: "text-azul-tinta border-azul-tinta/35 bg-azul-tinta/8",
};

export function Pill({ tone, className, children, ...rest }: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-sans font-medium text-[11.5px] leading-none",
        "px-2 py-[4px] rounded-[3px] border whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden="true"
        className="w-[5px] h-[5px] rounded-full bg-current shrink-0"
      />
      <span>{children}</span>
    </span>
  );
}
