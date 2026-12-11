import { useMemo, useRef, type CSSProperties } from "react";
import { obtenerShaderEscaneo } from "./shaders";
import { leerColorTono, TONOS_FX, useRevisionTema, type FxTono } from "./tokens";
import { useFxEstado } from "./useFxActivo";
import { useVgpuCanvas } from "./useVgpuCanvas";
import "./fx.css";

export interface FxEscaneoProps {
  /** Muestra el barrido luminoso mientras algo carga. Por defecto `true`. */
  activo?: boolean;
  /** Tono semántico de los tokens `--kt-*`. Por defecto `"savings"`. */
  tono?: FxTono;
  /** Multiplicador de velocidad del barrido. Por defecto `1`. */
  velocidad?: number;
  /** Opacidad global del barrido (0 a 1). Por defecto `0.65`. */
  opacidad?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Barrido luminoso superpuesto a un contenedor (`position: relative`) mientras un proceso
 * está en curso (analizando contrato, contraparte atacando, juez deliberando).
 * Incluye respaldo CSS automático si WebGPU no está disponible o falla.
 */
export function FxEscaneo({
  activo = true,
  tono = "savings",
  velocidad = 1,
  opacidad = 0.65,
  className,
  style,
}: FxEscaneoProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const revisionTema = useRevisionTema();
  const colores = useMemo(() => leerColorTono(tono), [tono, revisionTema]);
  const estado = useFxEstado(activo);

  const velocidadSegura = Math.max(0.2, Math.min(4, velocidad));

  const { listo, fallo } = useVgpuCanvas({
    canvasRef,
    habilitado: activo && estado.puedeWebgpu,
    corriendo: activo && estado.activo,
    etiqueta: `keating-fx-escaneo-${tono}`,
    obtenerShader: obtenerShaderEscaneo,
    uniformes: (tiempo, ancho, alto) => ({
      params: {
        meta: [tiempo, opacidad, ancho, alto],
        color: [
          colores.principal[0],
          colores.principal[1],
          colores.principal[2],
          velocidadSegura,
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

  if (!activo) return null;

  const montarCanvas = estado.puedeWebgpu && !fallo;
  const mostrarRespaldo = !montarCanvas || !listo;
  const duracionCss = `${(2.4 / velocidadSegura).toFixed(2)}s`;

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
      data-fx-modo={montarCanvas && listo ? "webgpu" : "css"}
    >
      {mostrarRespaldo && (
        <div className="kt-fx-escaneo-respaldo">
          <div className="kt-fx-escaneo-haz" />
        </div>
      )}
      {montarCanvas && (
        <canvas
          ref={canvasRef}
          className="kt-fx-canvas"
          style={{ opacity: listo ? 1 : 0 }}
        />
      )}
    </div>
  );
}
