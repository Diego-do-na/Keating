import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type AvisoTipo = "exito" | "éxito" | "error";

export interface AvisoProps extends HTMLAttributes<HTMLDivElement> {
  tipo: AvisoTipo;
  titulo: string;
  detalle?: ReactNode;
  onClose?: () => void;
  action?: ReactNode;
}

export function Aviso({
  tipo,
  titulo,
  detalle,
  onClose,
  action,
  className,
  ...rest
}: AvisoProps) {
  const isError = tipo === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "kt-in flex items-start justify-between gap-3 rounded-kt border px-4 py-3",
        isError
          ? "bg-danger-soft border-danger-border text-danger-text"
          : "bg-savings-soft border-savings-border text-savings-text",
        className,
      )}
      {...rest}
    >
      <div className="min-w-0 flex-1">
        <p className="m-0 font-semibold text-kt-base leading-snug">{titulo}</p>
        {detalle !== undefined && detalle !== null && (
          <div className="mt-0.5 text-kt-sm text-secundario leading-relaxed">
            {detalle}
          </div>
        )}
        {action && <div className="mt-2.5 flex items-center gap-2">{action}</div>}
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso"
          className={cn(
            "shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-kt-sm border-0 bg-transparent",
            "text-current opacity-75 hover:opacity-100 hover:bg-surface/40 transition-opacity",
          )}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      )}
    </div>
  );
}
