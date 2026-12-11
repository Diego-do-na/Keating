import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { Fundamento } from "../../api/types";
import {
  esUrlExternaSegura,
  etiquetaFundamento,
  nombreLey,
} from "./helpers";
import "../expediente/expediente.css";

export interface FundamentoPopoverProps {
  fundamento: Fundamento;
  open: boolean;
  onClose: () => void;
  anchorEl: HTMLElement | null;
  /** Avisa si el cursor entra o sale de la tarjeta (para abrir con hover sin que se cierre al cruzar). */
  onHoverChange?: (dentro: boolean) => void;
}

interface Posicion {
  top: number;
  left: number;
  maxWidth: number;
}

const ANCHO_MAX = 360;
const MARGEN_VIEWPORT = 12;
const SEPARACION = 8;

export function FundamentoPopover({
  fundamento,
  open,
  onClose,
  anchorEl,
  onHoverChange,
}: FundamentoPopoverProps) {
  const titleId = useId();
  const popoverRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Posicion>({
    top: 0,
    left: 0,
    maxWidth: ANCHO_MAX,
  });
  const [listo, setListo] = useState(false);

  const recalcular = useCallback(() => {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxWidth = Math.min(ANCHO_MAX, vw - MARGEN_VIEWPORT * 2);
    const popRect = popoverRef.current?.getBoundingClientRect();
    const popW = popRect?.width || maxWidth;
    const popH = popRect?.height || 220;

    let left = rect.left;
    if (left + popW > vw - MARGEN_VIEWPORT) {
      left = Math.max(MARGEN_VIEWPORT, vw - MARGEN_VIEWPORT - popW);
    }
    if (left < MARGEN_VIEWPORT) {
      left = MARGEN_VIEWPORT;
    }

    const espacioAbajo = vh - rect.bottom - SEPARACION - MARGEN_VIEWPORT;
    const espacioArriba = rect.top - SEPARACION - MARGEN_VIEWPORT;

    let top: number;
    if (espacioAbajo >= popH || espacioAbajo >= espacioArriba) {
      top = Math.min(
        rect.bottom + SEPARACION,
        Math.max(MARGEN_VIEWPORT, vh - popH - MARGEN_VIEWPORT),
      );
    } else {
      top = Math.max(MARGEN_VIEWPORT, rect.top - popH - SEPARACION);
    }

    setPos({ top, left, maxWidth });
    setListo(true);
  }, [anchorEl]);

  useLayoutEffect(() => {
    if (!open || !anchorEl) {
      setListo(false);
      return;
    }
    recalcular();
    const raf = window.requestAnimationFrame(recalcular);
    return () => window.cancelAnimationFrame(raf);
  }, [open, anchorEl, recalcular]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (anchorEl?.contains(target)) return;
      onClose();
    };

    // Captura en fase capture para que Escape cierre solo el popover
    // sin cerrar un SidePanel padre al mismo tiempo.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        anchorEl?.focus();
      }
    };

    const handleViewportChange = () => {
      if (!anchorEl || !anchorEl.isConnected) {
        onClose();
        return;
      }
      recalcular();
    };

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, anchorEl, onClose, recalcular]);

  if (!open || !anchorEl || typeof document === "undefined") return null;

  const esTesis = fundamento.tipo === "tesis";
  const leyCompleta = nombreLey(fundamento);
  const etiqueta = etiquetaFundamento(fundamento);
  const tieneUrl = esUrlExternaSegura(fundamento.fuente_url);
  const extracto = fundamento.extracto.trim();

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-labelledby={titleId}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      style={{ position: "fixed", top: pos.top, left: pos.left, width: pos.maxWidth, opacity: listo ? 1 : 0 }}
      className="ex-pop"
    >
      <span className="ex-pop-etq">{esTesis ? "Tesis" : "Legislación"} · {etiqueta}</span>
      <h4 id={titleId}>{leyCompleta}</h4>
      <p className="ex-pop-extracto">
        {extracto ? `«${extracto}»` : "Sin extracto textual disponible para esta cita."}
      </p>
      <div className="ex-pop-ref">
        {tieneUrl ? (
          <a href={fundamento.fuente_url} target="_blank" rel="noopener noreferrer">
            Ver fuente oficial ↗
          </a>
        ) : (
          <span title="Sin enlace oficial disponible para esta cita">Fuente oficial no disponible</span>
        )}
      </div>
    </div>,
    document.body,
  );
}
