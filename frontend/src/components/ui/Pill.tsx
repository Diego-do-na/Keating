import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type PillTone = "savings" | "attention" | "danger" | "info";

export interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  tone: PillTone;
  children: ReactNode;
}

const TONE_CLASSES: Record<PillTone, string> = {
  savings: "text-savings-text",
  attention: "text-attention-text",
  danger: "text-danger-text",
  info: "text-info-text",
};

export function Pill({ tone, className, children, ...rest }: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono font-medium text-[10.5px] leading-none tracking-[0.03em]",
        "px-[7px] py-[3px] rounded-[3px] border border-current whitespace-nowrap",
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
