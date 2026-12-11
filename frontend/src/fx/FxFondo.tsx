import { useMemo, useRef, type CSSProperties } from "react";
import { obtenerShaderFondo } from "./shaders";
import { leerPaletaFondo, useRevisionTema } from "./tokens";
import { useFxEstado } from "./useFxActivo";
import { useVgpuCanvas } from "./useVgpuCanvas";
import "./fx.css";

export interface FxFondoProps {
  /** Opacidad global del efecto (0 a 1). Si se omite, se calibra al tema actual para no estorbar la lectura. */
  opacidad?: number;
  /** Permite desactivar WebGPU y dejar solo el respaldo CSS. Por defecto `true`. */
  habilitado?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Fondo técnico detrás de toda la aplicación: retícula arquitectónica y curvas de nivel
 * suaves usando los tokens `--kt-*`. Corre en WebGPU vía `vgpu` (máximo 30 fps, DPR <= 1.5,
 * pausado al ocultar la pestaña) con respaldo CSS limpio sin WebGPU.
 */
export function FxFondo({ opacidad, habilitado = true, className, style }: FxFondoProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const revisionTema = useRevisionTema();
  const paleta = useMemo(() => leerPaletaFondo(), [revisionTema]);
  const estado = useFxEstado(habilitado);

  const opacidadEfectiva = opacidad ?? (paleta.claro ? 0.16 : 0.24);

  const { listo, fallo } = useVgpuCanvas({
    canvasRef,
    habilitado: estado.puedeWebgpu,
    corriendo: estado.activo,
    etiqueta: "keating-fx-fondo",
    obtenerShader: obtenerShaderFondo,
    uniformes: (tiempo, ancho, alto) => ({
      params: {
        meta: [tiempo, opacidadEfectiva, ancho, alto],
        primary: [
          paleta.principal[0],
          paleta.principal[1],
          paleta.principal[2],
          paleta.claro ? 1 : 0,
        ],
        secondary: [paleta.secundario[0], paleta.secundario[1], paleta.secundario[2], 0],
        grid: [paleta.reticula[0], paleta.reticula[1], paleta.reticula[2], 0],
      },
    }),
  });

  const montarCanvas = estado.puedeWebgpu && !fallo;
  const mostrarRespaldo = !montarCanvas || !listo;

  const estiloContenedor: CSSProperties = {
    ...style,
    ["--kt-fx-opacidad" as string]: String(opacidadEfectiva),
  };

  return (
    <div
      className={className ? `kt-fx-fondo ${className}` : "kt-fx-fondo"}
      style={estiloContenedor}
      aria-hidden="true"
      data-fx-modo={montarCanvas && listo ? "webgpu" : "css"}
    >
      {mostrarRespaldo && (
        <div className="kt-fx-fondo-respaldo">
          <div className="kt-fx-fondo-onda" />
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
