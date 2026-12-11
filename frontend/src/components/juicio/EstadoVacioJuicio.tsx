import { AgentPresence, Button, GlassCard } from "../ui";

export interface EstadoVacioJuicioProps {
  onIrContrato: () => void;
}

export function EstadoVacioJuicio({ onIrContrato }: EstadoVacioJuicioProps) {
  return (
    <GlassCard
      variant="glass"
      padding="lg"
      animate
      className="flex flex-col items-center text-center gap-5 py-10"
    >
      <AgentPresence
        state="idle"
        size="lg"
        name="Juez"
        phrase="En reposo · sin contrato cargado en sala"
      />

      <div className="flex flex-col gap-1.5 max-w-[520px]">
        <h2 className="m-0 text-kt-lg font-semibold tracking-[-0.02em] text-texto">
          Sube un contrato para abrir el juicio simulado
        </h2>
        <p className="m-0 text-kt-base text-secundario leading-relaxed">
          Actor, Demandado y Juez necesitan el texto de tu contrato para debatir
          un conflicto real y estimar tu probabilidad de ganar.
        </p>
      </div>

      <div className="w-full max-w-[460px] rounded-kt border border-dashed border-savings-border bg-surface/80 px-5 py-5 flex flex-col items-center gap-3.5">
        <p className="m-0 text-kt-sm text-secundario">
          Primero carga tu PDF o prueba con el contrato de ejemplo desde la
          sección <strong className="font-semibold text-texto">Contrato</strong>.
        </p>
        <Button
          variant="primario"
          size="lg"
          onClick={onIrContrato}
          className="!text-inverso"
        >
          Subir contrato
        </Button>
      </div>

      <div className="inline-flex items-center gap-2 text-[12px] text-muted">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0 text-savings"
        >
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 1 1 8 0v4" />
        </svg>
        <span>
          Secreto profesional: el debate corre 100% en tu computadora con Qwen
          local.
        </span>
      </div>
    </GlassCard>
  );
}
