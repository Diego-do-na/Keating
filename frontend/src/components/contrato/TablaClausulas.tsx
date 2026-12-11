import { useState } from "react";
import type { Clausula } from "../../api/types";
import { Button, GlassCard, SidePanel } from "../ui";
import { extractoClausula, formatoClausulaId } from "./ejemplo";

export interface TablaClausulasProps {
  clausulas: Clausula[];
  preambulo?: string;
}

export function TablaClausulas({ clausulas, preambulo }: TablaClausulasProps) {
  const [seleccionada, setSeleccionada] = useState<Clausula | null>(null);
  const [mostrarPreambulo, setMostrarPreambulo] = useState(false);

  const abrirDetalle = (clausula: Clausula) => {
    setSeleccionada(clausula);
  };

  return (
    <>
      <GlassCard variant="glass" padding="none" animate className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-borde">
          <div className="flex flex-col gap-0.5">
            <span className="label">Cláusulas detectadas</span>
            <h2 className="m-0 text-kt-lg font-semibold tracking-[-0.02em] text-texto">
              Estructura del contrato
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {preambulo?.trim() && (
              <Button
                variant="fantasma"
                size="sm"
                onClick={() => setMostrarPreambulo((v) => !v)}
                aria-expanded={mostrarPreambulo}
              >
                {mostrarPreambulo ? "Ocultar preámbulo" : "Ver preámbulo"}
              </Button>
            )}
            <span className="font-mono text-[11px] text-muted">
              Enter o clic para leer completa
            </span>
          </div>
        </div>

        {mostrarPreambulo && preambulo?.trim() && (
          <div className="px-5 py-3.5 bg-surface-muted border-b border-borde kt-in">
            <span className="label block mb-1">Preámbulo</span>
            <p className="m-0 text-kt-sm text-secundario whitespace-pre-line leading-relaxed">
              {preambulo.trim()}
            </p>
          </div>
        )}

        {/* Tarjetas de cláusulas con entrada escalonada (superficie sólida dentro de vidrio) */}
        <ul
          aria-label="Lista de cláusulas del contrato"
          className="m-0 list-none grid grid-cols-1 gap-3 p-4 md:grid-cols-2 bg-surface-muted/50"
        >
          {clausulas.map((clausula, idx) => {
            const activa = seleccionada?.n === clausula.n;
            const palabras = clausula.texto.trim().split(/\s+/).filter(Boolean).length;
            const retrasoMs = Math.min(idx, 12) * 50;

            return (
              <li
                key={clausula.n}
                style={{ animationDelay: `${retrasoMs}ms` }}
                className="kt-in flex"
              >
                <button
                  type="button"
                  aria-pressed={activa}
                  onClick={() => abrirDetalle(clausula)}
                  className={[
                    "group flex flex-1 w-full flex-col gap-2 rounded-kt border p-4 text-left",
                    "transition-[background-color,border-color,transform,box-shadow] duration-150",
                    "hover:-translate-y-[1px]",
                    activa
                      ? "bg-savings-soft border-savings-border shadow-[var(--kt-shadow-sm)]"
                      : "bg-surface border-borde hover:border-savings-border hover:bg-savings-soft/40",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-medium text-savings">
                      {formatoClausulaId(clausula.n)}
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      {palabras} {palabras === 1 ? "palabra" : "palabras"}
                    </span>
                  </div>

                  <div className="text-kt-base font-semibold text-texto leading-snug">
                    {clausula.titulo}
                  </div>

                  <p className="m-0 text-kt-sm text-secundario leading-relaxed line-clamp-3">
                    {extractoClausula(clausula.titulo, clausula.texto)}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      </GlassCard>

      <SidePanel
        open={seleccionada !== null}
        onClose={() => setSeleccionada(null)}
        eyebrow={seleccionada ? formatoClausulaId(seleccionada.n) : undefined}
        title={seleccionada?.titulo ?? ""}
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] text-muted">
              {seleccionada
                ? `Cláusula ${seleccionada.n} de ${clausulas.length}`
                : ""}
            </span>
            <Button
              variant="secundario"
              size="sm"
              onClick={() => setSeleccionada(null)}
            >
              Cerrar
            </Button>
          </div>
        }
      >
        {seleccionada && (
          <div className="flex flex-col gap-3">
            <span className="label">Texto íntegro detectado</span>
            <div className="rounded-kt bg-surface border border-borde p-4 text-kt-base text-texto leading-relaxed whitespace-pre-line">
              {seleccionada.texto}
            </div>
          </div>
        )}
      </SidePanel>
    </>
  );
}
