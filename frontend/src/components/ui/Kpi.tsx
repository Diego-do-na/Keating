import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export interface KpiProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  figure: ReactNode;
  sub?: ReactNode;
  hero?: boolean;
}

export function Kpi({
  label,
  figure,
  sub,
  hero = false,
  className,
  style,
  ...rest
}: KpiProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 min-h-[118px] px-4 py-3.5",
        hero
          ? "rounded-kt border border-[rgba(255,255,255,0.18)] text-on-dark shadow-[var(--kt-shadow-md)]"
          : "glass text-texto",
        className,
      )}
      style={
        hero
          ? {
              background:
                "linear-gradient(130deg, var(--kt-side-a), var(--kt-side-b) 70%, var(--kt-side-c))",
              ...style,
            }
          : style
      }
      {...rest}
    >
      <span className={cn("label", hero && "!text-on-dark-2")}>{label}</span>
      <div className={cn("figure mt-auto", hero && "!text-[34px]")}>{figure}</div>
      {sub !== undefined && sub !== null && (
        <span
          className={cn(
            "text-[12px] leading-snug",
            hero ? "text-on-dark-2" : "text-secundario",
          )}
        >
          {sub}
        </span>
      )}
    </div>
  );
}
