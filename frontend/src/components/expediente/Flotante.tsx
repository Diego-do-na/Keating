import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Tarjeta flotante anclada a un elemento; se abre/cierra con el cursor o el foco. */
export function useTarjeta() {
  const [ancla, setAncla] = useState<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const abrir = useCallback((el: HTMLElement) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAncla(el), 110);
  }, []);
  const cerrar = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAncla(null), 180);
  }, []);
  const mantener = useCallback(() => window.clearTimeout(timer.current), []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { ancla, abrir, cerrar, mantener, cerrarYa: () => setAncla(null) };
}

export function Flotante({ ancla, children, onEnter, onLeave, onEscape }: {
  ancla: HTMLElement | null;
  children: ReactNode;
  onEnter?: () => void;
  onLeave?: () => void;
  onEscape?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!ancla || !ref.current) return setPos(null);
    const r = ancla.getBoundingClientRect();
    const w = ref.current.offsetWidth;
    const h = ref.current.offsetHeight;
    const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
    const abajo = r.bottom + 8;
    const top = abajo + h > window.innerHeight - 12 ? Math.max(12, r.top - h - 8) : abajo;
    setPos({ top, left });
  }, [ancla, children]);

  useEffect(() => {
    if (!ancla) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onEscape?.();
    window.addEventListener("keydown", tecla);
    window.addEventListener("scroll", onEscape ?? (() => {}), true);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", onEscape ?? (() => {}), true);
    };
  }, [ancla, onEscape]);

  if (!ancla) return null;
  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      className="ex-pop"
      style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" : "hidden" }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      {children}
    </div>,
    document.body,
  );
}
