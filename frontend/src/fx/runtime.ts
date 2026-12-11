import { init, type Gpu } from "vgpu";

export const FX_MAX_FPS = 24;
export const FX_MAX_DPR = 1.5;

let gpuPromesa: Promise<Gpu> | null = null;
let gpuFallido = false;
const escuchasFallo = new Set<() => void>();

// Control global para pausar WebGPU en cuanto el motor local (Qwen) trabaja.
const tareasModeloActivas = new Set<symbol>();
const escuchasTrabajo = new Set<() => void>();

export function estaModeloTrabajando(): boolean {
  return tareasModeloActivas.size > 0;
}

export function registrarTrabajoModelo(clave: symbol, ocupado: boolean): void {
  const antes = tareasModeloActivas.size > 0;
  if (ocupado) {
    tareasModeloActivas.add(clave);
  } else {
    tareasModeloActivas.delete(clave);
  }
  const despues = tareasModeloActivas.size > 0;
  if (antes !== despues) {
    for (const cb of escuchasTrabajo) {
      try {
        cb();
      } catch {
        /* nunca propagar desde listeners */
      }
    }
  }
}

export function suscribirTrabajoModelo(cb: () => void): () => void {
  escuchasTrabajo.add(cb);
  return () => {
    escuchasTrabajo.delete(cb);
  };
}

export function tieneWebGPU(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator && Boolean(navigator.gpu);
}

export function esWebGPUFallido(): boolean {
  return gpuFallido;
}

export function suscribirFalloWebGPU(cb: () => void): () => void {
  escuchasFallo.add(cb);
  return () => {
    escuchasFallo.delete(cb);
  };
}

export function marcarWebGPUFallido(): void {
  if (gpuFallido) return;
  gpuFallido = true;
  gpuPromesa = null;
  for (const cb of escuchasFallo) {
    try {
      cb();
    } catch {
      /* nunca propagar desde listeners de respaldo */
    }
  }
}

/**
 * Obtiene (o crea de forma perezosa) un único contexto `Gpu` compartido para
 * efectos de fondo en reposo. Si WebGPU falla o el dispositivo se pierde,
 * cae al respaldo CSS sin afectar la interfaz.
 */
export async function obtenerGpu(): Promise<Gpu> {
  if (gpuFallido || !tieneWebGPU()) {
    throw new Error("WebGPU no disponible");
  }
  if (!gpuPromesa) {
    gpuPromesa = init({
      powerPreference: "low-power",
      label: "keating-fx",
    })
      .then((gpu) => {
        gpu.lost
          .then(() => {
            marcarWebGPUFallido();
          })
          .catch(() => {
            marcarWebGPUFallido();
          });
        return gpu;
      })
      .catch((error) => {
        marcarWebGPUFallido();
        throw error;
      });
  }
  return gpuPromesa;
}
