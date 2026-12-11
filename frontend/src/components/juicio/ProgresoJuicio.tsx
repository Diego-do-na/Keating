import type { Agente } from "../../api/types";
import { AgentPresence, GlassCard } from "../ui";
import { nombreAgente, type TranscripcionSala } from "./helpers";

export interface ProgresoJuicioProps {
  agenteActivo: Agente | null;
  transcripcion: TranscripcionSala;
}

interface PasoSala {
  id: "actor" | "demandado" | "juez" | "veredicto";
  etiqueta: string;
  estado: "hecho" | "actual" | "pendiente";
}

function construirPasos(
  agenteActivo: Agente | null,
  transcripcion: TranscripcionSala,
): PasoSala[] {
  const tieneActor = transcripcion.actor.some((t) => t.trim().length > 0);
  const tieneDemandado = transcripcion.demandado.some((t) => t.trim().length > 0);
  const tieneJuez = transcripcion.juez.some((t) => t.trim().length > 0);

  const actorEstado: PasoSala["estado"] =
    agenteActivo === "actor"
      ? "actual"
      : tieneActor
        ? "hecho"
        : agenteActivo === null
          ? "actual"
          : "pendiente";

  const demandadoEstado: PasoSala["estado"] =
    agenteActivo === "demandado"
      ? "actual"
      : tieneDemandado
        ? "hecho"
        : "pendiente";

  const juezEstado: PasoSala["estado"] =
    agenteActivo === "juez"
      ? "actual"
      : tieneJuez
        ? "hecho"
        : "pendiente";

  return [
    { id: "actor", etiqueta: "Alegatos del Actor", estado: actorEstado },
    {
      id: "demandado",
      etiqueta: "Contestación del Demandado",
      estado: demandadoEstado,
    },
    { id: "juez", etiqueta: "Cierre del Juez", estado: juezEstado },
    { id: "veredicto", etiqueta: "Emisión del veredicto", estado: "pendiente" },
  ];
}

export function ProgresoJuicio({
  agenteActivo,
  transcripcion,
}: ProgresoJuicioProps) {
  const pasos = construirPasos(agenteActivo, transcripcion);
  const nombreActual = agenteActivo ? nombreAgente(agenteActivo) : "Tribunal";
  const fraseActual =
    agenteActivo === "actor"
      ? "Exponiendo la demanda y citando cláusulas…"
      : agenteActivo === "demandado"
        ? "Contestando argumentos y señalando defensas…"
        : agenteActivo === "juez"
          ? "Valorando el debate para emitir el veredicto…"
          : "Preparando sala y abriendo audiencia en local…";

  return (
    <GlassCard
      variant="glass"
      padding="md"
      animate
      className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
    >
      <AgentPresence
        state="working"
        size="lg"
        name={`${nombreActual} está trabajando`}
        phrase={fraseActual}
      />

      <ol className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 md:max-w-[640px] w-full">
        {pasos.map((paso) => (
          <li
            key={paso.id}
            className={
              paso.estado === "actual"
                ? "flex items-center gap-2 rounded-kt-sm bg-savings-soft border border-savings-border px-2.5 py-2 text-kt-sm text-texto font-medium"
                : paso.estado === "hecho"
                  ? "flex items-center gap-2 rounded-kt-sm bg-surface border border-borde px-2.5 py-2 text-kt-sm text-texto"
                  : "flex items-center gap-2 rounded-kt-sm bg-surface-muted border border-borde/70 px-2.5 py-2 text-kt-sm text-muted"
            }
          >
            {paso.estado === "hecho" && (
              <span
                aria-hidden="true"
                className="font-mono text-[12px] font-semibold text-savings-text shrink-0"
              >
                ✓
              </span>
            )}
            {paso.estado === "actual" && (
              <AgentPresence
                state="working"
                size="sm"
                name=""
                phrase=""
                role="presentation"
                className="gap-0 [&>span:last-child]:hidden"
                aria-hidden="true"
              />
            )}
            {paso.estado === "pendiente" && (
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full border border-borde-fuerte shrink-0"
              />
            )}
            <span className="truncate">{paso.etiqueta}</span>
          </li>
        ))}
      </ol>
    </GlassCard>
  );
}
