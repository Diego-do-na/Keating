import { useEffect, useState } from "react";
import type { Ataque, Clausula, DefensaOut } from "../../api/types";
import { FxEscaneo } from "../../fx";
import { ListaFundamentos } from "../fundamentos";
import {
  AgentPresence,
  AnimatedNumber,
  Aviso,
  Button,
  Pill,
  RiesgoPill,
  SidePanel,
  StreamingText,
  useReducedMotion,
} from "../ui";

export type ResultadoDefensa = DefensaOut & { defensa: string };

export interface PanelDefensaProps {
  ataque: Ataque | null;
  clausula?: Clausula;
  resultado?: ResultadoDefensa;
  perdida: boolean;
  onClose: () => void;
  onDefender: (n: number, defensa: string) => Promise<void>;
}

export function PanelDefensa({ ataque, clausula, resultado, perdida, onClose, onDefender }: PanelDefensaProps) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [ancho, setAncho] = useState(0);
  const [replicaReciente, setReplicaReciente] = useState(false);
  const reducido = useReducedMotion();

  const n = ataque?.n;
  useEffect(() => {
    setTexto(resultado?.defensa ?? "");
    setError("");
    setCopiado(false);
    setEnviando(false);
    setReplicaReciente(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  // Barra animada: arranca en 0 y crece suavemente al puntaje.
  useEffect(() => {
    if (!resultado) {
      setAncho(0);
      return;
    }
    const objetivo = Math.max(0, Math.min(100, resultado.puntaje));
    if (reducido) {
      setAncho(objetivo);
      return;
    }
    setAncho(0);
    let innerId = 0;
    const outerId = requestAnimationFrame(() => {
      innerId = requestAnimationFrame(() => setAncho(objetivo));
    });
    return () => {
      cancelAnimationFrame(outerId);
      cancelAnimationFrame(innerId);
    };
  }, [resultado, n, reducido]);

  async function defender() {
    if (!ataque) return;
    setEnviando(true);
    setError("");
    setReplicaReciente(true);
    try {
      await onDefender(ataque.n, texto.trim());
    } catch {
      setReplicaReciente(false);
      setError("No se envió ninguna calificación ni se perdió tu texto. Revisa la conexión con el modelo local e inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  async function copiar() {
    if (!resultado) return;
    try {
      await navigator.clipboard.writeText(resultado.redaccion_sugerida);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setError("No se pudo copiar. Selecciona el texto y cópialo manualmente.");
    }
  }

  return (
    <SidePanel
      open={ataque !== null}
      onClose={onClose}
      title={clausula?.titulo ?? (ataque ? `Cláusula ${ataque.n}` : "")}
      eyebrow={
        ataque ? (
          <span className="font-mono">
            CL. {String(ataque.n).padStart(2, "0")}
          </span>
        ) : undefined
      }
      badge={ataque ? (perdida ? <Pill tone="danger">PERDIDA</Pill> : <RiesgoPill riesgo={ataque.riesgo} />) : undefined}
    >
      {ataque && (
        <div className="flex flex-col gap-5">
          <section>
            <span className="label">Texto de la cláusula</span>
            <p className="mt-1.5 text-kt-base text-secundario leading-relaxed">{clausula?.texto}</p>
          </section>

          <section className="flex flex-col gap-2">
            <AgentPresence state="idle" size="sm" name="Contraparte" phrase="Ataca esta cláusula" />
            <div className="rounded-kt bg-surface border border-borde px-4 py-3 text-kt-base text-texto leading-relaxed">
              <StreamingText
                key={ataque.n}
                text={ataque.ataque}
                active={!resultado}
                charsPerSec={145}
              />
            </div>
            {ataque.fundamentos && ataque.fundamentos.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-1">
                <span className="label">Fundamentos del ataque</span>
                <ListaFundamentos fundamentos={ataque.fundamentos} />
              </div>
            )}
          </section>

          {ataque.costo_posible && (
            <section className="rounded-kt bg-danger-soft border border-danger-border px-4 py-3">
              <span className="label">Costo posible</span>
              <div className="font-mono text-kt-lg font-semibold text-danger-text mt-1">{ataque.costo_posible}</div>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <label htmlFor="defensa" className="label">Tu defensa</label>
            <textarea
              id="defensa"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              disabled={enviando || !!resultado}
              rows={5}
              placeholder="Explica cómo defenderías esta cláusula…"
              className="w-full p-3 rounded-kt-sm bg-surface border border-borde-fuerte text-kt-base text-texto placeholder:text-muted resize-y transition-colors hover:border-savings-border focus:border-savings disabled:opacity-60 disabled:cursor-not-allowed"
            />
            {!resultado && (
              <Button
                variant="primario"
                className="!text-inverso self-start"
                loading={enviando}
                disabled={enviando || texto.trim().length === 0}
                disabledReason="Escribe tu defensa primero"
                onClick={defender}
              >
                Defender cláusula
              </Button>
            )}
            {enviando && (
              <div className="relative overflow-hidden rounded-kt border border-borde bg-surface px-3.5 py-2.5">
                <FxEscaneo activo={enviando} tono="savings" opacidad={0.45} />
                <AgentPresence
                  state="working"
                  size="sm"
                  name="Contraparte"
                  phrase="Evaluando tu defensa…"
                  className="relative z-[1]"
                />
              </div>
            )}
            {error && (
              <Aviso
                tipo="error"
                titulo="No se pudo calificar tu defensa"
                detalle={error}
                onClose={() => setError("")}
              />
            )}
          </section>

          {resultado && (
            <section className="flex flex-col gap-4 kt-in">
              <div className="flex flex-col gap-2">
                <AgentPresence state="done" size="sm" name="Contraparte" phrase="Réplica" />
                <div className="rounded-kt bg-surface border border-borde px-4 py-3 text-kt-base text-texto leading-relaxed">
                  <StreamingText
                    text={resultado.replica}
                    active={replicaReciente}
                    charsPerSec={130}
                  />
                </div>
                {resultado.fundamentos && resultado.fundamentos.length > 0 && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <span className="label">Fundamentos de la réplica</span>
                    <ListaFundamentos fundamentos={resultado.fundamentos} />
                  </div>
                )}
              </div>

              <div>
                <span className="label">Puntaje de tu defensa</span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="figure">
                    <AnimatedNumber
                      key={`${ataque.n}-${resultado.puntaje}`}
                      value={resultado.puntaje}
                      duration={700}
                    />
                  </span>
                  <span className="text-muted text-kt-sm font-mono">/ 100</span>
                </div>
                <div
                  className="mt-2 h-2 rounded-full bg-surface border border-borde overflow-hidden"
                  role="progressbar"
                  aria-valuenow={resultado.puntaje}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Puntaje de la defensa"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ease-out ${perdida ? "bg-danger" : "bg-savings"}`}
                    style={{ width: `${ancho}%` }}
                  />
                </div>
              </div>

              {perdida ? (
                <Aviso tipo="error" titulo="Cláusula perdida" detalle="Tu defensa no alcanzó 60 puntos. Esta cláusula llegará al juicio como punto débil." />
              ) : (
                <Aviso tipo="éxito" titulo="Cláusula defendida" detalle="Tu defensa superó los 60 puntos." />
              )}

              <div>
                <span className="label">Redacción sugerida</span>
                <p className="mt-1.5 rounded-kt bg-surface border border-borde px-4 py-3 text-kt-base text-texto leading-relaxed">{resultado.redaccion_sugerida}</p>
                <Button variant="secundario" size="sm" className="mt-2" onClick={copiar}>
                  {copiado ? "Copiado" : "Copiar redacción"}
                </Button>
              </div>
            </section>
          )}
        </div>
      )}
    </SidePanel>
  );
}
