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

/**
 * Chip discreto del estado de la red.
 * Sin internet: "Sin internet, Keating sigue funcionando" en tono de
 * ahorro (savings) con punto vivo. Con internet: "En línea" en tono
 * apagado. Todo Keating corre en local, así que la app sigue funcionando.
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

  if (enLinea) {
    return (
      <span
        role="status"
        aria-live="polite"
        data-en-linea=""
        className={`glass-control inline-flex items-center gap-2 min-h-[32px] px-3 text-[12px] leading-none text-muted ${className}`}
      >
        <span
          aria-hidden="true"
          className="w-2 h-2 rounded-full shrink-0 bg-borde-fuerte"
        />
        <span>En línea</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={`glass-control inline-flex items-center gap-2 min-h-[32px] px-3 text-[12px] leading-none bg-savings-soft border-savings-border text-savings-text ${className}`}
    >
      <span
        aria-hidden="true"
        className="w-2 h-2 rounded-full shrink-0 bg-savings"
        style={{ animation: "kt-led 2s ease-out infinite" }}
      />
      <span>Sin internet, Keating sigue funcionando</span>
    </span>
  );
}
