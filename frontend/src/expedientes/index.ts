export type { Dictamen, Expediente } from "./tipos";
export { AVISO_ALMACEN } from "./tipos";
export { calcularIndice } from "./indice";
export {
  borrarTodo,
  crearExpediente,
  eliminarExpediente,
  exportarExpediente,
  guardarExpediente,
  importarExpediente,
  listarExpedientes,
  obtenerExpediente,
  registrarAtaques,
  registrarDefensa,
  registrarVeredicto,
  renombrarExpediente,
  subirVersion,
  suscribirExpedientes,
} from "./almacen";
export { useExpedientes } from "./useExpedientes";
