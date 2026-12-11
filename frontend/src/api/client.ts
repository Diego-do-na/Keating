// Única puerta a la API. Con USE_MOCK=true la UI funciona sin backend (ver mock.ts).
import type { Ataque, Contrato, DefensaOut, EventoJuicio, InformeIn, InformeOut, Status } from "./types";
import * as mock from "./mock";

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "1";

async function json<T>(r: Response): Promise<T> {
  if (!r.ok) throw new Error((await r.text()) || r.statusText);
  return r.json() as Promise<T>;
}

/** POST que responde con Server Sent Events. Llama onEvento por cada `data: {...}`. */
async function postSSE<T>(path: string, body: unknown, onEvento: (e: T) => void, signal?: AbortSignal) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  if (!r.ok || !r.body) throw new Error((await r.text()) || r.statusText);
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const bloque = buf.slice(0, i);
      buf = buf.slice(i + 2);
      for (const linea of bloque.split("\n")) if (linea.startsWith("data: ")) onEvento(JSON.parse(linea.slice(6)) as T);
    }
  }
}

export const api = {
  status: (): Promise<Status> => (USE_MOCK ? mock.status() : fetch("/api/status").then(json<Status>)),

  subirContrato: (archivo: File): Promise<Contrato> => {
    if (USE_MOCK) return mock.subirContrato(archivo);
    const fd = new FormData();
    fd.append("archivo", archivo);
    return fetch("/api/contrato", { method: "POST", body: fd }).then(json<Contrato>);
  },

  ataques: (id: string, rol_usuario: string, onAtaque: (a: Ataque) => void, signal?: AbortSignal) =>
    USE_MOCK
      ? mock.ataques(onAtaque)
      : postSSE<Ataque | { tipo: "fin" }>("/api/sparring/ataques", { id, rol_usuario }, (e) => { if (!("tipo" in e)) onAtaque(e); }, signal),

  defensa: (id: string, n: number, defensa: string): Promise<DefensaOut> =>
    USE_MOCK
      ? mock.defensa()
      : fetch("/api/sparring/defensa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, n, defensa }) }).then(json<DefensaOut>),

  juicio: (body: { id: string; escenario: string; rol_usuario: string; clausulas_perdidas: number[] }, onEvento: (e: EventoJuicio) => void, signal?: AbortSignal) =>
    USE_MOCK ? mock.juicio(onEvento) : postSSE<EventoJuicio>("/api/juicio", body, onEvento, signal),

  informe: (body: InformeIn): Promise<InformeOut> =>
    USE_MOCK
      ? mock.informe(body)
      : fetch("/api/informe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(json<InformeOut>),
};
