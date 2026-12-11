import { useState, type KeyboardEvent } from "react";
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

  const manejarTeclaFila = (
    e: KeyboardEvent<HTMLTableRowElement>,
    clausula: Clausula,
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      abrirDetalle(clausula);
    }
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
          <div className="px-5 py-3.5 bg-surface-muted border-b border-borde">
            <span className="label block mb-1">Preámbulo</span>
            <p className="m-0 text-kt-sm text-secundario whitespace-pre-line leading-relaxed">
              {preambulo.trim()}
            </p>
          </div>
        )}

        <div className="overflow-x-auto bg-surface">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-borde bg-surface-muted/70">
                <th
                  scope="col"
                  className="label py-2.5 pl-5 pr-3 w-[96px] whitespace-nowrap"
                >
                  Cláusula
                </th>
                <th scope="col" className="label py-2.5 px-3 w-[260px]">
                  Título
                </th>
                <th scope="col" className="label py-2.5 px-3">
                  Extracto
                </th>
                <th
                  scope="col"
                  className="label py-2.5 pl-3 pr-5 text-right w-[88px] whitespace-nowrap"
                >
                  Palabras
                </th>
              </tr>
            </thead>
            <tbody>
              {clausulas.map((clausula) => {
                const activa = seleccionada?.n === clausula.n;
                const palabras = clausula.texto.trim().split(/\s+/).filter(Boolean).length;

                return (
                  <tr
                    key={clausula.n}
                    tabIndex={0}
                    aria-selected={activa}
                    onClick={() => abrirDetalle(clausula)}
                    onKeyDown={(e) => manejarTeclaFila(e, clausula)}
                    className={[
                      "border-b border-borde last:border-b-0 cursor-pointer transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-[-2px]",
                      activa
                        ? "bg-savings-soft"
                        : "hover:bg-savings-soft/70",
                    ].join(" ")}
                  >
                    <td className="py-3 pl-5 pr-3 align-top font-mono text-[12.5px] font-medium text-savings whitespace-nowrap">
                      {formatoClausulaId(clausula.n)}
                    </td>
                    <td className="py-3 px-3 align-top text-kt-sm font-semibold text-texto">
                      {clausula.titulo}
                    </td>
                    <td className="py-3 px-3 align-top text-kt-sm text-secundario leading-relaxed">
                      {extractoClausula(clausula.titulo, clausula.texto)}
                    </td>
                    <td className="py-3 pl-3 pr-5 align-top text-right font-mono text-[12px] text-muted whitespace-nowrap">
                      {palabras}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
