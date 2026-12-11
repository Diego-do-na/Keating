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
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-linea">
          <div className="flex flex-col gap-0.5">
            <span className="text-[12px] font-medium text-oro">Cláusulas detectadas</span>
            <h2 className="m-0 font-serif text-[21px] font-semibold tracking-[-0.01em] text-tinta">
              Estructura del contrato
            </h2>
          </div>

          <div className="flex items-center gap-3">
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
            <span className="text-[12px] text-tinta-suave">
              Clic o Enter para leer completa
            </span>
          </div>
        </div>

        {mostrarPreambulo && preambulo?.trim() && (
          <div className="px-6 py-4 bg-marfil/65 border-b border-linea kt-in">
            <span className="text-[12px] font-medium text-oro block mb-1">Preámbulo</span>
            <p className="m-0 text-kt-sm text-tinta-suave whitespace-pre-line leading-relaxed">
              {preambulo.trim()}
            </p>
          </div>
        )}

        <ul
          aria-label="Lista de cláusulas del contrato"
          className="m-0 list-none grid grid-cols-1 gap-3.5 p-5 md:grid-cols-2 bg-marfil/40"
        >
          {clausulas.map((clausula, idx) => {
            const activa = seleccionada?.n === clausula.n;
            const palabras = clausula.texto.trim().split(/\s+/).filter(Boolean).length;
            const retrasoMs = Math.min(idx, 12) * 40;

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
                    "transition-[background-color,border-color,transform] duration-150",
                    "hover:-translate-y-[1px]",
                    activa
                      ? "bg-papel border-oro shadow-[var(--papel-sombra)]"
                      : "bg-papel border-linea hover:border-oro/70",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-medium text-oro">
                      {formatoClausulaId(clausula.n)}
                    </span>
                    <span className="font-mono text-[11px] text-tinta-suave">
                      {palabras} {palabras === 1 ? "palabra" : "palabras"}
                    </span>
                  </div>

                  <div className="font-serif text-[17px] font-semibold text-tinta leading-snug">
                    {clausula.titulo}
                  </div>

                  <p className="m-0 text-kt-sm text-tinta-suave leading-relaxed line-clamp-3">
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
        eyebrow={seleccionada ? <span className="font-mono">{formatoClausulaId(seleccionada.n)}</span> : undefined}
        title={seleccionada?.titulo ?? ""}
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[11.5px] text-tinta-suave">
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
            <span className="text-[12.5px] font-medium text-tinta-suave">
              Texto íntegro detectado
            </span>
            <div className="rounded-kt bg-marfil/65 border border-linea border-l-2 border-l-oro px-4 py-3.5 text-kt-base text-tinta leading-relaxed whitespace-pre-line">
              {seleccionada.texto}
            </div>
          </div>
        )}
      </SidePanel>
    </>
  );
}
