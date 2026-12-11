import { useEffect, useRef } from "react";
import type { Agente } from "../../api/types";
import { FxPulso, type FxTono } from "../../fx";
import {
  AgentPresence,
  GlassCard,
  Pill,
  Skeleton,
  type AgentState,
} from "../ui";
import type { LadoProcesal, TranscripcionSala } from "./helpers";

export interface SalaJuicioProps {
  transcripcion: TranscripcionSala;
  agenteActivo: Agente | null;
  ladoUsuario: LadoProcesal;
  enCurso: boolean;
  tieneVeredicto: boolean;
  huboError: boolean;
}

interface ColumnaConfig {
  agente: Agente;
  nombre: string;
  subtituloVacio: string;
  esJuez?: boolean;
}

const COLUMNAS: readonly ColumnaConfig[] = [
  {
    agente: "actor",
    nombre: "Actor",
    subtituloVacio:
      "Los alegatos de la parte actora aparecerán aquí en vivo al iniciar el juicio.",
  },
  {
    agente: "juez",
    nombre: "Juez",
    subtituloVacio:
      "El cierre del tribunal y la valoración de las cláusulas aparecerán al concluir el debate.",
    esJuez: true,
  },
  {
    agente: "demandado",
    nombre: "Demandado",
    subtituloVacio:
      "La contestación y defensas de la parte demandada aparecerán aquí en vivo.",
  },
];

function calcularEstadoAgente(
  agente: Agente,
  agenteActivo: Agente | null,
  enCurso: boolean,
  tieneVeredicto: boolean,
  huboError: boolean,
): AgentState {
  if (enCurso && agenteActivo === agente) return "working";
  if (huboError && (agenteActivo === agente || (!agenteActivo && agente === "juez"))) {
    return "error";
  }
  if (tieneVeredicto && agente === "juez") return "done";
  return "idle";
}

function calcularFraseAgente(
  agente: Agente,
  estado: AgentState,
  tieneTexto: boolean,
  enCurso: boolean,
): string {
  if (estado === "working") {
    if (agente === "actor") return "Exponiendo demanda…";
    if (agente === "demandado") return "Exponiendo defensa…";
    return "Valorando el debate…";
  }
  if (estado === "done") return "Veredicto emitido";
  if (estado === "error") return "Intervención interrumpida";
  if (tieneTexto) {
    if (agente === "juez") return "Cierre registrado";
    return "Intervención registrada";
  }
  if (enCurso) {
    return agente === "juez" ? "Escuchando a las partes" : "Esperando turno";
  }
  return agente === "juez" ? "En espera de audiencia" : "En reposo";
}

interface ColumnaAgenteProps {
  config: ColumnaConfig;
  orden: number;
  turnos: string[];
  estado: AgentState;
  frase: string;
  esLadoUsuario: boolean;
  esHablante: boolean;
  enCurso: boolean;
}

function tonoPulsoAgente(esJuez: boolean | undefined, esLadoUsuario: boolean): FxTono {
  if (esJuez) return "attention";
  if (esLadoUsuario) return "savings";
  return "info";
}

const BORDE_ACTIVO: Record<FxTono, string> = {
  savings: "!border-savings-border",
  attention: "!border-attention-border",
  info: "!border-info-border",
  danger: "!border-danger-border",
};

function ColumnaAgente({
  config,
  orden,
  turnos,
  estado,
  frase,
  esLadoUsuario,
  esHablante,
  enCurso,
}: ColumnaAgenteProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const textoCombinado = turnos.join("");
  const tieneTexto = textoCombinado.trim().length > 0;
  const tonoPulso = tonoPulsoAgente(config.esJuez, esLadoUsuario);

  useEffect(() => {
    if (!esHablante || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [esHablante, textoCombinado]);

  return (
    <GlassCard
      variant="glass"
      padding="md"
      animate
      as="article"
      aria-label={`Intervenciones de ${config.nombre}`}
      style={{ animationDelay: `${orden * 50}ms` }}
      className={[
        "relative overflow-hidden flex flex-col gap-3 transition-[border-color,box-shadow] duration-200",
        config.esJuez
          ? "lg:min-h-[380px] border-borde-fuerte"
          : "lg:my-4 lg:min-h-[320px]",
        esHablante ? BORDE_ACTIVO[tonoPulso] : "",
        estado === "done" && config.esJuez ? "!border-savings-border" : "",
      ].join(" ")}
    >
      <FxPulso activo={esHablante} tono={tonoPulso} intensidad={0.72} />

      {/* Cabecera de la columna */}
      <div className="relative z-[1] flex items-start justify-between gap-2 pb-2.5 border-b border-borde">
        <AgentPresence
          state={estado}
          size="md"
          name={config.nombre}
          phrase={frase}
          className="min-w-0"
        />

        <div className="flex items-center gap-1.5 shrink-0">
          {config.esJuez && (
            <span className="label px-1.5 py-0.5 rounded-[3px] bg-surface-muted border border-borde">
              Tribunal
            </span>
          )}
          {esLadoUsuario && <Pill tone="savings">Tu lado</Pill>}
        </div>
      </div>

      {/* Cuerpo sólido (máx. 2 niveles de vidrio: superficie sólida dentro de GlassCard) */}
      <div
        ref={scrollRef}
        className={[
          "relative z-[1] flex-1 rounded-kt-sm bg-surface border border-borde px-3.5 py-3 overflow-y-auto",
          config.esJuez
            ? "min-h-[210px] max-h-[360px]"
            : "min-h-[175px] max-h-[310px]",
        ].join(" ")}
      >
        {tieneTexto ? (
          <div className="flex flex-col gap-3">
            {turnos.map((texto, idx) => {
              const esUltimo = idx === turnos.length - 1;
              return (
                <div
                  key={idx}
                  className={
                    idx > 0 ? "pt-2.5 border-t border-borde/70" : undefined
                  }
                >
                  {turnos.length > 1 && (
                    <span className="label block mb-1">
                      Ronda {String(idx + 1).padStart(2, "0")}
                    </span>
                  )}
                  <p className="m-0 text-kt-base text-texto leading-relaxed whitespace-pre-wrap break-words">
                    {texto}
                    {esHablante && esUltimo && (
                      <span
                        className="kt-juicio-cursor"
                        aria-hidden="true"
                      />
                    )}
                  </p>
                </div>
              );
            })}
          </div>
        ) : esHablante ? (
          <p className="m-0 text-kt-sm text-secundario leading-relaxed">
            Iniciando intervención
            <span className="kt-juicio-cursor" aria-hidden="true" />
          </p>
        ) : enCurso ? (
          <div className="flex flex-col gap-2.5 py-1" aria-label="Esperando turno">
            <Skeleton height={12} width="92%" rounded="sm" />
            <Skeleton height={12} width="84%" rounded="sm" />
            <Skeleton height={12} width="68%" rounded="sm" />
            <Skeleton height={12} width="76%" rounded="sm" />
          </div>
        ) : (
          <p className="m-0 text-kt-sm text-muted leading-relaxed">
            {config.subtituloVacio}
          </p>
        )}
      </div>

      {/* Pie discreto con conteo de turnos si ya participó */}
      {tieneTexto && (
        <div className="relative z-[1] flex items-center justify-between text-[11px] font-mono text-muted">
          <span>
            {turnos.length === 1
              ? "1 intervención"
              : `${turnos.length} intervenciones`}
          </span>
          {esHablante && (
            <span className="text-savings-text font-medium">EN VIVO</span>
          )}
        </div>
      )}
    </GlassCard>
  );
}

export function SalaJuicio({
  transcripcion,
  agenteActivo,
  ladoUsuario,
  enCurso,
  tieneVeredicto,
  huboError,
}: SalaJuicioProps) {
  return (
    <section aria-labelledby="sala-titulo" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="label">SALA DE AUDIENCIA</span>
          <h2
            id="sala-titulo"
            className="m-0 text-kt-lg font-semibold tracking-[-0.02em] text-texto"
          >
            Debate en vivo
          </h2>
        </div>

        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
          {enCurso
            ? "Streaming local en curso"
            : tieneVeredicto
              ? "Audiencia concluida"
              : "Sala lista"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.14fr_1fr] lg:items-stretch">
        {COLUMNAS.map((col, idx) => {
          const turnos = transcripcion[col.agente];
          const tieneTexto = turnos.some((t) => t.trim().length > 0);
          const estado = calcularEstadoAgente(
            col.agente,
            agenteActivo,
            enCurso,
            tieneVeredicto,
            huboError,
          );
          const frase = calcularFraseAgente(
            col.agente,
            estado,
            tieneTexto,
            enCurso,
          );
          const esLadoUsuario =
            !col.esJuez && col.agente === ladoUsuario;
          const esHablante = enCurso && agenteActivo === col.agente;

          return (
            <ColumnaAgente
              key={col.agente}
              config={col}
              orden={idx}
              turnos={turnos}
              estado={estado}
              frase={frase}
              esLadoUsuario={esLadoUsuario}
              esHablante={esHablante}
              enCurso={enCurso}
            />
          );
        })}
      </div>
    </section>
  );
}
