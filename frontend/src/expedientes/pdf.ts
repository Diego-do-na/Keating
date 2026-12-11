/** PDF original de cada expediente, guardado solo en este navegador (IndexedDB) con copia en memoria. */
const memoria = new Map<string, Blob>();
const BD = "keating-pdf";
const ALMACEN = "pdf";

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BD, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(ALMACEN);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function guardarPdf(id: string, archivo: Blob): Promise<void> {
  memoria.set(id, archivo);
  try {
    const db = await abrir();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ALMACEN, "readwrite");
      tx.objectStore(ALMACEN).put(archivo, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* sin IndexedDB: queda en memoria durante la sesión */
  }
}

export async function obtenerPdf(id: string): Promise<Blob | null> {
  const enMemoria = memoria.get(id);
  if (enMemoria) return enMemoria;
  try {
    const db = await abrir();
    return await new Promise<Blob | null>((resolve, reject) => {
      const req = db.transaction(ALMACEN).objectStore(ALMACEN).get(id);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}
