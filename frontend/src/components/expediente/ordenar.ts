import type { Ataque } from "../../api/types";

const PESO = { alto: 3, medio: 2, bajo: 1 } as const;

/** Mayor riesgo primero; a igual riesgo, por número de cláusula. */
export function ordenarPorRiesgo(ataques: Ataque[]): Ataque[] {
  return [...ataques].sort((a, b) => PESO[b.riesgo] - PESO[a.riesgo] || a.n - b.n);
}
