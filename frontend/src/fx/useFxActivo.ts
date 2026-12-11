import { useEffect, useState } from "react";
import { esWebGPUFallido, suscribirFalloWebGPU, tieneWebGPU } from "./runtime";

function leerMovimientoReducido(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function leerPestanaVisible(): boolean {
  if (typeof document === "undefined") return true;
  return document.visibilityState === "visible";
}

export interface FxEstadoInterno {
  readonly activo: boolean;
  readonly puedeWebgpu: boolean;
  readonly reducido: boolean;
  readonly visible: boolean;
}

export function useFxEstado(habilitado = true): FxEstadoInterno {
  const [webgpu] = useState<boolean>(tieneWebGPU);
  const [fallido, setFallido] = useState<boolean>(esWebGPUFallido);
  const [reducido, setReducido] = useState<boolean>(leerMovimientoReducido);
  const [visible, setVisible] = useState<boolean>(leerPestanaVisible);

  useEffect(() => {
    setFallido(esWebGPUFallido());
    return suscribirFalloWebGPU(() => setFallido(true));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    let mq: MediaQueryList;
    try {
      mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    } catch {
      return;
    }
    const alCambiar = () => setReducido(mq.matches);
    alCambiar();
    mq.addEventListener("change", alCambiar);
    return () => mq.removeEventListener("change", alCambiar);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const alCambiarVisibilidad = () => setVisible(document.visibilityState === "visible");
    alCambiarVisibilidad();
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => document.removeEventListener("visibilitychange", alCambiarVisibilidad);
  }, []);

  const puedeWebgpu = habilitado && webgpu && !fallido && !reducido;
  const activo = puedeWebgpu && visible;

  return { activo, puedeWebgpu, reducido, visible };
}

/**
 * Devuelve `true` solo si hay WebGPU utilizable, `prefers-reduced-motion` no está activo
 * y la pestaña está visible.
 */
export function useFxActivo(): boolean {
  return useFxEstado(true).activo;
}
