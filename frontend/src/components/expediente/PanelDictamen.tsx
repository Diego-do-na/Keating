import type { Ataque, Riesgo } from "../../api/types";
import { calcularIndice } from "../../expedientes/indice";
import type { Dictamen } from "../../expedientes/tipos";
import { useContador } from "./useContador";

export const TEXTO_DICTAMEN: Record<Dictamen, string> = {
  firmar: "Firmar",
  negociar: "Negociar antes de firmar",
  no_firmar: "No firmar así",
};

const cuenta = (ataques: Ataque[], r: Riesgo) => new Set(ataques.filter((a) => a.riesgo === r).map((a) => a.n)).size;

export function razonDictamen(ataques: Ataque[], analizando: boolean): string {
  if (ataques.length === 0) return analizando ? "Revisando cláusula por cláusula…" : "Aún sin análisis";
  const altos = cuenta(ataques, "alto");
  const medios = cuenta(ataques, "medio");
  const s = (n: number) => (n === 1 ? "" : "s");
  if (altos > 0) return `${altos} cláusula${s(altos)} crítica${s(altos)}${medios ? ` y ${medios} de riesgo medio` : ""}`;
  if (medios > 0) return `Sin cláusulas críticas; ${medios} de riesgo medio`;
  return "Solo observaciones menores";
}

export interface PanelDictamenProps {
  ataques: Ataque[];
  analizando: boolean;
  anterior?: { indice: number; dictamen: Dictamen };
}

export function PanelDictamen({ ataques, analizando, anterior }: PanelDictamenProps) {
  const { indice, dictamen } = calcularIndice(ataques);
  const pendiente = ataques.length === 0;
  const mostrado = useContador(indice);
  const despues = useContador(indice, { desde: anterior?.indice ?? 0, activo: !analizando && !!anterior });
  const cambio = anterior ? indice - anterior.indice : 0;

  return (
    <section className="ex-dictamen" data-dictamen={pendiente ? "pendiente" : dictamen} aria-live="polite">
      <div className="ex-etiqueta" style={{ display: "flex", justifyContent: "space-between", gap: ".5rem", flexWrap: "wrap" }}>
        <span>Dictamen</span>
        {analizando && <span className="ex-estado-vivo">Analizando</span>}
      </div>
      <p className="ex-dictamen-grande">{pendiente ? (analizando ? "Analizando…" : "Sin dictamen") : TEXTO_DICTAMEN[dictamen]}</p>
      <p className="ex-razon">{razonDictamen(ataques, analizando)}</p>

      <div className="ex-indice">
        <b>{mostrado}</b>
        <span>/ 100 · índice de riesgo</span>
      </div>
      <div className="ex-medidor" aria-hidden="true">
        <i style={{ width: `${mostrado}%` }} />
        <u style={{ left: "30%" }} />
        <u style={{ left: "60%" }} />
      </div>
      <div className="ex-conteos">
        <span className="c-alto">{cuenta(ataques, "alto")} alto</span>
        <span className="c-medio">{cuenta(ataques, "medio")} medio</span>
        <span className="c-bajo">{cuenta(ataques, "bajo")} bajo</span>
      </div>

      {anterior && (
        <div className="ex-antes" aria-label="Comparación con la versión anterior">
          <div>
            <div className="ex-cifra">{anterior.indice}</div>
            <small>Antes · {TEXTO_DICTAMEN[anterior.dictamen]}</small>
          </div>
          <span className="ex-flecha" aria-hidden="true">→</span>
          <div>
            <div className="ex-cifra">{analizando ? "—" : despues}</div>
            <small>Ahora · {analizando ? "analizando" : TEXTO_DICTAMEN[dictamen]}</small>
          </div>
          {!analizando && (
            <span className="ex-delta">
              {cambio === 0 ? "Sin cambio" : `${cambio < 0 ? "−" : "+"}${Math.abs(cambio)} puntos`}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
