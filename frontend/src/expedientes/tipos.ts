import type { Ataque, Contrato, DefensaInforme, Veredicto } from "../api/types";

export type Dictamen = "firmar" | "negociar" | "no_firmar";

export interface Expediente {
  id: string;
  folio: string; // K-0001
  titulo: string;
  rol: string;
  creado: string; // ISO
  actualizado: string; // ISO
  contrato: Contrato;
  ataques: Ataque[];
  defensas: DefensaInforme[];
  escenario?: string;
  veredicto?: Veredicto | null;
  indice: number; // 0 a 100
  dictamen: Dictamen;
  version: number;
  anterior?: { indice: number; dictamen: Dictamen; fecha: string; ataques: Ataque[] };
  notas?: Record<number, string>;
  /** Extra opcional: cláusulas (n) cuya redacción sugerida el usuario aceptó. */
  aceptadas?: number[];
}

export const AVISO_ALMACEN =
  "Tus expedientes viven solo en esta computadora (almacenamiento local del navegador). Nada se sube a ningún servidor; si borras los datos del navegador, se pierden: exporta una copia cuando quieras respaldarlos.";
