// IndexedDB nativo, con respaldo en memoria si el navegador lo bloquea.
import type { Expediente } from "./tipos";

const NOMBRE = "keating-expedientes";
const TIENDA = "expedientes";
const META = "meta";

let conexion: Promise<IDBDatabase | null> | null = null;
const memoria = new Map<string, Expediente>();
let folioMemoria = 0;

function abrir(): Promise<IDBDatabase | null> {
  if (conexion) return conexion;
  conexion = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(NOMBRE, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(TIENDA)) db.createObjectStore(TIENDA, { keyPath: "id" });
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return conexion;
}

function promesa<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((ok, mal) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => mal(req.error);
  });
}

export async function dbTodos(): Promise<Expediente[]> {
  const db = await abrir();
  if (!db) return [...memoria.values()];
  return promesa<Expediente[]>(db.transaction(TIENDA).objectStore(TIENDA).getAll());
}

export async function dbObtener(id: string): Promise<Expediente | undefined> {
  const db = await abrir();
  if (!db) return memoria.get(id);
  return promesa<Expediente | undefined>(db.transaction(TIENDA).objectStore(TIENDA).get(id));
}

export async function dbGuardar(e: Expediente): Promise<void> {
  const db = await abrir();
  if (!db) {
    memoria.set(e.id, structuredClone(e));
    return;
  }
  await promesa(db.transaction(TIENDA, "readwrite").objectStore(TIENDA).put(e));
}

export async function dbEliminar(id: string): Promise<void> {
  const db = await abrir();
  if (!db) {
    memoria.delete(id);
    return;
  }
  await promesa(db.transaction(TIENDA, "readwrite").objectStore(TIENDA).delete(id));
}

export async function dbVaciar(): Promise<void> {
  const db = await abrir();
  if (!db) {
    memoria.clear();
    return;
  }
  await promesa(db.transaction(TIENDA, "readwrite").objectStore(TIENDA).clear());
}

/** Siguiente número de folio (correlativo, no se reutiliza al borrar). */
export async function dbSiguienteFolio(): Promise<number> {
  const db = await abrir();
  if (!db) return ++folioMemoria;
  return new Promise((ok, mal) => {
    const tx = db.transaction(META, "readwrite");
    const meta = tx.objectStore(META);
    const lectura = meta.get("folio");
    lectura.onsuccess = () => {
      const n = ((lectura.result as number | undefined) ?? 0) + 1;
      meta.put(n, "folio");
      tx.oncomplete = () => ok(n);
    };
    tx.onerror = () => mal(tx.error);
  });
}
