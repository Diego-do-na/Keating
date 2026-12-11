import { useEffect, useRef, useState } from "react";
import {
  estaModeloTrabajando,
  esWebGPUFallido,
  registrarTrabajoModelo,
  suscribirFalloWebGPU,
  suscribirTrabajoModelo,
  tieneWebGPU,
} from "./runtime";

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
  readonly modeloTrabajando: boolean;
}

export function useFxEstado(habilitado = true): FxEstadoInterno {
  const [webgpu] = useState<boolean>(tieneWebGPU);
  const [fallido, setFallido] = useState<boolean>(esWebGPUFallido);
  const [reducido, setReducido] = useState<boolean>(leerMovimientoReducido);
  const [visible, setVisible] = useState<boolean>(leerPestanaVisible);
  const [modeloTrabajando, setModeloTrabajando] = useState<boolean>(estaModeloTrabajando);

  useEffect(() => {
    setFallido(esWebGPUFallido());
    return suscribirFalloWebGPU(() => setFallido(true));
  }, []);

  useEffect(() => {
    setModeloTrabajando(estaModeloTrabajando());
    return suscribirTrabajoModelo(() => setModeloTrabajando(estaModeloTrabajando()));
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

  // WebGPU corre exclusivamente en reposo: nunca mientras el motor local trabaja.
  const puedeWebgpu = habilitado && webgpu && !fallido && !reducido && !modeloTrabajando;
  const activo = puedeWebgpu && visible;

  return { activo, puedeWebgpu, reducido, visible, modeloTrabajando };
}

/**
 * Avisa a la capa `fx/` que el motor local está generando texto para pausar
 * de inmediato cualquier efecto WebGPU y reservar la GPU al modelo.
 */
export function usePausarWebgpu(ocupado: boolean): void {
  const claveRef = useRef<symbol | null>(null);
  if (claveRef.current === null) {
    claveRef.current = Symbol("keating-modelo");
  }

  useEffect(() => {
    const clave = claveRef.current!;
    registrarTrabajoModelo(clave, ocupado);
    return () => {
      registrarTrabajoModelo(clave, false);
    };
  }, [ocupado]);
}

/**
 * Devuelve `true` solo si hay WebGPU utilizable, `prefers-reduced-motion` no está activo,
 * la pestaña está visible y el motor local está en reposo.
 */
export function useFxActivo(): boolean {
  return useFxEstado(true).activo;
}
