import { AgentPresence, Button, GlassCard } from "../ui";

export interface EstadoErrorProps {
  mensaje: string;
  nombreArchivo?: string;
  tieneContratoPrevio?: boolean;
  onReintentar: () => void;
  onElegirOtro: () => void;
  onConservarPrevio?: () => void;
  onVolver?: () => void;
}

export function EstadoError({
  mensaje,
  nombreArchivo,
  tieneContratoPrevio = false,
  onReintentar,
  onElegirOtro,
  onConservarPrevio,
  onVolver,
}: EstadoErrorProps) {
  return (
    <GlassCard
      variant="glass"
      padding="lg"
      animate
      role="alert"
      className="border-danger-border flex flex-col gap-5"
    >
      <AgentPresence
        state="error"
        size="md"
        name="Contraparte"
        phrase="Se detuvo al leer el documento"
      />

      <div className="rounded-kt bg-danger-soft border border-danger-border px-4 py-3.5 flex flex-col gap-1.5">
        <h2 className="m-0 text-kt-lg font-semibold tracking-[-0.02em] text-danger-text">
          No se pudo procesar el contrato
          {nombreArchivo ? ` (${nombreArchivo})` : ""}
        </h2>
        <p className="m-0 text-kt-base text-texto leading-relaxed">{mensaje}</p>
        <p className="m-0 text-kt-sm text-secundario">
          No se guardó ningún archivo incompleto ni se envió información fuera de tu computadora.
          Puedes reintentar o elegir otro PDF o archivo .txt con texto seleccionable.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          variant="primario"
          size="md"
          onClick={onReintentar}
          className="!text-inverso"
        >
          Reintentar
        </Button>
        <Button variant="secundario" size="md" onClick={onElegirOtro}>
          Elegir otro archivo
        </Button>
        {tieneContratoPrevio && onConservarPrevio && (
          <Button variant="fantasma" size="md" onClick={onConservarPrevio}>
            Volver al contrato cargado
          </Button>
        )}
        {!tieneContratoPrevio && onVolver && (
          <Button variant="fantasma" size="md" onClick={onVolver}>
            Volver
          </Button>
        )}
      </div>
    </GlassCard>
  );
}
