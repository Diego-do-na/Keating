import { init, type Gpu } from "vgpu";

export const FX_MAX_FPS = 30;
export const FX_MAX_DPR = 1.5;

let gpuPromesa: Promise<Gpu> | null = null;
let gpuFallido = false;
const escuchasFallo = new Set<() => void>();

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
 * Obtiene (o crea de forma perezosa) un único contexto `Gpu` compartido para toda
 * la capa de efectos. Si WebGPU falla al inicializar o el dispositivo se pierde,
 * marca el estado como fallido para caer al respaldo CSS sin romper la página.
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
