// Espejo de backend/app/schemas.py. Si cambias uno, cambia el otro.
export type Riesgo = "alto" | "medio" | "bajo";
export type Agente = "actor" | "demandado" | "juez";

export interface Clausula { n: number; titulo: string; texto: string }
export interface Contrato { id: string; titulo: string; preambulo: string; clausulas: Clausula[] }
export interface Ataque { n: number; ataque: string; riesgo: Riesgo; costo_posible: string }
export interface DefensaOut { replica: string; puntaje: number; redaccion_sugerida: string }
export interface TokenEvento { agente: Agente; token: string }
export interface Veredicto {
  tipo: "veredicto";
  prob_actor: number;
  prob_demandado: number;
  argumentos_debiles: string[];
  clausulas_decisivas: number[];
  resumen: string;
}
export interface Status { ollama: boolean; modelo: string; modelo_listo: boolean; modelos: string[] }
export type EventoJuicio = TokenEvento | Veredicto | { tipo: "fin" };
