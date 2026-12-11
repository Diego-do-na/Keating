import type { Ataque, Contrato, DefensaInforme, Veredicto } from "../api/types";
import { calcularIndice } from "./indice";
import { dbEliminar, dbGuardar, dbObtener, dbSiguienteFolio, dbTodos, dbVaciar } from "./db";
import type { Expediente } from "./tipos";

/* ---- avisos de cambio (misma pestaña + otras pestañas) ---- */
const EVENTO = "keating:expedientes";
const canal: BroadcastChannel | null = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(EVENTO) : null;
const oyentes = new Set<() => void>();

export function suscribirExpedientes(fn: () => void): () => void {
  oyentes.add(fn);
  const externo = () => fn();
  canal?.addEventListener("message", externo);
  return () => {
    oyentes.delete(fn);
    canal?.removeEventListener("message", externo);
  };
}

function avisar() {
  oyentes.forEach((fn) => fn());
  try {
    canal?.postMessage("cambio");
  } catch {
    /* canal cerrado: ignorar */
  }
}

const ahora = () => new Date().toISOString();
const nuevoId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const folioDe = (n: number) => `K-${String(n).padStart(4, "0")}`;

async function persistir(e: Expediente): Promise<Expediente> {
  const listo = { ...e, actualizado: ahora() };
  await dbGuardar(listo);
  avisar();
  return listo;
}

async function requerir(id: string): Promise<Expediente> {
  const e = await dbObtener(id);
  if (!e) throw new Error(`No existe el expediente ${id}`);
  return e;
}

/* ---- API pública del almacén ---- */
export async function crearExpediente(contrato: Contrato, rol: string): Promise<Expediente> {
  const t = ahora();
  const e: Expediente = {
    id: nuevoId(),
    folio: folioDe(await dbSiguienteFolio()),
    titulo: contrato.titulo,
    rol,
    creado: t,
    actualizado: t,
    contrato,
    ataques: [],
    defensas: [],
    indice: 0,
    dictamen: "firmar",
    version: 1,
  };
  await dbGuardar(e);
  avisar();
  return e;
}

export async function listarExpedientes(): Promise<Expediente[]> {
  const todos = await dbTodos();
  return todos.sort((a, b) => b.actualizado.localeCompare(a.actualizado));
}

export const obtenerExpediente = (id: string) => dbObtener(id);

export async function guardarExpediente(e: Expediente): Promise<void> {
  await persistir(e);
}

export async function registrarAtaques(id: string, ataques: Ataque[]): Promise<Expediente> {
  const e = await requerir(id);
  return persistir({ ...e, ataques, ...calcularIndice(ataques) });
}

export async function registrarDefensa(id: string, d: DefensaInforme): Promise<Expediente> {
  const e = await requerir(id);
  const otras = e.defensas.filter((x) => x.n !== d.n);
  return persistir({ ...e, defensas: [...otras, d].sort((a, b) => a.n - b.n) });
}

export async function registrarVeredicto(id: string, escenario: string, v: Veredicto): Promise<Expediente> {
  const e = await requerir(id);
  return persistir({ ...e, escenario, veredicto: v });
}

export async function renombrarExpediente(id: string, titulo: string): Promise<void> {
  const e = await requerir(id);
  const limpio = titulo.trim();
  if (limpio) await persistir({ ...e, titulo: limpio });
}

export async function eliminarExpediente(id: string): Promise<void> {
  await dbEliminar(id);
  avisar();
}

export async function borrarTodo(): Promise<void> {
  await dbVaciar();
  avisar();
}

/** Versión 2: el estado actual pasa a `anterior` y el expediente queda listo para re-analizar. */
export async function subirVersion(id: string, contrato: Contrato): Promise<Expediente> {
  const e = await requerir(id);
  return persistir({
    ...e,
    contrato,
    version: e.version + 1,
    anterior: { indice: e.indice, dictamen: e.dictamen, fecha: e.actualizado, ataques: e.ataques },
    ataques: [],
    defensas: [],
    aceptadas: [],
    notas: undefined,
    escenario: undefined,
    veredicto: null,
    indice: 0,
    dictamen: "firmar",
  });
}

export async function exportarExpediente(id: string): Promise<Blob> {
  const e = await requerir(id);
  return new Blob([JSON.stringify({ formato: "keating-expediente", version: 1, expediente: e }, null, 2)], {
    type: "application/json",
  });
}

export async function importarExpediente(f: File): Promise<Expediente> {
  let datos: unknown;
  try {
    datos = JSON.parse(await f.text());
  } catch {
    throw new Error("El archivo no es un expediente de Keating válido.");
  }
  const crudo = (datos as { expediente?: Partial<Expediente> })?.expediente;
  if (!crudo || !crudo.contrato || !Array.isArray(crudo.contrato.clausulas) || !Array.isArray(crudo.ataques)) {
    throw new Error("El archivo no es un expediente de Keating válido.");
  }
  const existe = crudo.id ? await dbObtener(crudo.id) : undefined;
  const t = ahora();
  const e: Expediente = {
    ...(crudo as Expediente),
    id: !crudo.id || existe ? nuevoId() : crudo.id,
    folio: folioDe(await dbSiguienteFolio()), // el folio es de este almacén
    titulo: crudo.titulo || crudo.contrato.titulo,
    rol: crudo.rol ?? "",
    creado: crudo.creado ?? t,
    actualizado: t,
    defensas: crudo.defensas ?? [],
    version: crudo.version ?? 1,
    ...calcularIndice(crudo.ataques),
  };
  await dbGuardar(e);
  avisar();
  return e;
}
