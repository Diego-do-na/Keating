export { TarjetaEscenario } from "./TarjetaEscenario";
export type { TarjetaEscenarioProps } from "./TarjetaEscenario";

export { SalaJuicio } from "./SalaJuicio";
export type { SalaJuicioProps } from "./SalaJuicio";

export { PanelVeredicto } from "./PanelVeredicto";
export type { PanelVeredictoProps } from "./PanelVeredicto";

export { ProgresoJuicio } from "./ProgresoJuicio";
export type { ProgresoJuicioProps } from "./ProgresoJuicio";

export { EstadoVacioJuicio } from "./EstadoVacioJuicio";
export type { EstadoVacioJuicioProps } from "./EstadoVacioJuicio";

export { EstadoErrorJuicio } from "./EstadoErrorJuicio";
export type { EstadoErrorJuicioProps } from "./EstadoErrorJuicio";

export {
  buscarClausula,
  crearTranscripcionVacia,
  formatearErrorJuicio,
  formatoClausulaId,
  horaActual,
  inferirLadoUsuario,
  nombreAgente,
  obtenerEjemplosEscenario,
} from "./helpers";
export type {
  EjemploEscenario,
  LadoProcesal,
  TranscripcionSala,
} from "./helpers";
