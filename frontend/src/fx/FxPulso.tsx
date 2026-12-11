import { useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { obtenerShaderPulso } from "./shaders";
import { leerColorTono, TONOS_FX, useRevisionTema, type FxTono } from "./tokens";
import { useFxEstado } from "./useFxActivo";
import { useVgpuCanvas } from "./useVgpuCanvas";
import "./fx.css";

export interface FxPulsoProps {
  /** Activa el halo animado para el agente que está hablando. Por defecto `true`. */
  activo?: boolean;
  /** Tono semántico de los tokens `--kt-*`. Por defecto `"savings"`. */
  tono?: FxTono;
  /** Intensidad del halo (0 a 1). Por defecto `0.75`. */
  intensidad?: number;
  /** Opcional: envuelve la tarjeta o avatar del agente; si se omite, se superpone al contenedor padre (`position: relative`). */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Halo animado de presencia para el agente que está hablando.
 * Puede usarse como capa superpuesta (`<FxPulso activo={hablando} />` dentro de un bloque
 * `relative`) o envolviendo el bloque (`<FxPulso activo={hablando}>...</FxPulso>`).
 */
export function FxPulso({
  activo = true,
  tono = "savings",
  intensidad = 0.75,
  children,
  className,
  style,
}: FxPulsoProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const revisionTema = useRevisionTema();
  const colores = useMemo(() => leerColorTono(tono), [tono, revisionTema]);
  const estado = useFxEstado(activo);

  const intensidadSegura = Math.max(0, Math.min(1, intensidad));

  const { listo, fallo } = useVgpuCanvas({
    canvasRef,
    habilitado: activo && estado.puedeWebgpu,
    corriendo: activo && estado.activo,
    etiqueta: `keating-fx-pulso-${tono}`,
    obtenerShader: obtenerShaderPulso,
    uniformes: (tiempo, ancho, alto) => ({
      params: {
        meta: [tiempo, 1, ancho, alto],
        color: [
          colores.principal[0],
          colores.principal[1],
          colores.principal[2],
          intensidadSegura,
        ],
        accent: [
          colores.borde[0],
          colores.borde[1],
          colores.borde[2],
          colores.claro ? 1 : 0,
        ],
      },
    }),
  });

  const montarCanvas = activo && estado.puedeWebgpu && !fallo;
  const mostrarRespaldo = activo && (!montarCanvas || !listo);

  const estiloHalo: CSSProperties = {
    ["--kt-fx-color" as string]: `var(${TONOS_FX[tono].cssVar})`,
    ["--kt-fx-opacidad" as string]: String(intensidadSegura),
  };

  const capaHalo = activo ? (
    <div
      className={children ? "kt-fx-pulso" : className ? `kt-fx-pulso ${className}` : "kt-fx-pulso"}
      style={children ? estiloHalo : { ...style, ...estiloHalo }}
      aria-hidden="true"
      data-fx-modo={montarCanvas && listo ? "webgpu" : "css"}
    >
      {mostrarRespaldo && <div className="kt-fx-pulso-respaldo" />}
      {montarCanvas && (
        <canvas
          ref={canvasRef}
          className="kt-fx-canvas"
          style={{ opacity: listo ? 1 : 0 }}
        />
      )}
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
