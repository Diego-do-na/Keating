import type { CSSProperties } from "react";
import { TONOS_FX, type FxTono } from "./tokens";
import "./fx.css";

export interface FxEscaneoProps {
  /** Muestra la línea de progreso sobria mientras algo carga. Por defecto `true`. */
  activo?: boolean;
  /** Tono semántico del sistema visual. Por defecto `"savings"`. */
  tono?: FxTono;
  /** Multiplicador de velocidad del trazo. Por defecto `1`. */
  velocidad?: number;
  /** Opacidad global (0 a 1). Por defecto `0.65`. */
  opacidad?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Filete animado ligero en CSS puro para estados de carga.
 * Nunca inicia WebGPU para no competir con el motor local mientras genera texto.
 */
export function FxEscaneo({
  activo = true,
  tono = "savings",
  velocidad = 1,
  opacidad = 0.65,
  className,
  style,
}: FxEscaneoProps) {
  if (!activo) return null;

  const velocidadSegura = Math.max(0.2, Math.min(4, velocidad));
  const duracionCss = `${(2.2 / velocidadSegura).toFixed(2)}s`;

  const estiloContenedor: CSSProperties = {
    ...style,
    ["--kt-fx-color" as string]: `var(${TONOS_FX[tono].cssVar})`,
    ["--kt-fx-opacidad" as string]: String(opacidad),
    ["--kt-fx-duracion" as string]: duracionCss,
  };

  return (
    <div
      className={className ? `kt-fx-escaneo ${className}` : "kt-fx-escaneo"}
      style={estiloContenedor}
      aria-hidden="true"
      data-fx-modo="css"
    >
      <div className="kt-fx-escaneo-respaldo">
        <div className="kt-fx-escaneo-haz" />
      </div>
    </div>
  );
}
