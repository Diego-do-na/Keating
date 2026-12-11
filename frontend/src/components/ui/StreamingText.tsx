import { useEffect, useState } from "react";
import { useReducedMotion } from "./useReducedMotion";

export interface StreamingTextProps {
  /** Texto completo a revelar progresivamente. */
  text: string;
  /** Cuando es `true`, revela el texto con cursor; si es `false`, lo muestra completo al instante. */
  active?: boolean;
  /** Velocidad aproximada de revelado en caracteres por segundo. Por defecto 110. */
  charsPerSec?: number;
  className?: string;
}

/**
 * Muestra texto de ataques o argumentos apareciendo en vivo con cursor parpadeante.
 * Respeta `prefers-reduced-motion: reduce` mostrando el texto completo al instante.
 */
export function StreamingText({
  text,
  active = true,
  charsPerSec = 110,
  className,
}: StreamingTextProps) {
  const reducido = useReducedMotion();
  const animar = active && !reducido && text.length > 0;
  const [indice, setIndice] = useState<number>(() => (animar ? 0 : text.length));

  useEffect(() => {
    if (!animar) {
      setIndice(text.length);
      return;
    }

    setIndice(0);
    let rafId = 0;
    let inicio: number | null = null;
    const total = text.length;
    const velocidad = Math.max(20, charsPerSec);

    const paso = (ahora: number) => {
      if (inicio === null) inicio = ahora;
      const transcurridoSeg = (ahora - inicio) / 1000;
      const siguiente = Math.min(total, Math.max(1, Math.floor(transcurridoSeg * velocidad)));
      setIndice(siguiente);
      if (siguiente < total) {
        rafId = window.requestAnimationFrame(paso);
      }
    };

    rafId = window.requestAnimationFrame(paso);
    return () => window.cancelAnimationFrame(rafId);
  }, [text, animar, charsPerSec]);

  const enCurso = animar && indice < text.length;
  const visible = enCurso ? text.slice(0, indice) : text;

  return (
    <span className={className}>
      {visible}
      {enCurso && <span className="kt-cursor" aria-hidden="true" />}
    </span>
  );
}
