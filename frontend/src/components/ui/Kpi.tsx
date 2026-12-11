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
        "flex flex-col gap-2 min-h-[116px] px-5 py-4 rounded-kt border bg-papel text-tinta shadow-[var(--papel-sombra)]",
        hero ? "border-linea border-t-2 border-t-oro" : "border-linea",
        className,
      )}
      style={style}
      {...rest}
    >
      <span className="text-[12.5px] font-medium text-tinta-suave leading-snug">
        {label}
      </span>
      <div
        className={cn(
          "figure mt-auto",
          hero ? "text-[34px] text-tinta" : "text-[26px] text-tinta",
        )}
      >
        {figure}
      </div>
      {sub !== undefined && sub !== null && (
        <span className="text-[12px] leading-snug text-tinta-suave">
          {sub}
        </span>
      )}
    </div>
  );
}
