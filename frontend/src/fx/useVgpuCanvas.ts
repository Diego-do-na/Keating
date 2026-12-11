import { useEffect, useRef, useState, type RefObject } from "react";
import {
  clock,
  effect,
  frameLoop,
  surface,
  type Clock,
  type Effect,
  type FrameLoopHandle,
  type Gpu,
  type ShaderSource,
  type Surface,
} from "vgpu";
import { FX_MAX_DPR, FX_MAX_FPS, obtenerGpu } from "./runtime";

export type UniformesFrameFn = (
  tiempoSeg: number,
  ancho: number,
  alto: number,
) => Record<string, Record<string, readonly number[]>>;

interface OpcionesVgpuCanvas {
  readonly canvasRef: RefObject<HTMLCanvasElement | null>;
  readonly habilitado: boolean;
  readonly corriendo: boolean;
  readonly etiqueta: string;
  readonly obtenerShader: () => ShaderSource;
  readonly uniformes: UniformesFrameFn;
}

interface InstanciaVgpu {
  readonly gpu: Gpu;
  readonly surf: Surface;
  readonly fx: Effect;
  readonly reloj: Clock;
  readonly inicioTiempo: number;
}

export interface ResultadoVgpuCanvas {
  /** `true` una vez que WebGPU + shader inicializaron sin errores. */
  readonly listo: boolean;
  /** `true` si vgpu falló al inicializar o en ejecución y debe usarse el respaldo CSS. */
  readonly fallo: boolean;
}

export function useVgpuCanvas({
  canvasRef,
  habilitado,
  corriendo,
  etiqueta,
  obtenerShader,
  uniformes,
}: OpcionesVgpuCanvas): ResultadoVgpuCanvas {
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(false);

  const uniformesRef = useRef<UniformesFrameFn>(uniformes);
  uniformesRef.current = uniformes;

  const instanciaRef = useRef<InstanciaVgpu | null>(null);
  const loopRef = useRef<FrameLoopHandle | null>(null);

  useEffect(() => {
    if (!habilitado || fallo) {
      setListo(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelado = false;
    let surf: Surface | null = null;
    let fx: Effect | null = null;
    let quitarError: (() => void) | null = null;

    const limpiar = () => {
      try {
        loopRef.current?.stop();
      } catch {
        /* ignorar al desmontar */
      }
      loopRef.current = null;
      instanciaRef.current = null;
      try {
        quitarError?.();
      } catch {
        /* ignorar */
      }
      quitarError = null;
      try {
        fx?.dispose();
      } catch {
        /* ignorar */
      }
      fx = null;
      try {
        surf?.dispose();
      } catch {
        /* ignorar */
      }
      surf = null;
    };

    (async () => {
      try {
        const gpu = await obtenerGpu();
        if (cancelado || gpu.disposed || canvasRef.current !== canvas) return;

        const shader = obtenerShader();
        surf = surface(gpu, canvas, {
          dpr: [1, FX_MAX_DPR],
          alphaMode: "premultiplied",
          clearColor: [0, 0, 0, 0],
          autoResize: true,
          label: etiqueta,
        });

        const [w0, h0] = surf.size;
        fx = effect(gpu, shader, {
          label: etiqueta,
          set: uniformesRef.current(0, w0, h0),
        });

        quitarError = gpu.onError(() => {
          if (!cancelado) {
            setFallo(true);
            setListo(false);
          }
        });

        const reloj = clock(gpu);
        instanciaRef.current = {
          gpu,
          surf,
          fx,
          reloj,
          inicioTiempo: reloj.time,
        };
        setListo(true);
      } catch {
        limpiar();
        if (!cancelado) {
          setFallo(true);
          setListo(false);
        }
      }
    })();

    return () => {
      cancelado = true;
      setListo(false);
      limpiar();
    };
  }, [habilitado, fallo, etiqueta, obtenerShader, canvasRef]);

  useEffect(() => {
    const inst = instanciaRef.current;
    if (!listo || !corriendo || fallo || !inst) {
      try {
        loopRef.current?.stop();
      } catch {
        /* ignorar */
      }
      loopRef.current = null;
      return;
    }

    let activo = true;
    let handle: FrameLoopHandle | null = null;

    try {
      handle = frameLoop(
        inst.gpu,
        (f) => {
          if (!activo || inst.surf.disposed || inst.gpu.disposed) return;
          const el = inst.surf.canvas;
          if ("clientWidth" in el && (el.clientWidth <= 0 || el.clientHeight <= 0)) {
            return;
          }
          try {
            const [w, h] = inst.surf.size;
            if (w <= 0 || h <= 0) return;
            const tiempo = Math.max(0, inst.reloj.time - inst.inicioTiempo);
            inst.fx.set(uniformesRef.current(tiempo, w, h));
            f.pass(inst.surf, inst.fx);
          } catch {
            activo = false;
            try {
              handle?.stop();
            } catch {
              /* ignorar */
            }
            setFallo(true);
            setListo(false);
          }
        },
        { fps: FX_MAX_FPS },
      );
      loopRef.current = handle;
    } catch {
      setFallo(true);
      setListo(false);
    }

    return () => {
      activo = false;
      try {
        handle?.stop();
      } catch {
        /* ignorar */
      }
      if (loopRef.current === handle) {
        loopRef.current = null;
      }
    };
  }, [listo, corriendo, fallo]);

  return { listo, fallo };
}
