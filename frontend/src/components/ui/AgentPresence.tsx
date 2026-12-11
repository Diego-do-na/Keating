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
  sm: 22,
  md: 34,
  lg: 48,
};

const TONO: Record<AgentState, string> = {
  idle: "var(--color-oro)",
  working: "var(--color-oro)",
  waiting: "var(--color-riesgo-medio)",
  done: "var(--color-riesgo-bajo)",
  error: "var(--color-riesgo-alto)",
};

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
        <circle
          cx="24"
          cy="24"
          r="21"
          fill="var(--color-papel)"
          stroke={TONO[state]}
          strokeWidth="1.5"
          strokeDasharray={state === "working" ? "6 5" : undefined}
          style={
            state === "working"
              ? { transformOrigin: "24px 24px", animation: "kt-sello-gira 6s linear infinite" }
              : state === "waiting"
                ? { animation: "kt-wait 1.8s ease-in-out infinite" }
                : { opacity: state === "idle" ? 0.7 : 1 }
          }
        />
        <circle cx="24" cy="24" r="16.5" fill="none" stroke={TONO[state]} strokeWidth="0.6" opacity="0.6" />
        <text
          x="24"
          y="30.5"
          textAnchor="middle"
          fontFamily="var(--font-serif)"
          fontSize="19"
          fontWeight="600"
          fill="var(--color-tinta)"
        >
          {(name.trim()[0] ?? "K").toUpperCase()}
        </text>
      </svg>

      <span className="flex flex-col leading-[1.35] min-w-0">
        <b className="text-[13.5px] font-semibold text-tinta truncate">{name}</b>
        <small className="text-[12px] text-tinta-suave truncate">{phrase}</small>
      </span>
    </span>
  );
}
