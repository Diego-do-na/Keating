import type { Ataque, Contrato } from "../../api/types";
import type { DefensaInforme } from "../../api/types";
import { ListaFundamentos } from "../fundamentos";
import { ordenarPorRiesgo } from "./ordenar";

export interface AnalisisClausulasProps {
  contrato: Contrato;
  ataques: Ataque[];
  defensas: DefensaInforme[];
  aceptadas: number[];
  notas: Record<number, string>;
  activa: number | null;
  onActivar: (n: number) => void;
  onAceptar: (n: number, aceptar: boolean) => void;
  onNota: (n: number, texto: string) => void;
}

export function AnalisisClausulas({ contrato, ataques, defensas, aceptadas, notas, activa, onActivar, onAceptar, onNota }: AnalisisClausulasProps) {
  if (ataques.length === 0) return <p className="ex-vacio">Los hallazgos aparecerán aquí conforme la contraparte revise cada cláusula.</p>;
  const vistos = new Set<number>();
  return (
    <div className="ex-hallazgos">
      {ordenarPorRiesgo(ataques).map((a, i) => {
        const clausula = contrato.clausulas.find((c) => c.n === a.n);
        const primero = !vistos.has(a.n);
        vistos.add(a.n);
        const defensa = defensas.find((d) => d.n === a.n);
        const sugerida = defensa?.resultado.redaccion_sugerida?.trim();
        const aceptada = aceptadas.includes(a.n);
        return (
          <article
            key={`${a.n}-${i}`}
            id={primero ? `ex-hallazgo-${a.n}` : undefined}
            data-hallazgo={primero ? a.n : undefined}
            data-riesgo={a.riesgo}
            className={`ex-hallazgo${activa === a.n ? " ex-activa" : ""}`}
            tabIndex={0}
            onClick={() => onActivar(a.n)}
            onKeyDown={(e) => e.target === e.currentTarget && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onActivar(a.n))}
          >
            <div className="ex-hallazgo-cab">
              <span className="ex-mono ex-etiqueta">CL. {String(a.n).padStart(2, "0")}</span>
              <h3>{clausula?.titulo ?? `Cláusula ${a.n}`}</h3>
              <span className="ex-riesgo" data-r={a.riesgo}>{a.riesgo.toUpperCase()}</span>
            </div>
            {clausula && <blockquote className="ex-cita">«{clausula.texto}»</blockquote>}
            <p className="ex-ataque">{a.ataque}</p>
            {a.costo_posible && (
              <p className="ex-costo"><b>Costo posible:</b> {a.costo_posible}</p>
            )}
            <ListaFundamentos fundamentos={a.fundamentos} />
            {(a.fundamentos ?? []).filter((f) => f.extracto?.trim()).slice(0, 2).map((f, k) => (
              <blockquote key={k} className="ex-cita" style={{ fontSize: "0.92em" }}>
                «{f.extracto.trim()}»
                <span style={{ display: "block", marginTop: 4, fontStyle: "normal", fontSize: "0.85em", opacity: 0.75 }}>
                  {f.ley} · artículo {f.articulo}
                </span>
              </blockquote>
            ))}

            {defensa && (
              <div className="ex-defensa" onClick={(e) => e.stopPropagation()}>
                <span className="ex-etiqueta">Tu defensa · {defensa.resultado.puntaje}/100</span>
                {sugerida && (
                  <>
                    <blockquote>{sugerida}</blockquote>
                    <button
                      type="button"
                      className={`ex-btn ex-btn-sm${aceptada ? "" : " ex-btn-primario"}`}
                      onClick={() => onAceptar(a.n, !aceptada)}
                    >
                      {aceptada ? "Redacción aceptada · Deshacer" : "Aceptar redacción"}
                    </button>
                  </>
                )}
              </div>
            )}

            {primero && (
              <textarea
                className="ex-nota"
                rows={1}
                placeholder="Nota privada para este hallazgo…"
                aria-label={`Nota sobre la cláusula ${a.n}`}
                defaultValue={notas[a.n] ?? ""}
                onClick={(e) => e.stopPropagation()}
                onBlur={(e) => e.target.value !== (notas[a.n] ?? "") && onNota(a.n, e.target.value)}
              />
            )}
          </article>
        );
      })}
    </div>
  );
}
