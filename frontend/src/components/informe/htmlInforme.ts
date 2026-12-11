const MARCA_BARRA = "kt-print-bar";

const ESTILOS_BARRA = `<style data-keating-print-bar>
.kt-print-bar {
  position: sticky;
  top: 0;
  z-index: 9999;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px;
  background: #F2F4F3;
  border-bottom: 1px solid #C9CFCC;
  color: #111815;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  font-size: 13px;
}
.kt-print-bar-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.kt-print-bar-meta strong {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.kt-print-bar-meta span {
  font-size: 12px;
  color: #58625D;
}
.kt-print-bar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.kt-print-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 16px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: #234A39;
  color: #FFFFFF;
  font: 600 13px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  cursor: pointer;
  transition: background-color 150ms ease, transform 150ms ease;
}
.kt-print-btn:hover { background: #1A3A2C; }
.kt-print-btn:active { transform: translateY(1px); }
.kt-print-btn:focus-visible { outline: 2px solid #234A39; outline-offset: 2px; }
.kt-print-btn-sec {
  background: #FFFFFF;
  color: #111815;
  border-color: #C9CFCC;
}
.kt-print-btn-sec:hover { background: #E6EDEA; }
@media screen {
  body { padding-bottom: 40px; }
  body > section, body > .aviso {
    max-width: 210mm;
    margin-left: auto;
    margin-right: auto;
    padding-left: 18mm;
    padding-right: 18mm;
  }
  .portada { min-height: auto; padding-top: 28px; padding-bottom: 28px; }
}
@media (prefers-reduced-motion: reduce) {
  .kt-print-btn { transition: none !important; }
  .kt-print-btn:active { transform: none !important; }
}
@media print {
  .kt-print-bar { display: none !important; }
}
</style>`;

const HTML_BARRA = `<div class="${MARCA_BARRA}" role="region" aria-label="Acciones del informe">
  <div class="kt-print-bar-meta">
    <strong>Keating · Informe de preparación</strong>
    <span>Documento local listo para imprimir en A4 o guardar como PDF.</span>
  </div>
  <div class="kt-print-bar-actions">
    <button type="button" class="kt-print-btn" onclick="window.print()">Imprimir o guardar PDF</button>
    <button type="button" class="kt-print-btn kt-print-btn-sec" onclick="window.close()">Cerrar</button>
  </div>
</div>`;

/**
 * Agrega una barra superior visible solo en pantalla con el botón
 * «Imprimir o guardar PDF» (oculta automáticamente al imprimir).
 */
export function inyectarBarraImpresion(html: string): string {
  if (html.includes(`class="${MARCA_BARRA}"`)) return html;

  let resultado = html;
  if (/<\/head>/i.test(resultado)) {
    resultado = resultado.replace(/<\/head>/i, `${ESTILOS_BARRA}</head>`);
  } else {
    resultado = `${ESTILOS_BARRA}${resultado}`;
  }

  if (/<body\b[^>]*>/i.test(resultado)) {
    resultado = resultado.replace(/<body\b[^>]*>/i, (match) => `${match}${HTML_BARRA}`);
  } else {
    resultado = `${HTML_BARRA}${resultado}`;
  }

  return resultado;
}

export interface ResultadoAperturaInforme {
  url: string;
  abierta: boolean;
}

/**
 * Crea un Blob URL con el HTML imprimible y lo abre en una pestaña nueva.
 * Devuelve si el navegador permitió abrir la pestaña (o si la bloqueó el bloqueador).
 */
export function abrirInformeEnPestana(html: string): ResultadoAperturaInforme {
  const htmlListo = inyectarBarraImpresion(html);
  const blob = new Blob([htmlListo], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const ventana = window.open(url, "_blank");
  if (ventana) {
    try {
      ventana.opener = null;
    } catch {
      // Algunos navegadores restringen escribir opener en ventanas nuevas.
    }
    return { url, abierta: true };
  }
  return { url, abierta: false };
}

export function formatearErrorInforme(err: unknown): string {
  if (err instanceof Error) {
    const crudo = err.message.trim();
    if (crudo) {
      try {
        const parsed = JSON.parse(crudo) as { detail?: unknown };
        if (typeof parsed.detail === "string" && parsed.detail.trim()) {
          return parsed.detail.trim();
        }
      } catch {
        // No es JSON: continuar con el mensaje en texto plano.
      }
      if (/failed to fetch|networkerror|load failed/i.test(crudo)) {
        return "No se pudo conectar con el servidor local de Keating para generar el informe.";
      }
      return crudo.length > 220 ? `${crudo.slice(0, 220)}…` : crudo;
    }
  }
  return "Ocurrió un error al preparar el informe de auditoría en local.";
}
