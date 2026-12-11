// Espejo de backend/app/schemas.py. Si cambias uno, cambia el otro.
export type Riesgo = "alto" | "medio" | "bajo";
export type Agente = "actor" | "demandado" | "juez";

export interface Clausula { n: number; titulo: string; texto: string }
export interface Contrato { id: string; titulo: string; preambulo: string; clausulas: Clausula[] }
export interface Fundamento {
  ley: string;
  articulo: string;
  extracto: string; // máx. 280 caracteres
  fuente_url: string;
  tipo: "ley" | "tesis";
}
export interface Ataque { n: number; ataque: string; riesgo: Riesgo; costo_posible: string; fundamentos?: Fundamento[] }
export interface DefensaOut { replica: string; puntaje: number; redaccion_sugerida: string; fundamentos?: Fundamento[] }
export interface TokenEvento { agente: Agente; token: string }
export interface Veredicto {
  tipo: "veredicto";
  prob_actor: number;
  prob_demandado: number;
  argumentos_debiles: string[];
  clausulas_decisivas: number[];
  resumen: string;
  fundamentos?: Fundamento[];
}
export interface Status { ollama: boolean; modelo: string; modelo_listo: boolean; modelos: string[] }
export interface TurnoValidado {
  tipo: "turno_validado";
  agente: Agente;
  n: number; // turno 1-5
  texto: string; // texto sin citas inválidas: reemplaza lo mostrado en streaming
  fundamentos: Fundamento[];
}
export type EventoJuicio = TokenEvento | TurnoValidado | Veredicto | { tipo: "fin" };
export interface DefensaInforme { n: number; defensa: string; resultado: DefensaOut }
export interface InformeIn {
  id: string;
  rol_usuario: string;
  ataques: Ataque[];
  defensas: DefensaInforme[];
  escenario?: string;
  veredicto?: Veredicto | null;
}
export interface InformeOut { html: string; resumen: string }
