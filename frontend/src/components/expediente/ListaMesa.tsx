import { useState } from "react";
import type { Ataque } from "../../api/types";
import type { Expediente } from "../../expedientes/tipos";
import { abrirHtml, htmlMesa, puntosMesa, textoMesa } from "./html";
import { ordenarPorRiesgo } from "./ordenar";

/** Los 3 puntos de mayor riesgo para llevar a la mesa, con copiar e imprimir. */
export function ListaMesa({ expediente, ataques }: { expediente: Expediente; ataques: Ataque[] }) {
  const [estado, setEstado] = useState<"" | "copiado" | "error">("");
  const [enlace, setEnlace] = useState<string | null>(null);
  const puntos = puntosMesa(expediente, ordenarPorRiesgo(ataques));

  async function copiar() {
    const texto = textoMesa(expediente, puntos);
    try {
      await navigator.clipboard.writeText(texto);
      setEstado("copiado");
    } catch {
      setEstado("error");
    }
    window.setTimeout(() => setEstado(""), 2200);
  }

  function imprimir() {
    const r = abrirHtml(htmlMesa(expediente, puntos));
    setEnlace(r.abierta ? null : r.url);
  }

  return (
    <section className="ex-mesa" aria-labelledby="ex-mesa-t">
      <div className="ex-etiqueta">Para la mesa de negociación</div>
      <h2 id="ex-mesa-t" style={{ font: "600 1.25rem/1.25 var(--ex-serif)", margin: ".3rem 0 1rem" }}>Tres puntos, en este orden</h2>
      {puntos.length === 0 ? (
        <p className="ex-vacio">Cuando termine el análisis verás aquí los puntos de mayor riesgo.</p>
      ) : (
        <ol>
          {puntos.map((p) => (
            <li key={p.n}>
              <strong>Cláusula {p.n} · {p.titulo}</strong> <span className="ex-riesgo" data-r={p.riesgo}>{p.riesgo.toUpperCase()}</span>
              <br />
              {p.ataque}
              {p.costo && <><br /><span className="ex-costo">Costo posible: {p.costo}</span></>}
            </li>
          ))}
        </ol>
      )}
      <div className="ex-acciones">
        <button type="button" className="ex-btn" disabled={!puntos.length} onClick={copiar}>
          {estado === "copiado" ? "Copiado ✓" : estado === "error" ? "No se pudo copiar" : "Copiar lista"}
        </button>
        <button type="button" className="ex-btn" disabled={!puntos.length} onClick={imprimir}>Imprimir</button>
      </div>
      {enlace && (
        <p className="ex-razon" style={{ marginTop: ".7rem" }}>
          El navegador bloqueó la ventana. <a className="ex-enlace" href={enlace} target="_blank" rel="noreferrer">Abrir la lista aquí</a>.
        </p>
      )}
    </section>
  );
}
