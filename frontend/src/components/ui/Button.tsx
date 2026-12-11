import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

export type ButtonVariant = "primario" | "secundario" | "peligro" | "fantasma";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Motivo mostrado en el atributo title cuando el botón está deshabilitado. */
  disabledReason?: string;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primario:
    "bg-savings text-inverso border-transparent enabled:hover:bg-savings-hover",
  secundario:
    "bg-surface text-texto border-borde-fuerte enabled:hover:bg-surface-muted",
  peligro:
    "bg-danger text-inverso border-transparent enabled:hover:bg-danger-hover",
  fantasma:
    "bg-transparent text-secundario border-transparent enabled:hover:bg-surface-muted enabled:hover:text-texto",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[32px] px-3 text-kt-sm",
  md: "min-h-[38px] px-4 text-kt-base",
  lg: "min-h-[44px] px-5 text-kt-base",
};

export function Button({
  variant = "primario",
  size = "md",
  disabled,
  disabledReason,
  loading = false,
  title,
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);
  const resolvedTitle = title ?? (isDisabled ? disabledReason : undefined);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      title={resolvedTitle}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-kt-sm border font-semibold leading-none select-none",
        "transition-[background-color,color,border-color,transform,opacity] duration-150",
        "enabled:hover:-translate-y-[1px] enabled:active:translate-y-[1px] enabled:active:scale-[0.98]",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
