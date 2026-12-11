import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "./cn";

export interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: ReactNode;
  badge?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SidePanel({
  open,
  onClose,
  title,
  eyebrow,
  badge,
  footer,
  children,
  className,
}: SidePanelProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    panelRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end p-0 sm:p-4">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[rgba(28,26,23,0.34)]"
      />

      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        className={cn(
          "kt-in relative z-10 flex flex-col w-full max-w-[540px] h-full overflow-hidden outline-none",
          "bg-papel border border-linea border-t-2 border-t-oro sm:rounded-kt shadow-[var(--papel-elevado)]",
          className,
        )}
      >
        <header className="shrink-0 flex items-start justify-between gap-3 px-6 py-4 border-b border-linea bg-papel">
          <div className="min-w-0 flex-1">
            {eyebrow && (
              <div className="text-[12px] font-medium text-oro mb-1">
                {eyebrow}
              </div>
            )}
            <div className="flex items-center flex-wrap gap-2">
              <h2
                id={titleId}
                className="m-0 font-serif text-[22px] font-semibold tracking-[-0.01em] text-tinta leading-snug"
              >
                {title}
              </h2>
              {badge}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-kt-sm border-0 bg-transparent text-tinta-suave hover:text-tinta hover:bg-marfil transition-colors"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {footer && (
          <footer className="shrink-0 px-6 py-3.5 border-t border-linea bg-marfil/60">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );
}
