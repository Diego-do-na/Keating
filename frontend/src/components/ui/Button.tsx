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
    "bg-tinta text-inverso border-tinta enabled:hover:opacity-90",
  secundario:
    "bg-papel text-tinta border-linea enabled:hover:border-oro/70 enabled:hover:bg-marfil",
  peligro:
    "bg-riesgo-alto text-inverso border-transparent enabled:hover:opacity-90",
  fantasma:
    "bg-transparent text-tinta-suave border-transparent enabled:hover:bg-marfil enabled:hover:text-tinta",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[32px] px-3 text-kt-sm",
  md: "min-h-[38px] px-4 text-kt-base",
  lg: "min-h-[42px] px-5 text-kt-base",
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
        "inline-flex items-center justify-center gap-2 rounded-kt-sm border font-medium leading-none select-none",
        "transition-[background-color,color,border-color,transform,opacity] duration-150",
        "enabled:hover:-translate-y-[0.5px] enabled:active:translate-y-[0.5px]",
        "disabled:opacity-45 disabled:cursor-not-allowed",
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
