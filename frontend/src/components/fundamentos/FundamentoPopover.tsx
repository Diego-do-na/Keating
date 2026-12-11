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
import { GlassCard, Pill } from "../ui";
import {
  esUrlExternaSegura,
  etiquetaFundamento,
  nombreLey,
} from "./helpers";

export interface FundamentoPopoverProps {
  fundamento: Fundamento;
  open: boolean;
  onClose: () => void;
  anchorEl: HTMLElement | null;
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
      style={{
        position: "fixed",
        top: pos.top,
        left: pos.left,
        width: pos.maxWidth,
        opacity: listo ? 1 : 0,
      }}
      className="z-[70]"
    >
      <GlassCard
        variant="glass-pop"
        padding="md"
        className="kt-in flex flex-col gap-3 text-left"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Pill tone={esTesis ? "savings" : "info"}>{etiqueta}</Pill>
              <span className="label">{esTesis ? "Tesis" : "Legislación"}</span>
            </div>
            <h3
              id={titleId}
              className="m-0 text-kt-base font-semibold text-texto leading-snug"
            >
              {leyCompleta}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              anchorEl.focus();
            }}
            aria-label="Cerrar fundamento"
            className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-kt-sm border-0 bg-transparent text-secundario hover:text-texto hover:bg-surface-muted transition-colors"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        <div className="rounded-kt-sm bg-surface border border-borde px-3 py-2.5">
          <p className="m-0 text-kt-sm text-secundario leading-relaxed">
            {extracto || "Sin extracto textual disponible para esta cita."}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-borde">
          {tieneUrl ? (
            <a
              href={fundamento.fuente_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-savings-text hover:underline"
            >
              <span>Ver fuente oficial</span>
              <svg
                width="12"
                height="12"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 4h6v6M12 4L4 12" />
              </svg>
            </a>
          ) : (
            <span
              className="font-mono text-[11px] text-muted"
              title="Sin enlace oficial disponible para esta cita"
            >
              Ver fuente oficial · no disponible en modo de ejemplo
            </span>
          )}
        </div>
      </GlassCard>
    </div>,
    document.body,
  );
}
