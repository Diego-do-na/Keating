import { useEffect, useState } from "react";
import type { Ataque, Clausula, DefensaOut } from "../../api/types";
import { FxEscaneo, usePausarWebgpu } from "../../fx";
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

  usePausarWebgpu(enviando);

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
      setError("No se envió ninguna calificación ni se perdió tu texto. Verifica que el motor local esté activo e inténtalo de nuevo.");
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
            Cl. {String(ataque.n).padStart(2, "0")}
          </span>
        ) : undefined
      }
      badge={ataque ? (perdida ? <Pill tone="danger">Perdida</Pill> : <RiesgoPill riesgo={ataque.riesgo} />) : undefined}
    >
      {ataque && (
        <div className="flex flex-col gap-5">
          <section>
            <span className="text-[12.5px] font-medium text-tinta-suave">Texto de la cláusula</span>
            <p className="mt-1.5 mb-0 pl-3.5 border-l-2 border-oro/65 text-kt-base text-tinta-suave leading-relaxed">
              {clausula?.texto}
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <AgentPresence state="idle" size="sm" name="Contraparte" phrase="Objeta esta cláusula" />
            <div className="rounded-kt bg-marfil/70 border border-linea px-4 py-3.5 text-kt-base text-tinta leading-relaxed">
              <StreamingText
                key={ataque.n}
                text={ataque.ataque}
                active={!resultado}
                charsPerSec={145}
              />
            </div>
            {ataque.fundamentos && ataque.fundamentos.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-1">
                <span className="text-[12px] font-medium text-tinta-suave">Fundamentos del ataque</span>
                <ListaFundamentos fundamentos={ataque.fundamentos} />
              </div>
            )}
          </section>

          {ataque.costo_posible && (
            <section className="rounded-kt bg-riesgo-alto/8 border border-riesgo-alto/30 px-4 py-3">
              <span className="text-[12px] font-medium text-riesgo-alto">Impacto económico posible</span>
              <div className="font-mono text-[17px] font-medium text-riesgo-alto mt-1">
                {ataque.costo_posible}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <label htmlFor="defensa" className="text-[12.5px] font-medium text-tinta">
              Tu defensa
            </label>
            <textarea
              id="defensa"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              disabled={enviando || !!resultado}
              rows={5}
              placeholder="Expón los argumentos con los que defenderías esta cláusula…"
              className="w-full p-3.5 rounded-kt-sm bg-papel border border-linea text-kt-base text-tinta placeholder:text-tinta-suave/70 resize-y transition-colors hover:border-oro/65 focus:border-oro disabled:opacity-60 disabled:cursor-not-allowed"
            />
            {!resultado && (
              <Button
                variant="primario"
                className="self-start"
                loading={enviando}
                disabled={enviando || texto.trim().length === 0}
                disabledReason="Escribe tu defensa primero"
                onClick={defender}
              >
                Defender cláusula
              </Button>
            )}
            {enviando && (
              <div className="relative overflow-hidden rounded-kt border border-linea bg-marfil/70 px-3.5 py-2.5">
                <FxEscaneo activo={enviando} tono="attention" opacidad={0.65} />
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
            <section className="flex flex-col gap-4 kt-in pt-3 border-t border-linea">
              <div className="flex flex-col gap-2">
                <AgentPresence state="done" size="sm" name="Contraparte" phrase="Réplica" />
                <div className="rounded-kt bg-marfil/70 border border-linea px-4 py-3.5 text-kt-base text-tinta leading-relaxed">
                  <StreamingText
                    text={resultado.replica}
                    active={replicaReciente}
                    charsPerSec={130}
                  />
                </div>
                {resultado.fundamentos && resultado.fundamentos.length > 0 && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <span className="text-[12px] font-medium text-tinta-suave">Fundamentos de la réplica</span>
                    <ListaFundamentos fundamentos={resultado.fundamentos} />
                  </div>
                )}
              </div>

              <div>
                <span className="text-[12.5px] font-medium text-tinta-suave">Puntaje de tu defensa</span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="figure">
                    <AnimatedNumber
                      key={`${ataque.n}-${resultado.puntaje}`}
                      value={resultado.puntaje}
                      duration={700}
                    />
                  </span>
                  <span className="text-tinta-suave text-kt-sm font-mono">/ 100</span>
                </div>
                <div
                  className="mt-2 h-2 rounded-full bg-marfil border border-linea overflow-hidden"
                  role="progressbar"
                  aria-valuenow={resultado.puntaje}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Puntaje de la defensa"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ease-out ${perdida ? "bg-riesgo-alto" : "bg-riesgo-bajo"}`}
                    style={{ width: `${ancho}%` }}
                  />
                </div>
              </div>

              {perdida ? (
                <Aviso tipo="error" titulo="Cláusula perdida" detalle="Tu defensa no alcanzó 60 puntos. Esta cláusula llegará al juzgado como punto vulnerable." />
              ) : (
                <Aviso tipo="éxito" titulo="Cláusula defendida" detalle="Tu defensa superó los 60 puntos." />
              )}

              <div>
                <span className="text-[12.5px] font-medium text-tinta-suave">Redacción sugerida</span>
                <p className="mt-1.5 mb-0 rounded-kt bg-marfil/70 border border-linea border-l-2 border-l-oro px-4 py-3.5 text-kt-base text-tinta leading-relaxed">
                  {resultado.redaccion_sugerida}
                </p>
                <Button variant="secundario" size="sm" className="mt-2.5" onClick={copiar}>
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
