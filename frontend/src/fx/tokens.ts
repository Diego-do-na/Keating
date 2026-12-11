import { useEffect, useState } from "react";

export type FxTono = "savings" | "attention" | "danger" | "info";
export type RgbNormalizado = readonly [number, number, number];

interface DefinicionTono {
  readonly cssVar: string;
  readonly bordeVar: string;
  readonly claro: RgbNormalizado;
  readonly noche: RgbNormalizado;
}

export const TONOS_FX: Record<FxTono, DefinicionTono> = {
  savings: {
    cssVar: "--color-riesgo-bajo",
    bordeVar: "--color-oro",
    claro: [0x5e / 255, 0x7a / 255, 0x62 / 255],
    noche: [0x88 / 255, 0xae / 255, 0x8e / 255],
  },
  attention: {
    cssVar: "--color-oro",
    bordeVar: "--color-riesgo-medio",
    claro: [0xa8 / 255, 0x87 / 255, 0x4a / 255],
    noche: [0xc8 / 255, 0xa6 / 255, 0x66 / 255],
  },
  danger: {
    cssVar: "--color-riesgo-alto",
    bordeVar: "--color-riesgo-alto",
    claro: [0x7a / 255, 0x2e / 255, 0x2e / 255],
    noche: [0xd6 / 255, 0x7f / 255, 0x7f / 255],
  },
  info: {
    cssVar: "--color-azul-tinta",
    bordeVar: "--color-azul-tinta",
    claro: [0x2f / 255, 0x3e / 255, 0x55 / 255],
    noche: [0x93 / 255, 0xac / 255, 0xc9 / 255],
  },
};

export function esTemaClaro(): boolean {
  if (typeof document === "undefined") return true;
  return document.documentElement.getAttribute("data-theme") !== "noche";
}

function parsearColorCss(valor: string): RgbNormalizado | null {
  const limpio = valor.trim();
  if (!limpio) return null;

  if (limpio.startsWith("#")) {
    const hex = limpio.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r / 255, g / 255, b / 255];
      }
    } else if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r / 255, g / 255, b / 255];
      }
    }
    return null;
  }

  const coincidencia = limpio.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (coincidencia) {
    const r = Number(coincidencia[1]);
    const g = Number(coincidencia[2]);
    const b = Number(coincidencia[3]);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [
        Math.min(1, Math.max(0, r / 255)),
        Math.min(1, Math.max(0, g / 255)),
        Math.min(1, Math.max(0, b / 255)),
      ];
    }
  }

  return null;
}

export function leerTokenRgb(cssVar: string, respaldo: RgbNormalizado): RgbNormalizado {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return respaldo;
  }
  try {
    const bruto = window.getComputedStyle(document.documentElement).getPropertyValue(cssVar);
    return parsearColorCss(bruto) ?? respaldo;
  } catch {
    return respaldo;
  }
}

export function leerColorTono(tono: FxTono): {
  principal: RgbNormalizado;
  borde: RgbNormalizado;
  claro: boolean;
} {
  const claro = esTemaClaro();
  const def = TONOS_FX[tono];
  const respaldo = claro ? def.claro : def.noche;
  return {
    principal: leerTokenRgb(def.cssVar, respaldo),
    borde: leerTokenRgb(def.bordeVar, respaldo),
    claro,
  };
}

export function leerPaletaFondo(): {
  principal: RgbNormalizado;
  secundario: RgbNormalizado;
  reticula: RgbNormalizado;
  claro: boolean;
} {
  const claro = esTemaClaro();
  return {
    principal: leerTokenRgb(
      "--color-oro",
      claro ? [0xa8 / 255, 0x87 / 255, 0x4a / 255] : [0xc8 / 255, 0xa6 / 255, 0x66 / 255],
    ),
    secundario: leerTokenRgb(
      "--color-linea",
      claro ? [0xe2 / 255, 0xd9 / 255, 0xc8 / 255] : [0x31 / 255, 0x2b / 255, 0x23 / 255],
    ),
    reticula: leerTokenRgb(
      "--color-linea",
      claro ? [0xe2 / 255, 0xd9 / 255, 0xc8 / 255] : [0x31 / 255, 0x2b / 255, 0x23 / 255],
    ),
    claro,
  };
}

/**
 * Observa cambios de `data-theme` en `<html>` para actualizar colores
 * al instante cuando el usuario alterna entre tema claro (marfil) y noche.
 */
export function useRevisionTema(): number {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
      return;
    }
    const observer = new MutationObserver(() => {
      setRevision((r) => r + 1);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return revision;
}
