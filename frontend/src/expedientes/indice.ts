import type { Ataque } from "../api/types";
import type { Dictamen } from "./tipos";

const PUNTOS = { alto: 25, medio: 12, bajo: 4 } as const;

/** alto 25, medio 12, bajo 4 puntos, tope 100. 60+ no firmar, 30-59 negociar, <30 firmar. */
export function calcularIndice(ataques: Ataque[]): { indice: number; dictamen: Dictamen } {
  const suma = ataques.reduce((acc, a) => acc + (PUNTOS[a.riesgo] ?? 0), 0);
  const indice = Math.min(100, suma);
  const dictamen: Dictamen = indice >= 60 ? "no_firmar" : indice >= 30 ? "negociar" : "firmar";
  return { indice, dictamen };
}
