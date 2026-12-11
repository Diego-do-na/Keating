import { useEffect, useRef, type CSSProperties } from "react";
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

interface BancaConfig {
  agente: Agente;
  nombre: string;
  cargo: string;
  subtituloVacio: string;
  esJuez?: boolean;
}

const BANCA_JUEZ: BancaConfig = {
  agente: "juez",
  nombre: "Juez",
  cargo: "Estrado del tribunal",
  subtituloVacio:
    "El cierre del tribunal y la valoración de las cláusulas aparecerán en vivo al concluir los alegatos.",
  esJuez: true,
};

const BANCAS_PARTES: readonly BancaConfig[] = [
  {
    agente: "actor",
    nombre: "Actor",
    cargo: "Parte actora",
    subtituloVacio:
      "Los alegatos de la parte actora aparecerán aquí en vivo al iniciar la audiencia.",
  },
  {
    agente: "demandado",
    nombre: "Demandado",
    cargo: "Parte demandada",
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
    return "Deliberando y valorando el debate…";
  }
  if (estado === "done") return "Sentencia emitida";
  if (estado === "error") return "Intervención interrumpida";
  if (tieneTexto) {
    if (agente === "juez") return "Valoración registrada";
    return "Intervención registrada";
  }
  if (enCurso) {
    return agente === "juez" ? "Escuchando a las partes" : "En espera de turno";
  }
  return agente === "juez" ? "En espera de audiencia" : "En reposo";
}

function tonoPulsoAgente(esJuez: boolean | undefined, esLadoUsuario: boolean): FxTono {
  if (esJuez) return "attention";
  if (esLadoUsuario) return "savings";
  return "info";
}

const HALO_VAR: Record<FxTono, string> = {
  attention: "var(--color-oro)",
  savings: "var(--color-riesgo-bajo)",
  info: "var(--color-azul-tinta)",
  danger: "var(--color-riesgo-alto)",
};

const BORDE_ACTIVO: Record<FxTono, string> = {
  attention: "!border-oro",
  savings: "!border-riesgo-bajo",
  info: "!border-azul-tinta",
  danger: "!border-riesgo-alto",
};

interface BancaAgenteProps {
  config: BancaConfig;
  orden: number;
  turnos: string[];
  estado: AgentState;
  frase: string;
  esLadoUsuario: boolean;
  esHablante: boolean;
  enCurso: boolean;
}

function BancaAgente({
  config,
  orden,
  turnos,
  estado,
  frase,
  esLadoUsuario,
  esHablante,
  enCurso,
}: BancaAgenteProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const textoCombinado = turnos.join("");
  const tieneTexto = textoCombinado.trim().length > 0;
  const tonoPulso = tonoPulsoAgente(config.esJuez, esLadoUsuario);

  useEffect(() => {
    if (!esHablante || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [esHablante, textoCombinado]);

  const estiloTarjeta: CSSProperties = {
    animationDelay: `${orden * 50}ms`,
    ...(esHablante ? { ["--halo-color" as string]: HALO_VAR[tonoPulso] } : {}),
  };

  return (
    <GlassCard
      variant="glass"
      padding="md"
      animate
      as="article"
      aria-label={`Intervenciones de ${config.nombre}`}
      data-hablando={esHablante ? "true" : undefined}
      style={estiloTarjeta}
      className={[
        "relative overflow-hidden flex flex-col gap-3.5 transition-[border-color,box-shadow] duration-200",
        config.esJuez ? "border-t-2 border-t-oro" : "",
        esHablante ? `kt-halo-activo ${BORDE_ACTIVO[tonoPulso]}` : "",
        estado === "done" && config.esJuez ? "!border-riesgo-bajo/60" : "",
      ].join(" ")}
    >
      <FxPulso activo={esHablante} tono={tonoPulso} intensidad={0.68} />

      {/* Cabecera de la banca / estrado */}
      <div className="relative z-[1] flex items-start justify-between gap-3 pb-3 border-b border-linea">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            {config.esJuez && (
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="text-oro shrink-0"
              >
                <path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z" />
              </svg>
            )}
            <span className="text-[12px] font-medium text-oro">{config.cargo}</span>
          </div>
          <AgentPresence
            state={estado}
            size="md"
            name={config.nombre}
            phrase={frase}
            className="min-w-0"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {esHablante && <Pill tone="attention">En uso de la voz</Pill>}
          {esLadoUsuario && <Pill tone="savings">Tu lado</Pill>}
        </div>
      </div>

      {/* Hoja de transcripción en vivo */}
      <div
        ref={scrollRef}
        className={[
          "relative z-[1] flex-1 rounded-kt-sm bg-marfil/60 border border-linea px-4 py-3.5 overflow-y-auto",
          config.esJuez
            ? "min-h-[150px] max-h-[280px]"
            : "min-h-[190px] max-h-[320px]",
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
                    idx > 0 ? "pt-3 border-t border-linea" : undefined
                  }
                >
                  {turnos.length > 1 && (
                    <span className="text-[12px] font-medium text-oro block mb-1">
                      Ronda {idx + 1}
                    </span>
                  )}
                  <p className="m-0 text-kt-base text-tinta leading-relaxed whitespace-pre-wrap break-words">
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
          <p className="m-0 text-kt-sm text-tinta-suave leading-relaxed">
            Iniciando intervención
            <span className="kt-juicio-cursor" aria-hidden="true" />
          </p>
        ) : enCurso ? (
          <div className="flex flex-col gap-2.5 py-1" aria-label="Esperando turno">
            <Skeleton height={12} width="90%" rounded="sm" />
            <Skeleton height={12} width="82%" rounded="sm" />
            <Skeleton height={12} width="66%" rounded="sm" />
          </div>
        ) : (
          <p className="m-0 text-kt-sm text-tinta-suave/80 leading-relaxed">
            {config.subtituloVacio}
          </p>
        )}
      </div>

      {/* Pie discreto con conteo de intervenciones */}
      {tieneTexto && (
        <div className="relative z-[1] flex items-center justify-between text-[12px] text-tinta-suave">
          <span className="font-mono text-[11.5px]">
            {turnos.length === 1
              ? "1 intervención"
              : `${turnos.length} intervenciones`}
          </span>
          {esHablante && (
            <span className="text-oro font-medium">Transcribiendo en vivo</span>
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
  const turnosJuez = transcripcion.juez;
  const tieneTextoJuez = turnosJuez.some((t) => t.trim().length > 0);
  const estadoJuez = calcularEstadoAgente(
    "juez",
    agenteActivo,
    enCurso,
    tieneVeredicto,
    huboError,
  );
  const fraseJuez = calcularFraseAgente("juez", estadoJuez, tieneTextoJuez, enCurso);
  const juezHablando = enCurso && agenteActivo === "juez";

  return (
    <section aria-labelledby="sala-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-[12px] font-medium text-oro">Sala de audiencia</span>
          <h2
            id="sala-titulo"
            className="m-0 font-serif text-[23px] font-semibold tracking-[-0.01em] text-tinta"
          >
            Debate en vivo
          </h2>
        </div>

        <span className="text-[12.5px] text-tinta-suave">
          {enCurso
            ? "Audiencia en curso en modo local"
            : tieneVeredicto
              ? "Audiencia concluida"
              : "Sala lista para abrir audiencia"}
        </span>
      </div>

      {/* Jerarquía de juzgado: Juez arriba al centro en estrado, Actor y Demandado a los lados */}
      <div className="flex flex-col">
        <div className="w-full max-w-[760px] mx-auto">
          <BancaAgente
            config={BANCA_JUEZ}
            orden={0}
            turnos={turnosJuez}
            estado={estadoJuez}
            frase={fraseJuez}
            esLadoUsuario={false}
            esHablante={juezHablando}
            enCurso={enCurso}
          />
        </div>

        <div className="kt-estrado-divisor hidden lg:flex" aria-hidden="true" />
        <div className="h-4 lg:hidden" aria-hidden="true" />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-stretch">
          {BANCAS_PARTES.map((col, idx) => {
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
            const esLadoUsuario = col.agente === ladoUsuario;
            const esHablante = enCurso && agenteActivo === col.agente;

            return (
              <BancaAgente
                key={col.agente}
                config={col}
                orden={idx + 1}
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
      </div>
    </section>
  );
}
