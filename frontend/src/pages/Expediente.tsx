import { DocumentoOriginal } from "../components/expediente/DocumentoOriginal";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { Ataque } from "../api/types";
import {
  AnalisisClausulas, HojaContrato, ListaMesa, PanelDictamen, SubirVersion, abrirHtml, htmlContratoPropuesto,
} from "../components/expediente";
import { useReducedMotion } from "../components/ui/useReducedMotion";
import {
  AVISO_ALMACEN, exportarExpediente, guardarExpediente, registrarAtaques, renombrarExpediente, subirVersion, useExpedientes,
  type Expediente,
} from "../expedientes";

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function PaginaExpediente(props: { id: string; onSimular: (id: string, pantalla: "sparring" | "juicio") => void; onVolver: () => void }) {
  const { id, onSimular, onVolver } = props;
  const { expedientes, cargando } = useExpedientes();
  const guardado = expedientes.find((x) => x.id === id);
  const reducido = useReducedMotion();

  const [vivos, setVivos] = useState<Ataque[] | null>(null);
  const [analizando, setAnalizando] = useState(false);
  const [errorAnalisis, setErrorAnalisis] = useState("");
  const [intento, setIntento] = useState(0);
  const [activa, setActiva] = useState<number | null>(null);
  const [editando, setEditando] = useState(false);
  const [enlaceContrato, setEnlaceContrato] = useState<string | null>(null);
  const hojaRef = useRef<HTMLDivElement>(null);
  const hechos = useRef(new Set<string>());

  const e: Expediente | undefined = guardado;
  const version = e?.version;
  const sinAtaques = !!e && e.ataques.length === 0;
  const contratoId = e?.contrato.id;
  const rol = e?.rol ?? "";

  // Análisis en vivo: si el expediente no tiene ataques, los pide y los va mostrando.
  useEffect(() => {
    if (!sinAtaques || !contratoId || hechos.current.has(`${id}:${version}`)) return;
    let vivo = true;
    const ctl = new AbortController();
    const lista: Ataque[] = [];
    setErrorAnalisis("");
    setVivos([]);
    setAnalizando(true);
    api
      .ataques(contratoId, rol, (a) => {
        if (!vivo) return;
        lista.push(a);
        setVivos([...lista]);
      }, ctl.signal)
      .then(async () => {
        if (!vivo) return;
        hechos.current.add(`${id}:${version}`);
        await registrarAtaques(id, lista);
        if (!vivo) return;
        setAnalizando(false);
      })
      .catch((err: unknown) => {
        if (!vivo) return;
        setAnalizando(false);
        setErrorAnalisis(err instanceof Error && err.message ? err.message.slice(0, 200) : "No se pudo completar el análisis.");
      });
    return () => {
      vivo = false;
      ctl.abort();
      setAnalizando(false);
    };
  }, [id, version, sinAtaques, contratoId, rol, intento]);

  // Cuando el almacén ya trae los ataques guardados, soltamos la copia en vivo.
  const guardados = e?.ataques.length ?? 0;
  useEffect(() => {
    if (!analizando && guardados > 0) setVivos(null);
  }, [analizando, guardados]);

  const activar = useCallback((n: number, origen: "hoja" | "panel") => {
    setActiva(n);
    // Desplazamos el destino: la hoja (que tiene su propio scroll) o la tarjeta del hallazgo.
    const comportamiento: ScrollBehavior = reducido ? "auto" : "smooth";
    if (origen === "panel") {
      const cont = hojaRef.current;
      const el = cont?.querySelector<HTMLElement>(`[data-cl="${n}"]`);
      if (!cont || !el) return;
      const dentroDeScroll = cont.scrollHeight > cont.clientHeight + 2;
      if (dentroDeScroll) {
        const top = el.getBoundingClientRect().top - cont.getBoundingClientRect().top + cont.scrollTop - (cont.clientHeight - el.clientHeight) / 2;
        cont.scrollTo({ top, behavior: comportamiento });
      } else {
        el.scrollIntoView({ block: "center", behavior: comportamiento });
      }
    } else {
      document.querySelector<HTMLElement>(`[data-hallazgo="${n}"]`)?.scrollIntoView({ block: "center", behavior: comportamiento });
    }
  }, [reducido]);

  if (!e) {
    return (
      <div className="ex-root">
        <button type="button" className="ex-volver" onClick={onVolver}>← Expedientes</button>
        <p className="ex-vacio" style={{ marginTop: "1rem" }}>
          {cargando ? "Abriendo el expediente…" : "No encontramos este expediente en tu computadora. Puede que se haya eliminado."}
        </p>
      </div>
    );
  }

  const ataques = vivos ?? e.ataques;
  const aceptadas = e.aceptadas ?? [];
  const notas = e.notas ?? {};

  const guardarCambio = (cambio: Partial<Expediente>) => guardarExpediente({ ...e, ...cambio });
  const aceptar = (n: number, si: boolean) =>
    guardarCambio({ aceptadas: si ? [...new Set([...aceptadas, n])] : aceptadas.filter((x) => x !== n) });
  const nota = (n: number, texto: string) => guardarCambio({ notas: { ...notas, [n]: texto } });

  async function nuevaVersion(archivo: File) {
    const contrato = await api.subirContrato(archivo);
    await subirVersion(id, contrato);
    setVivos(null);
    setActiva(null);
  }

  async function exportar() {
    descargar(await exportarExpediente(id), `${e!.folio}-${e!.titulo.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40)}.json`);
  }

  function contratoPropuesto() {
    const r = abrirHtml(htmlContratoPropuesto(e!));
    setEnlaceContrato(r.abierta ? null : r.url);
  }

  const hayAceptadas = aceptadas.some((n) => e.defensas.some((d) => d.n === n && d.resultado.redaccion_sugerida?.trim()));
  const resumen = armarResumen(e, ataques);

  return (
    <div className="ex-root">
      <header className="ex-cab">
        <div>
          <button type="button" className="ex-volver" onClick={onVolver}>← Expedientes</button>
          <div className="ex-etiqueta" style={{ marginTop: ".6rem" }}>
            Expediente {e.folio} · versión {e.version} · {e.rol || "sin rol"}
          </div>
          {editando ? (
            <input
              className="ex-titulo-input"
              autoFocus
              defaultValue={e.titulo}
              aria-label="Nombre del expediente"
              onBlur={(ev) => { void renombrarExpediente(id, ev.target.value); setEditando(false); }}
              onKeyDown={(ev) => { if (ev.key === "Enter") ev.currentTarget.blur(); if (ev.key === "Escape") setEditando(false); }}
            />
          ) : (
            <h1 className="ex-titulo" title="Doble clic para renombrar" onDoubleClick={() => setEditando(true)}>{e.titulo}</h1>
          )}
        </div>
        <div className="ex-acciones">
          <button type="button" className="ex-btn ex-btn-primario" onClick={() => onSimular(id, "sparring")} disabled={analizando || ataques.length === 0}>
            Llevar a Sparring
          </button>
          <button type="button" className="ex-btn ex-btn-primario" onClick={() => onSimular(id, "juicio")} disabled={analizando || ataques.length === 0}>
            Llevar a juicio
          </button>
          <SubirVersion onArchivo={nuevaVersion} deshabilitado={analizando} />
          <button type="button" className="ex-btn" onClick={() => setEditando(true)}>Renombrar</button>
          <button type="button" className="ex-btn" onClick={exportar}>Exportar</button>
        </div>
      </header>

      {errorAnalisis && (
        <div className="ex-error" role="alert" style={{ marginBottom: "1.25rem" }}>
          <span>{errorAnalisis}</span>
          <button type="button" className="ex-btn ex-btn-sm" onClick={() => { hechos.current.delete(`${id}:${version}`); setIntento((i) => i + 1); }}>Reintentar análisis</button>
        </div>
      )}

      <div className="ex-grid">
        <HojaContrato
          ref={hojaRef}
          contrato={e.contrato}
          folio={e.folio}
          version={e.version}
          ataques={ataques}
          activa={activa}
          analizando={analizando}
          aceptadas={aceptadas}
          onActivar={(n) => activar(n, "hoja")}
        />

        <div className="ex-col">
          <PanelDictamen ataques={ataques} analizando={analizando} anterior={e.anterior} />

          <section className="ex-seccion">
            <div className="ex-etiqueta">Resumen</div>
            <h2>Lo esencial</h2>
            <p className="ex-resumen">{resumen}</p>
          </section>

          <ListaMesa expediente={e} ataques={ataques} />

          <section className="ex-seccion">
            <div className="ex-etiqueta">Análisis cláusula por cláusula</div>
            <h2>Lo que diría la contraparte</h2>
            <AnalisisClausulas
              contrato={e.contrato}
              ataques={ataques}
              defensas={e.defensas}
              aceptadas={aceptadas}
              notas={notas}
              activa={activa}
              onActivar={(n) => activar(n, "panel")}
              onAceptar={aceptar}
              onNota={nota}
            />
          </section>

          <section className="ex-seccion">
            <div className="ex-etiqueta">Contrato propuesto</div>
            <h2>Con tus redacciones aceptadas</h2>
            <p className="ex-resumen" style={{ marginBottom: ".9rem" }}>
              {hayAceptadas
                ? `Aceptaste ${aceptadas.length} redacción${aceptadas.length === 1 ? "" : "es"}. El documento marca cada cambio.`
                : "Defiende cláusulas en la Simulación y acepta las redacciones sugeridas para armar el contrato propuesto."}
            </p>
            <button type="button" className="ex-btn" disabled={!hayAceptadas} onClick={contratoPropuesto}>Exportar contrato propuesto</button>
            {enlaceContrato && (
              <p className="ex-razon" style={{ marginTop: ".7rem" }}>
                El navegador bloqueó la ventana. <a className="ex-enlace" href={enlaceContrato} target="_blank" rel="noreferrer">Abrir el contrato propuesto aquí</a>.
              </p>
            )}
          </section>
        </div>
      </div>

      <DocumentoOriginal id={e.id} />

      <section className="ex-seccion kt-vidrio" style={{ borderRadius: 10, padding: "1rem 1.25rem", marginTop: "1.25rem" }}>
        <div className="ex-etiqueta">Anotaciones del expediente</div>
        <h2 style={{ marginTop: 0 }}>Notas extra</h2>
        <p className="ex-resumen" style={{ marginBottom: ".6rem" }}>
          Acuerdos con el cliente, pendientes para la negociación o cualquier cosa que quieras recordar. Se guardan solo en esta computadora.
        </p>
        <textarea
          className="ex-nota"
          rows={6}
          style={{ width: "100%", minHeight: 140 }}
          defaultValue={notas[0] ?? ""}
          placeholder="Escribe aquí tus anotaciones…"
          onBlur={(ev) => nota(0, ev.target.value)}
        />
      </section>

      <footer className="ex-pie">
        <span><b>Simulación con fines de preparación. No constituye asesoría legal.</b></span>
        <span>Tu contrato nunca sale de esta computadora. {AVISO_ALMACEN}</span>
      </footer>
    </div>
  );
}

function armarResumen(e: Expediente, ataques: Ataque[]): string {
  if (ataques.length === 0) return "Cuando la contraparte termine de revisar, aquí verás un resumen de lo más delicado del contrato.";
  const total = e.contrato.clausulas.length;
  const n = (r: Ataque["riesgo"]) => new Set(ataques.filter((a) => a.riesgo === r).map((a) => a.n)).size;
  const peor = ataques.find((a) => a.riesgo === "alto") ?? ataques.find((a) => a.riesgo === "medio") ?? ataques[0];
  const titulo = e.contrato.clausulas.find((c) => c.n === peor.n)?.titulo;
  const base = `La contraparte revisó ${total} cláusulas y marcó ${new Set(ataques.map((a) => a.n)).size}: ${n("alto")} de riesgo alto, ${n("medio")} medio y ${n("bajo")} bajo.`;
  const foco = ` La mayor exposición está en la cláusula ${peor.n}${titulo ? ` (${titulo})` : ""}${peor.costo_posible ? `; costo posible: ${peor.costo_posible}` : ""}.`;
  return base + foco;
}
