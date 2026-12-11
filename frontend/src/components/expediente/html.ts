import type { Ataque } from "../../api/types";
import type { Expediente } from "../../expedientes/tipos";
import { TEXTO_DICTAMEN } from "./PanelDictamen";

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const AVISO = "Simulación con fines de preparación. No constituye asesoría legal.";

const ESTILO = `
  body { font: 16px/1.7 Georgia, "Times New Roman", serif; color: #1C1A17; background: #F6F1E7; margin: 0; }
  main { max-width: 760px; margin: 0 auto; padding: 56px 48px; background: #FBF8F1; min-height: 100vh; box-sizing: border-box; border-left: 1px solid #E2D9C8; border-right: 1px solid #E2D9C8; }
  .etq { font: 500 11px/1.4 Menlo, Consolas, monospace; letter-spacing: .1em; text-transform: uppercase; color: #A8874A; }
  h1 { font-size: 24px; letter-spacing: .06em; text-transform: uppercase; margin: 6px 0 4px; }
  header { border-bottom: 1px solid #A8874A; padding-bottom: 14px; margin-bottom: 26px; }
  h2 { font-size: 15px; letter-spacing: .06em; text-transform: uppercase; margin: 22px 0 4px; }
  p { margin: 0 0 10px; }
  ins { background: #E4ECE4; color: #1F3A27; text-decoration: none; border-bottom: 1px solid #5E7A62; }
  del { background: #F1DEDE; color: #6B2A2A; }
  .nuevo, .viejo { padding: 6px 10px; border-left: 3px solid; margin: 6px 0; }
  .nuevo { border-color: #5E7A62; } .viejo { border-color: #7A2E2E; }
  ol li { margin-bottom: 14px; }
  .riesgo { font: 500 11px Menlo, Consolas, monospace; letter-spacing: .08em; }
  .aviso { margin-top: 36px; padding-top: 12px; border-top: 1px solid #E2D9C8; font: 12px/1.5 Helvetica, Arial, sans-serif; color: #5A554C; }
  .kt-print-bar { position: sticky; top: 0; background: #1C1A17; color: #FBF8F1; padding: 10px 16px; font: 13px Helvetica, Arial, sans-serif; display: flex; justify-content: space-between; align-items: center; }
  .kt-print-bar button { font: inherit; padding: 6px 14px; border: 1px solid #A8874A; background: transparent; color: inherit; cursor: pointer; }
  @media print { .kt-print-bar { display: none !important; } body { background: #fff; } main { border: 0; padding: 0; max-width: none; } }
  @page { size: A4; margin: 22mm; }
`;

function documento(titulo: string, cuerpo: string): string {
  return `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>${ESTILO}</style></head><body>
<div class="kt-print-bar"><span>Listo para imprimir o guardar como PDF</span><button onclick="window.print()">Imprimir</button></div>
<main>${cuerpo}<p class="aviso">${AVISO} Documento generado localmente por Keating; no salió de esta computadora.</p></main></body></html>`;
}

export interface PuntoMesa { n: number; titulo: string; riesgo: string; ataque: string; costo: string; propuesta?: string }

export function puntosMesa(e: Pick<Expediente, "contrato" | "defensas">, ordenados: Ataque[]): PuntoMesa[] {
  const vistos = new Set<number>();
  const puntos: PuntoMesa[] = [];
  for (const a of ordenados) {
    if (vistos.has(a.n)) continue;
    vistos.add(a.n);
    puntos.push({
      n: a.n,
      titulo: e.contrato.clausulas.find((c) => c.n === a.n)?.titulo ?? `Cláusula ${a.n}`,
      riesgo: a.riesgo,
      ataque: a.ataque,
      costo: a.costo_posible,
      propuesta: e.defensas.find((d) => d.n === a.n)?.resultado.redaccion_sugerida?.trim() || undefined,
    });
    if (puntos.length === 3) break;
  }
  return puntos;
}

export function textoMesa(e: Pick<Expediente, "folio" | "titulo">, puntos: PuntoMesa[]): string {
  const lineas = puntos.map((p, i) =>
    [
      `${i + 1}. Cláusula ${p.n} · ${p.titulo} (riesgo ${p.riesgo.toUpperCase()})`,
      `   ${p.ataque}`,
      p.costo ? `   Costo posible: ${p.costo}` : "",
      p.propuesta ? `   Redacción propuesta: ${p.propuesta}` : "",
    ].filter(Boolean).join("\n"),
  );
  return `Mesa de negociación · ${e.folio} · ${e.titulo}\nTres puntos de mayor riesgo, en orden:\n\n${lineas.join("\n\n")}`;
}

export function htmlMesa(e: Pick<Expediente, "folio" | "titulo">, puntos: PuntoMesa[]): string {
  const items = puntos.map((p) => `<li><strong>Cláusula ${p.n} · ${esc(p.titulo)}</strong> <span class="riesgo">${esc(p.riesgo.toUpperCase())}</span><br>${esc(p.ataque)}${
    p.costo ? `<br><em>Costo posible: ${esc(p.costo)}</em>` : ""}${p.propuesta ? `<div class="nuevo"><strong>Redacción propuesta:</strong> ${esc(p.propuesta)}</div>` : ""}</li>`).join("");
  return documento(`Mesa de negociación ${e.folio}`, `<header><div class="etq">Expediente ${esc(e.folio)}</div><h1>Mesa de negociación</h1><div>${esc(e.titulo)}</div></header>
<p>Los tres puntos de mayor riesgo, en el orden en que conviene abordarlos:</p><ol>${items}</ol>`);
}

/** Contrato propuesto: las redacciones aceptadas sustituyen a las originales, con los cambios marcados. */
export function htmlContratoPropuesto(e: Expediente): string {
  const aceptadas = new Set(e.aceptadas ?? []);
  const nuevo = (n: number) => e.defensas.find((d) => d.n === n)?.resultado.redaccion_sugerida?.trim();
  const clausulas = e.contrato.clausulas.map((c) => {
    const n = nuevo(c.n);
    if (aceptadas.has(c.n) && n) {
      return `<h2>${esc(c.titulo)}</h2><div class="viejo"><del>${esc(c.texto)}</del></div><div class="nuevo"><ins>${esc(n)}</ins></div>`;
    }
    return `<h2>${esc(c.titulo)}</h2><p>${esc(c.texto)}</p>`;
  }).join("");
  const cambios = [...aceptadas].filter((n) => nuevo(n)).length;
  return documento(`Contrato propuesto ${e.folio}`, `<header><div class="etq">Contrato propuesto · ${esc(e.folio)} · versión ${e.version}</div><h1>${esc(e.contrato.titulo)}</h1>
<div class="etq" style="color:#5A554C">${cambios} cambio${cambios === 1 ? "" : "s"} marcado${cambios === 1 ? "" : "s"} · <del>texto original</del> · <ins>redacción propuesta</ins></div></header>
${e.contrato.preambulo ? `<p><em>${esc(e.contrato.preambulo)}</em></p>` : ""}${clausulas}
<p class="aviso">Dictamen vigente: ${esc(TEXTO_DICTAMEN[e.dictamen])} · índice ${e.indice}/100. Las redacciones son sugerencias para revisión de un abogado.</p>`);
}

/** Abre el HTML en una pestaña nueva. Devuelve la URL del blob y si la pestaña se abrió (por si hay bloqueador). */
export function abrirHtml(html: string): { url: string; abierta: boolean } {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const ventana = window.open(url, "_blank");
  if (ventana) ventana.opener = null;
  return { url, abierta: !!ventana };
}
