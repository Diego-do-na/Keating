import { useEffect, useState } from "react";

function enLineaInicial(): boolean {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.onLine === "boolean"
  ) {
    return navigator.onLine;
  }
  return true;
}

export interface EstadoConexionProps {
  className?: string;
}

function IconoEscudo({ className = "" }: { className?: string }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d="M12 3l7 3v5c0 4.5-3 8.2-7 9.8-4-1.6-7-5.3-7-9.8V6l7-3Z" />
      <path d="M9.5 12l1.8 1.8 3.4-3.6" />
    </svg>
  );
}

/**
 * Sello de privacidad en la barra superior.
 * - Sin conexión (`navigator.onLine === false`): "Sin conexión, todo en local"
 * - Con red (`navigator.onLine === true`): "Funciona sin internet"
 * Cambia en vivo ante los eventos `online` y `offline` del navegador.
 */
export function EstadoConexion({ className = "" }: EstadoConexionProps) {
  const [enLinea, setEnLinea] = useState(enLineaInicial);

  useEffect(() => {
    const alRecuperarRed = () => setEnLinea(true);
    const alPerderRed = () => setEnLinea(false);
    window.addEventListener("online", alRecuperarRed);
    window.addEventListener("offline", alPerderRed);
    setEnLinea(enLineaInicial());
    return () => {
      window.removeEventListener("online", alRecuperarRed);
      window.removeEventListener("offline", alPerderRed);
    };
  }, []);

  if (!enLinea) {
    return (
      <span
        role="status"
        aria-live="polite"
        data-estado="offline"
        className={`inline-flex items-center gap-2 min-h-[30px] px-3 rounded-[4px] border border-riesgo-bajo/45 bg-riesgo-bajo/12 text-[12px] font-medium leading-none text-riesgo-bajo transition-colors duration-200 ${className}`}
      >
        <span
          aria-hidden="true"
          className="w-2 h-2 rounded-full shrink-0 bg-riesgo-bajo"
          style={{ animation: "kt-led 2s ease-out infinite" }}
        />
        <IconoEscudo />
        <span>Sin internet · todo sigue en local</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      data-en-linea=""
      data-estado="online"
      className={`inline-flex items-center gap-1.5 min-h-[30px] px-3 rounded-[4px] border border-linea bg-papel text-[12px] leading-none text-tinta-suave transition-colors duration-200 ${className}`}
    >
      <IconoEscudo className="text-oro" />
      <span>Conectado a internet</span>
    </span>
  );
}
