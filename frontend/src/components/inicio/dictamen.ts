import type { Dictamen, Expediente } from "../../expedientes";

export const ETIQUETA_DICTAMEN: Record<Dictamen, string> = {
  firmar: "Firmar",
  negociar: "Negociar",
  no_firmar: "No firmar",
};

export const CLASE_DICTAMEN: Record<Dictamen, string> = {
  firmar: "text-riesgo-bajo border-riesgo-bajo/45 bg-riesgo-bajo/10",
  negociar: "text-riesgo-medio border-riesgo-medio/45 bg-riesgo-medio/10",
  no_firmar: "text-riesgo-alto border-riesgo-alto/45 bg-riesgo-alto/10",
};

export const CLASE_INDICE_DICTAMEN: Record<Dictamen, string> = {
  firmar: "bg-riesgo-bajo",
  negociar: "bg-riesgo-medio",
  no_firmar: "bg-riesgo-alto",
};

export function tieneDictamen(e: Expediente): boolean {
  return e.ataques.length > 0;
}

export function formatearFechaCorta(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "—";
  return fecha.toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function nombreArchivoExpediente(e: Expediente): string {
  const slug = e.titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${e.folio}${slug ? `-${slug}` : ""}.json`;
}

export function descargarBlob(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
