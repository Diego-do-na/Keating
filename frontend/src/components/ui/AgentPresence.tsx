import type { CSSProperties, HTMLAttributes } from "react";
import { cn } from "./cn";

export type AgentState = "idle" | "working" | "waiting" | "done" | "error";
export type AgentPresenceSize = "sm" | "md" | "lg" | number;

export interface AgentPresenceProps extends HTMLAttributes<HTMLSpanElement> {
  state: AgentState;
  name: string;
  phrase: string;
  size?: AgentPresenceSize;
}

const SIZE_PX: Record<Exclude<AgentPresenceSize, number>, number> = {
  sm: 18,
  md: 26,
  lg: 48,
};

const ASCENDING_DOTS = [
  { cx: 8, cy: 36, r: 2.6, delay: "0s", lead: false },
  { cx: 18, cy: 29, r: 3.4, delay: "0.14s", lead: false },
  { cx: 28, cy: 22, r: 4.4, delay: "0.28s", lead: false },
  { cx: 39, cy: 14, r: 5.4, delay: "0.42s", lead: true },
] as const;

function dotStyle(state: AgentState, lead: boolean, delay: string): CSSProperties {
  const base: CSSProperties = {
    transformBox: "fill-box",
    transformOrigin: "50% 100%",
    fill: lead ? "var(--color-tinta)" : "var(--color-oro)",
  };

  if (state === "idle") {
    return { ...base, opacity: 0.35 };
  }

  if (state === "working") {
    return {
      ...base,
      animation: "kt-rise 1.4s cubic-bezier(.4, 0, .2, 1) infinite",
      animationDelay: delay,
    };
  }

  if (state === "waiting") {
    return lead
      ? {
          ...base,
          fill: "var(--color-riesgo-medio)",
          animation: "kt-wait 1.8s ease-in-out infinite",
        }
      : { ...base, opacity: 0.35 };
  }

  if (state === "error") {
    return { ...base, fill: "var(--color-riesgo-alto)" };
  }

  // done: todos sólidos con punto guía en salvia
  return {
    ...base,
    fill: lead ? "var(--color-riesgo-bajo)" : "var(--color-oro)",
  };
}

export function AgentPresence({
  state,
  name,
  phrase,
  size = "md",
  className,
  ...rest
}: AgentPresenceProps) {
  const px = typeof size === "number" ? size : SIZE_PX[size];

  return (
    <span
      role="status"
      aria-live="polite"
      data-state={state}
      className={cn("inline-flex items-center gap-2.5", className)}
      {...rest}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 48 48"
        aria-hidden="true"
        className="shrink-0 overflow-visible"
      >
        {ASCENDING_DOTS.map((dot, idx) => (
          <circle
            key={idx}
            cx={dot.cx}
            cy={dot.cy}
            r={dot.r}
            style={dotStyle(state, dot.lead, dot.delay)}
          />
        ))}
      </svg>

      <span className="flex flex-col leading-[1.35] min-w-0">
        <b className="text-[13.5px] font-semibold text-tinta truncate">{name}</b>
        <small className="text-[12px] text-tinta-suave truncate">{phrase}</small>
      </span>
    </span>
  );
}
