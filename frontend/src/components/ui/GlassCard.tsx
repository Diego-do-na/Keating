import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type GlassCardVariant = "glass" | "glass-pop" | "solida" | "sólida";
export type GlassCardPadding = "none" | "sm" | "md" | "lg";

export interface GlassCardProps extends HTMLAttributes<HTMLElement> {
  variant?: GlassCardVariant;
  padding?: GlassCardPadding;
  animate?: boolean;
  as?: "div" | "section" | "article" | "aside";
}

const VARIANT_CLASSES: Record<GlassCardVariant, string> = {
  glass: "bg-papel border border-linea rounded-kt shadow-[var(--papel-sombra)]",
  "glass-pop": "bg-papel border border-linea rounded-kt-lg shadow-[var(--papel-elevado)]",
  solida: "bg-marfil/70 border border-linea rounded-kt",
  "sólida": "bg-marfil/70 border border-linea rounded-kt",
};

const PADDING_CLASSES: Record<GlassCardPadding, string> = {
  none: "",
  sm: "p-3.5",
  md: "p-5",
  lg: "p-6",
};

export function GlassCard({
  variant = "glass",
  padding = "md",
  animate = false,
  as: Tag = "div",
  className,
  children,
  ...rest
}: GlassCardProps) {
  return (
    <Tag
      className={cn(
        VARIANT_CLASSES[variant],
        PADDING_CLASSES[padding],
        animate && "kt-in",
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
