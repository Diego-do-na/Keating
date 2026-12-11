import { useEffect, useState } from "react";

export type FxTono = "savings" | "attention" | "danger" | "info";
export type RgbNormalizado = readonly [number, number, number];

interface DefinicionTono {
  readonly cssVar: string;
  readonly bordeVar: string;
  readonly noche: RgbNormalizado;
  readonly claro: RgbNormalizado;
}

export const TONOS_FX: Record<FxTono, DefinicionTono> = {
  savings: {
    cssVar: "--kt-savings",
    bordeVar: "--kt-savings-border",
    noche: [0x8f / 255, 0xb5 / 255, 0xa0 / 255],
    claro: [0x23 / 255, 0x4a / 255, 0x39 / 255],
  },
  attention: {
    cssVar: "--kt-attention",
    bordeVar: "--kt-attention-border",
    noche: [0xd9 / 255, 0xb2 / 255, 0x6a / 255],
    claro: [0x7a / 255, 0x54 / 255, 0x10 / 255],
  },
  danger: {
    cssVar: "--kt-danger",
    bordeVar: "--kt-danger-border",
    noche: [0xe5 / 255, 0x92 / 255, 0x8a / 255],
    claro: [0x8f / 255, 0x2f / 255, 0x27 / 255],
  },
  info: {
    cssVar: "--kt-info",
    bordeVar: "--kt-info-border",
    noche: [0x93 / 255, 0xb9 / 255, 0xd2 / 255],
    claro: [0x2d / 255, 0x56 / 255, 0x70 / 255],
  },
};

export function esTemaClaro(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.getAttribute("data-theme") === "claro";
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
      "--kt-savings",
      claro ? TONOS_FX.savings.claro : TONOS_FX.savings.noche,
    ),
    secundario: leerTokenRgb(
      "--kt-blob-1",
      claro ? [0x2b / 255, 0x4a / 255, 0x3c / 255] : [0x1d / 255, 0x3a / 255, 0x2e / 255],
    ),
    reticula: leerTokenRgb(
      "--kt-border-strong",
      claro ? [0xc9 / 255, 0xcf / 255, 0xcc / 255] : [0x3a / 255, 0x42 / 255, 0x3e / 255],
    ),
    claro,
  };
}

/**
 * Observa cambios de `data-theme` en `<html>` para actualizar colores de shaders
 * al instante cuando el usuario alterna entre modo noche y modo claro.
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
