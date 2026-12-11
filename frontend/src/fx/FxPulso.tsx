import type { CSSProperties, ReactNode } from "react";
import { TONOS_FX, type FxTono } from "./tokens";
import "./fx.css";

export interface FxPulsoProps {
  /** Activa el halo suave para el agente que está hablando. Por defecto `true`. */
  activo?: boolean;
  /** Tono semántico del sistema visual. Por defecto `"attention"` (oro). */
  tono?: FxTono;
  /** Intensidad del halo (0 a 1). Por defecto `0.75`. */
  intensidad?: number;
  /** Opcional: envuelve la tarjeta del agente; si se omite, se superpone al contenedor padre. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Halo suave en CSS puro para iluminar el turno activo en la sala.
 * Nunca inicia WebGPU mientras el motor local está generando texto.
 */
export function FxPulso({
  activo = true,
  tono = "attention",
  intensidad = 0.75,
  children,
  className,
  style,
}: FxPulsoProps) {
  const intensidadSegura = Math.max(0, Math.min(1, intensidad));

  const estiloHalo: CSSProperties = {
    ["--kt-fx-color" as string]: `var(${TONOS_FX[tono].cssVar})`,
    ["--kt-fx-opacidad" as string]: String(intensidadSegura),
  };

  const capaHalo = activo ? (
    <div
      className={children ? "kt-fx-pulso" : className ? `kt-fx-pulso ${className}` : "kt-fx-pulso"}
      style={children ? estiloHalo : { ...style, ...estiloHalo }}
      aria-hidden="true"
      data-fx-modo="css"
    >
      <div className="kt-fx-pulso-respaldo" />
    </div>
  ) : null;

  if (children !== undefined) {
    return (
      <div
        className={className ? `kt-fx-pulso-envoltorio ${className}` : "kt-fx-pulso-envoltorio"}
        style={style}
      >
        {capaHalo}
        <div className="kt-fx-pulso-contenido">{children}</div>
      </div>
    );
  }

  return capaHalo;
}
