import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../ui/useReducedMotion";

/** Cuenta hacia `objetivo` desde el valor actual (o `desde`). Sin movimiento: salta directo. */
export function useContador(objetivo: number, opciones: { desde?: number; activo?: boolean; duracion?: number } = {}): number {
  const { desde, activo = true, duracion = 900 } = opciones;
  const reducido = useReducedMotion();
  const [valor, setValor] = useState(desde ?? 0);
  const actual = useRef(valor);
  actual.current = valor;

  useEffect(() => {
    if (!activo) {
      if (desde !== undefined) setValor(desde);
      return;
    }
    if (reducido) {
      setValor(objetivo);
      return;
    }
    const inicio = actual.current;
    const t0 = performance.now();
    let raf = 0;
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / duracion);
      const suave = 1 - Math.pow(1 - p, 3);
      setValor(inicio + (objetivo - inicio) * suave);
      if (p < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [objetivo, activo, reducido, desde, duracion]);

  return Math.round(valor);
}
