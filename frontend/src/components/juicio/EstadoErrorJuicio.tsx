import { AgentPresence, Button, GlassCard } from "../ui";

export interface EstadoErrorJuicioProps {
  mensaje: string;
  onReintentar: () => void;
  onIrSparring: () => void;
  onEditarEscenario: () => void;
}

export function EstadoErrorJuicio({
  mensaje,
  onReintentar,
  onIrSparring,
  onEditarEscenario,
}: EstadoErrorJuicioProps) {
  return (
    <GlassCard
      variant="glass"
      padding="lg"
      animate
      role="alert"
      className="border-riesgo-alto/40 border-t-2 border-t-riesgo-alto flex flex-col gap-5"
    >
      <AgentPresence
        state="error"
        size="md"
        name="Juez"
        phrase="La audiencia se detuvo antes de la sentencia"
      />

      <div className="rounded-kt bg-riesgo-alto/8 border border-riesgo-alto/30 px-4 py-3.5 flex flex-col gap-1.5">
        <h2 className="m-0 font-serif text-[20px] font-semibold text-riesgo-alto">
          No se pudo completar el juicio simulado
        </h2>
        <p className="m-0 text-kt-base text-tinta leading-relaxed">{mensaje}</p>
        <p className="m-0 text-kt-sm text-tinta-suave">
          No se emitió ninguna sentencia ni se envió tu contrato fuera de esta
          computadora. Puedes reintentar con el mismo escenario o volver al
          sparring.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          variant="primario"
          size="md"
          onClick={onReintentar}
        >
          Reintentar
        </Button>
        <Button variant="secundario" size="md" onClick={onIrSparring}>
          Volver al sparring
        </Button>
        <Button variant="fantasma" size="md" onClick={onEditarEscenario}>
          Ajustar escenario
        </Button>
      </div>
    </GlassCard>
  );
}
