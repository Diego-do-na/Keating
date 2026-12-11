export {
  BotonExportarInforme,
  EstadoExportarInforme,
} from "./BotonExportarInforme";
export type {
  BotonExportarInformeProps,
  EstadoExportarInformeProps,
} from "./BotonExportarInforme";

export { useExportarInforme } from "./useExportarInforme";
export type {
  EstadoExportacionInforme,
  FaseExportacionInforme,
} from "./useExportarInforme";

export {
  abrirInformeEnPestana,
  formatearErrorInforme,
  inyectarBarraImpresion,
} from "./htmlInforme";
export type { ResultadoAperturaInforme } from "./htmlInforme";

export {
  construirDefensasInforme,
  guardarDefensasContrato,
  guardarJuicioContrato,
  limpiarSesionInforme,
  obtenerDefensasContrato,
  obtenerJuicioContrato,
} from "./sesionInforme";
export type { EstadoJuicioInforme } from "./sesionInforme";
