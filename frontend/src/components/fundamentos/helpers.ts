import type { Fundamento } from "../../api/types";

export const LEY_NOMBRES: Record<string, string> = {
  CCF: "Código Civil Federal",
  CCJ: "Código Civil del Estado de Jalisco",
  CCOM: "Código de Comercio",
  CNPCF: "Código Nacional de Procedimientos Civiles y Familiares",
  CPCJ: "Código de Procedimientos Civiles del Estado de Jalisco",
  LFPC: "Ley Federal de Protección al Consumidor",
  LFPDPPP:
    "Ley Federal de Protección de Datos Personales en Posesión de los Particulares",
  LFT: "Ley Federal del Trabajo",
  SCJN: "Suprema Corte de Justicia de la Nación",
};

type FundamentoConNombre = Fundamento & { ley_nombre?: string };

/** Devuelve el nombre oficial completo de la ley o tribunal. */
export function nombreLey(fundamento: Fundamento): string {
  const explicito = (fundamento as FundamentoConNombre).ley_nombre?.trim();
  if (explicito) return explicito;

  const clave = fundamento.ley.trim().toUpperCase();
  if (clave && LEY_NOMBRES[clave]) {
    return LEY_NOMBRES[clave];
  }
  if (fundamento.tipo === "tesis") {
    return clave ? fundamento.ley.trim() : LEY_NOMBRES.SCJN;
  }
  return fundamento.ley.trim() || "Fundamento legal";
}

/**
 * Formatea la etiqueta compacta de la píldora:
 * - Ley:  "CCJ art. 1987"
 * - Tesis: "SCJN 2012345"
 */
export function etiquetaFundamento(fundamento: Fundamento): string {
  const ley = fundamento.ley.trim();
  const art = fundamento.articulo.trim();

  if (fundamento.tipo === "tesis") {
    const origen = ley || "SCJN";
    return art ? `${origen} ${art}` : origen;
  }

  if (!art) return ley || "Ley";
  if (/^art(?:í|i)?\.?\s*/i.test(art)) {
    return ley ? `${ley} ${art}` : art;
  }
  return ley ? `${ley} art. ${art}` : `art. ${art}`;
}

/** Clave estable para deduplicar fundamentos repetidos. */
export function claveFundamento(fundamento: Fundamento): string {
  return [
    fundamento.tipo,
    fundamento.ley.trim().toUpperCase(),
    fundamento.articulo.trim().toLowerCase(),
  ].join("|");
}

/** Une varias listas de fundamentos sin duplicados, conservando el orden. */
export function unirFundamentos(
  ...listas: Array<readonly Fundamento[] | undefined | null>
): Fundamento[] {
  const vistos = new Set<string>();
  const salida: Fundamento[] = [];
  for (const lista of listas) {
    if (!lista) continue;
    for (const item of lista) {
      const clave = claveFundamento(item);
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      salida.push(item);
    }
  }
  return salida;
}

export interface ResumenConteoFundamentos {
  articulos: number;
  leyes: number;
  texto: string;
}

/** Calcula la línea resumen "Fundado en N artículos de M leyes". */
export function resumirFundamentos(
  fundamentos: readonly Fundamento[],
): ResumenConteoFundamentos | null {
  const unicos = unirFundamentos(fundamentos);
  if (unicos.length === 0) return null;

  const leyesSet = new Set(
    unicos
      .map((f) =>
        (f.ley.trim() || (f.tipo === "tesis" ? "SCJN" : "")).toUpperCase(),
      )
      .filter(Boolean),
  );
  const articulos = unicos.length;
  const leyes = Math.max(1, leyesSet.size);

  const parteArticulos =
    articulos === 1 ? "1 artículo" : `${articulos} artículos`;
  const parteLeyes = leyes === 1 ? "1 ley" : `${leyes} leyes`;

  return {
    articulos,
    leyes,
    texto: `Fundado en ${parteArticulos} de ${parteLeyes}`,
  };
}

/** Valida que fuente_url sea una URL http/https segura antes de enlazarla. */
export function esUrlExternaSegura(url: string | undefined): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}
