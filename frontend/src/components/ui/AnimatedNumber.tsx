import { useEffect, useRef, useState } from "react";
import { cn } from "./cn";
import { useReducedMotion } from "./useReducedMotion";

export interface AnimatedNumberProps {
  /** Valor numérico final a mostrar. */
  value: number;
  /** Duración del conteo inicial en milisegundos. Por defecto 700. */
  duration?: number;
  /** Prefijo opcional (ej. "$"). */
  prefix?: string;
  /** Sufijo opcional (ej. "%"). */
  suffix?: string;
  /** Decimales fijos a mostrar. Por defecto 0 (entero redondeado). */
  decimals?: number;
  className?: string;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Cuenta suavemente de 0 al valor final una sola vez al aparecer.
 * Si el valor cambia posteriormente mientras el componente sigue montado,
 * se actualiza sin reiniciar desde 0. Respeta `prefers-reduced-motion`.
 */
export function AnimatedNumber({
  value,
  duration = 700,
  prefix = "",
  suffix = "",
  decimals = 0,
  className,
}: AnimatedNumberProps) {
  const reducido = useReducedMotion();
  const yaAnimoRef = useRef(false);
  const [mostrado, setMostrado] = useState<number>(() => (reducido ? value : 0));

  useEffect(() => {
    if (reducido || duration <= 0) {
      yaAnimoRef.current = true;
      setMostrado(value);
      return;
    }

    if (value === 0 && !yaAnimoRef.current) {
      setMostrado(0);
      return;
    }

    if (yaAnimoRef.current) {
      setMostrado(value);
      return;
    }

    let rafId = 0;
    let inicio: number | null = null;
    const objetivo = value;

    const paso = (ahora: number) => {
      if (inicio === null) inicio = ahora;
      const progreso = Math.min(1, (ahora - inicio) / duration);
      const actual = objetivo * easeOutCubic(progreso);
      setMostrado(actual);

      if (progreso < 1) {
        rafId = window.requestAnimationFrame(paso);
      } else {
        yaAnimoRef.current = true;
        setMostrado(objetivo);
      }
    };

    rafId = window.requestAnimationFrame(paso);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [value, duration, reducido]);

  const factor = Math.pow(10, decimals);
  const redondeado = Math.round(mostrado * factor) / factor;
  const formateado =
    decimals > 0 ? redondeado.toFixed(decimals) : String(Math.round(redondeado));

  return (
    <span className={cn("tabular-nums", className)}>
      {prefix}
      {formateado}
      {suffix}
    </span>
  );
}
