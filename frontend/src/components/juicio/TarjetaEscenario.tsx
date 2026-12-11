import { useId } from "react";
import type { Contrato } from "../../api/types";
import { Button, GlassCard, Pill, Seg, type SegOption } from "../ui";
import {
  buscarClausula,
  formatoClausulaId,
  obtenerEjemplosEscenario,
  type LadoProcesal,
} from "./helpers";

const OPCIONES_LADO: readonly SegOption<LadoProcesal>[] = [
  { value: "actor", label: "Actor" },
  { value: "demandado", label: "Demandado" },
];

export interface TarjetaEscenarioProps {
  contrato: Contrato;
  rolUsuario: string;
  ladoUsuario: LadoProcesal;
  onCambiarLado: (lado: LadoProcesal) => void;
  escenario: string;
  onCambiarEscenario: (texto: string) => void;
  clausulasPerdidas: number[];
  enCurso: boolean;
  onIniciar: () => void;
  onDetener?: () => void;
  onIrSparring: () => void;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export function TarjetaEscenario({
  contrato,
  rolUsuario,
  ladoUsuario,
  onCambiarLado,
  escenario,
  onCambiarEscenario,
  clausulasPerdidas,
  enCurso,
  onIniciar,
  onDetener,
  onIrSparring,
  textareaRef,
}: TarjetaEscenarioProps) {
  const textareaId = useId();
  const ejemplos = obtenerEjemplosEscenario(contrato);
  const escenarioLimpio = escenario.trim();
  const perdidasUnicas = Array.from(new Set(clausulasPerdidas)).sort(
    (a, b) => a - b,
  );

  return (
    <GlassCard
      variant="glass"
      padding="lg"
      animate
      as="section"
      aria-labelledby="escenario-titulo"
      className="flex flex-col gap-5"
    >
      {/* Cabecera: título de bloque + posición procesal del usuario */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="label">ESCENARIO DEL CONFLICTO</span>
          <h2
            id="escenario-titulo"
            className="m-0 text-kt-lg font-semibold tracking-[-0.02em] text-texto"
          >
            Define el pleito a simular
          </h2>
          <p className="m-0 text-kt-sm text-secundario">
            Describe los hechos del conflicto. Actor y Demandado debatirán con
            base en tu contrato y el Juez emitirá un veredicto estimado.
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
          <span className="label">
            Tu posición{rolUsuario.trim() ? ` (${rolUsuario.trim()})` : ""}
          </span>
          <Seg
            ariaLabel="Tu posición procesal en este juicio"
            options={OPCIONES_LADO}
            value={ladoUsuario}
            onChange={onCambiarLado}
            className="!bg-surface-muted"
          />
        </div>
      </div>

      {/* Campo de texto del escenario + 2 ejemplos clicables como Pill */}
      <div className="flex flex-col gap-2.5">
        <label htmlFor={textareaId} className="sr-only">
          Escenario de conflicto para el juicio simulado
        </label>
        <textarea
          ref={textareaRef}
          id={textareaId}
          rows={3}
          value={escenario}
          disabled={enCurso}
          onChange={(e) => onCambiarEscenario(e.target.value)}
          placeholder="Ej. El arrendatario dejó de pagar tres meses de renta y el arrendador exige la pena convencional completa..."
          className="w-full resize-y min-h-[88px] rounded-kt-sm bg-surface border border-borde-fuerte px-3.5 py-2.5 text-kt-base text-texto placeholder:text-muted leading-relaxed transition-colors hover:border-savings-border focus:border-savings disabled:opacity-60 disabled:cursor-not-allowed"
        />

        <div className="flex flex-wrap items-center gap-2">
          <span className="label mr-1">Ejemplos rápidos</span>
          {ejemplos.map((ej) => {
            const activo = escenarioLimpio === ej.texto.trim();
            return (
              <button
                key={ej.etiqueta}
                type="button"
                disabled={enCurso}
                onClick={() => onCambiarEscenario(ej.texto)}
                title={ej.texto}
                aria-pressed={activo}
                className="group inline-flex rounded-[4px] border-0 bg-transparent p-0 text-left transition-transform enabled:hover:-translate-y-[1px] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Pill
                  tone={activo ? "savings" : "info"}
                  className={
                    activo
                      ? "bg-savings-soft"
                      : "bg-surface group-enabled:hover:bg-info-soft transition-colors"
                  }
                >
                  {ej.etiqueta}
                </Pill>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cláusulas perdidas del sparring que entrarán como munición */}
      <div className="flex flex-col gap-2 rounded-kt-sm bg-surface-muted border border-borde px-3.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="label">
            Cláusulas perdidas en sparring ({perdidasUnicas.length})
          </span>
          {perdidasUnicas.length === 0 && (
            <button
              type="button"
              onClick={onIrSparring}
              className="border-0 bg-transparent p-0 font-mono text-[11px] font-medium text-savings-text underline underline-offset-4 hover:opacity-80"
            >
              Ir al sparring primero
            </button>
          )}
        </div>

        {perdidasUnicas.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {perdidasUnicas.map((n) => {
              const clausula = buscarClausula(contrato, n);
              return (
                <Pill
                  key={n}
                  tone="danger"
                  className="bg-danger-soft max-w-full"
                  title={clausula ? clausula.texto : `Cláusula ${n}`}
                >
                  <span className="font-mono font-semibold">
                    {formatoClausulaId(n)}
                  </span>
                  {clausula?.titulo ? (
                    <span className="truncate max-w-[220px] font-sans font-normal tracking-normal normal-case">
                      · {clausula.titulo}
                    </span>
                  ) : null}
                </Pill>
              );
            })}
          </div>
        ) : (
          <p className="m-0 text-kt-sm text-secundario">
            No hay cláusulas perdidas registradas en el sparring. El debate se
            correrá con el contrato completo ({contrato.clausulas.length}{" "}
            cláusulas).
          </p>
        )}
      </div>

      {/* Barra inferior de acciones */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="m-0 text-[12px] text-muted font-mono">
          {perdidasUnicas.length > 0
            ? "Las cláusulas perdidas se enviarán como puntos vulnerables del debate."
            : "3 agentes en vivo · Actor, Demandado y Juez en local"}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          {enCurso && onDetener && (
            <Button variant="secundario" size="md" onClick={onDetener}>
              Detener simulación
            </Button>
          )}
          <Button
            variant="primario"
            size="lg"
            loading={enCurso}
            disabled={!escenarioLimpio}
            disabledReason={
              enCurso
                ? "El juicio ya está en curso"
                : "Escribe un escenario de conflicto o elige un ejemplo rápido"
            }
            onClick={onIniciar}
            className="!text-inverso"
          >
            {enCurso ? "Simulando juicio…" : "Iniciar juicio"}
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}
