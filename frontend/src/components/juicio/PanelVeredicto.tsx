import { useEffect, useState } from "react";
import type { Contrato, Fundamento, InformeIn, Veredicto } from "../../api/types";
import { ListaFundamentos, unirFundamentos } from "../fundamentos";
import {
  BotonExportarInforme,
  EstadoExportarInforme,
  useExportarInforme,
} from "../informe";
import {
  AgentPresence,
  AnimatedNumber,
  Button,
  GlassCard,
  Kpi,
  Pill,
  Skeleton,
  useReducedMotion,
} from "../ui";
import {
  buscarClausula,
  formatoClausulaId,
  type LadoProcesal,
} from "./helpers";

export interface PanelVeredictoProps {
  veredicto: Veredicto | null;
  contrato: Contrato;
  rolUsuario: string;
  ladoUsuario: LadoProcesal;
  cargando: boolean;
  fundamentosAdicionales?: Fundamento[];
  construirInforme?: () => InformeIn | null;
  onNuevoJuicio: () => void;
  onVolverSparring: () => void;
}

export function PanelVeredicto({
  veredicto,
  contrato,
  rolUsuario,
  ladoUsuario,
  cargando,
  fundamentosAdicionales,
  construirInforme,
  onNuevoJuicio,
  onVolverSparring,
}: PanelVeredictoProps) {
  const [animado, setAnimado] = useState(false);
  const [clausulaActiva, setClausulaActiva] = useState<number | null>(null);
  const reducido = useReducedMotion();
  const informe = useExportarInforme(
    () => (construirInforme ? construirInforme() : null),
    veredicto ? contrato.id : `${contrato.id}:sin-veredicto`,
  );

  useEffect(() => {
    if (!veredicto) {
      setAnimado(false);
      setClausulaActiva(null);
      return;
    }
    if (reducido) {
      setAnimado(true);
      return;
    }
    setAnimado(false);
    let innerFrame = 0;
    const outerFrame = window.requestAnimationFrame(() => {
      innerFrame = window.requestAnimationFrame(() => setAnimado(true));
    });
    return () => {
      window.cancelAnimationFrame(outerFrame);
      window.cancelAnimationFrame(innerFrame);
    };
  }, [veredicto, reducido]);

  if (!veredicto && !cargando) return null;

  if (cargando && !veredicto) {
    return (
      <section
        aria-label="Esperando veredicto del juez"
        className="flex flex-col gap-3"
      >
        <div className="flex flex-col gap-0.5">
          <span className="label">VEREDICTO</span>
          <h2 className="m-0 text-kt-lg font-semibold tracking-[-0.02em] text-texto">
            Esperando fallo del tribunal
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(260px,330px)_1fr]">
          <GlassCard variant="glass" padding="md" className="flex flex-col gap-3">
            <Skeleton height={11} width="60%" rounded="sm" />
            <Skeleton height={38} width="45%" rounded="sm" />
            <Skeleton height={12} width="80%" rounded="sm" />
          </GlassCard>
          <GlassCard variant="glass" padding="md" className="flex flex-col gap-3">
            <Skeleton height={11} width="35%" rounded="sm" />
            <Skeleton height={14} width="95%" rounded="sm" />
            <Skeleton height={14} width="82%" rounded="sm" />
            <Skeleton height={18} width="100%" rounded="sm" />
          </GlassCard>
        </div>
      </section>
    );
  }

  if (!veredicto) return null;

  const probActor = Math.max(0, Math.min(100, Math.round(veredicto.prob_actor)));
  const probDemandado = Math.max(
    0,
    Math.min(100, Math.round(veredicto.prob_demandado)),
  );
  const total = probActor + probDemandado || 100;
  const anchoActor = animado ? (probActor / total) * 100 : 0;
  const anchoDemandado = animado ? (probDemandado / total) * 100 : 0;

  const probUsuario = ladoUsuario === "actor" ? probActor : probDemandado;
  const probContraparte = ladoUsuario === "actor" ? probDemandado : probActor;
  const nombreLadoUsuario = ladoUsuario === "actor" ? "Actor" : "Demandado";
  const rolLimpio = rolUsuario.trim();

  const clausulasDecisivas = Array.from(new Set(veredicto.clausulas_decisivas));
  const clausulaDetalle =
    clausulaActiva !== null ? buscarClausula(contrato, clausulaActiva) : undefined;
  const fundamentos = unirFundamentos(
    veredicto.fundamentos,
    fundamentosAdicionales,
  );

  return (
    <section
      aria-labelledby="veredicto-titulo"
      className="flex flex-col gap-4 kt-in"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="label">VEREDICTO DEL TRIBUNAL</span>
          <h2
            id="veredicto-titulo"
            className="m-0 text-kt-lg font-semibold tracking-[-0.02em] text-texto"
          >
            Pronóstico de resolución
          </h2>
        </div>

        <AgentPresence
          state="done"
          size="sm"
          name="Juez"
          phrase="Deliberación concluida"
        />
      </div>

      {/* Fila superior: KPI Hero (probabilidad del usuario) + Resumen del juez */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(260px,340px)_1fr]">
        <Kpi
          hero
          label={`Probabilidad de ganar · ${nombreLadoUsuario}`}
          figure={<AnimatedNumber value={probUsuario} suffix="%" duration={800} />}
          sub={
            <div className="flex flex-col gap-2">
              <span>
                {rolLimpio ? `Tu rol: ${rolLimpio} · ` : ""}
                Contraparte:{" "}
                <span className="font-mono font-medium">
                  <AnimatedNumber value={probContraparte} suffix="%" duration={800} />
                </span>
              </span>
              <div
                aria-hidden="true"
                className="h-1.5 w-full rounded-full bg-on-dark/20 overflow-hidden"
              >
                <div
                  className="kt-juicio-bar-segment h-full rounded-full bg-on-dark"
                  style={{ width: `${animado ? probUsuario : 0}%` }}
                />
              </div>
            </div>
          }
        />

        <GlassCard
          variant="glass"
          padding="lg"
          className="flex flex-col justify-between gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <span className="label">RESUMEN DEL JUEZ</span>
            <p className="m-0 text-kt-base text-texto leading-relaxed">
              {veredicto.resumen.trim() ||
                "El tribunal concluyó el debate ponderando las cláusulas citadas y los argumentos expuestos por ambas partes."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2.5 border-t border-borde font-mono text-[11px] text-muted">
            <span>
              {veredicto.argumentos_debiles.length}{" "}
              {veredicto.argumentos_debiles.length === 1
                ? "argumento débil"
                : "argumentos débiles"}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {clausulasDecisivas.length}{" "}
              {clausulasDecisivas.length === 1
                ? "cláusula decisiva"
                : "cláusulas decisivas"}
            </span>
            {fundamentos.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {fundamentos.length}{" "}
                  {fundamentos.length === 1 ? "fundamento" : "fundamentos"}
                </span>
              </>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Barra dividida Actor vs Demandado animada */}
      <GlassCard
        variant="glass"
        padding="md"
        animate
        style={{ animationDelay: "50ms" }}
        className="flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                ladoUsuario === "actor" ? "bg-savings" : "bg-info"
              }`}
            />
            <span className="font-mono text-[12px] font-medium text-texto">
              ACTOR · <AnimatedNumber value={probActor} suffix="%" duration={800} />
            </span>
            {ladoUsuario === "actor" && <Pill tone="savings">Tú</Pill>}
          </div>

          <div className="flex items-center gap-2">
            {ladoUsuario === "demandado" && <Pill tone="savings">Tú</Pill>}
            <span className="font-mono text-[12px] font-medium text-texto">
              <AnimatedNumber value={probDemandado} suffix="%" duration={800} /> · DEMANDADO
            </span>
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                ladoUsuario === "demandado" ? "bg-savings" : "bg-info"
              }`}
            />
          </div>
        </div>

        <div
          role="img"
          aria-label={`Distribución de probabilidad: Actor ${probActor} por ciento, Demandado ${probDemandado} por ciento`}
          className="h-3.5 w-full rounded-full overflow-hidden bg-surface-muted border border-borde flex"
        >
          <div
            className={`kt-juicio-bar-segment h-full ${
              ladoUsuario === "actor" ? "bg-savings" : "bg-info"
            }`}
            style={{ width: `${anchoActor}%` }}
          />
          <div
            className={`kt-juicio-bar-segment h-full border-l border-bg ${
              ladoUsuario === "demandado" ? "bg-savings" : "bg-info"
            }`}
            style={{ width: `${anchoDemandado}%` }}
          />
        </div>
      </GlassCard>

      {/* Detalle: Argumentos débiles + Cláusulas decisivas */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Lista de argumentos débiles con Pill attention */}
        <GlassCard variant="glass" padding="md" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="label">ARGUMENTOS DÉBILES</span>
            <span className="font-mono text-[11px] text-muted">
              {veredicto.argumentos_debiles.length}
            </span>
          </div>

          {veredicto.argumentos_debiles.length > 0 ? (
            <ul className="m-0 p-0 list-none flex flex-col gap-2">
              {veredicto.argumentos_debiles.map((arg, idx) => (
                <li
                  key={`${idx}-${arg.slice(0, 20)}`}
                  style={{ animationDelay: `${Math.min(idx, 10) * 50}ms` }}
                  className="kt-in flex items-start gap-2.5 rounded-kt-sm bg-surface border border-borde px-3.5 py-2.5"
                >
                  <Pill tone="attention" className="mt-0.5 shrink-0">
                    DÉBIL
                  </Pill>
                  <span className="text-kt-sm text-texto leading-relaxed">
                    {arg}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 rounded-kt-sm bg-surface border border-borde px-3.5 py-3 text-kt-sm text-secundario">
              El juez no reportó argumentos débiles puntuales en este veredicto.
            </p>
          )}
        </GlassCard>

        {/* Chips de cláusulas decisivas con su título desde sesion.contrato */}
        <GlassCard variant="glass" padding="md" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="label">CLÁUSULAS DECISIVAS</span>
            <span className="font-mono text-[11px] text-muted">
              {clausulasDecisivas.length}
            </span>
          </div>

          {clausulasDecisivas.length > 0 ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {clausulasDecisivas.map((n, idx) => {
                  const cl = buscarClausula(contrato, n);
                  const seleccionada = clausulaActiva === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        setClausulaActiva((prev) => (prev === n ? null : n))
                      }
                      aria-pressed={seleccionada}
                      style={{ animationDelay: `${Math.min(idx, 10) * 50}ms` }}
                      className={[
                        "kt-in inline-flex items-center gap-2 rounded-kt-sm border px-3 py-2 text-left transition-colors",
                        seleccionada
                          ? "bg-savings-soft border-savings-border text-texto"
                          : "bg-surface border-borde text-texto hover:border-savings-border hover:bg-savings-soft/50",
                      ].join(" ")}
                    >
                      <span className="font-mono text-[11px] font-semibold text-savings-text shrink-0">
                        {formatoClausulaId(n)}
                      </span>
                      <span className="text-kt-sm font-medium text-texto truncate max-w-[240px]">
                        {cl?.titulo ?? `Cláusula ${n}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {clausulaDetalle ? (
                <div className="rounded-kt-sm bg-surface border border-borde px-3.5 py-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-savings-text">
                      {formatoClausulaId(clausulaDetalle.n)} ·{" "}
                      {clausulaDetalle.titulo}
                    </span>
                    <button
                      type="button"
                      onClick={() => setClausulaActiva(null)}
                      className="border-0 bg-transparent p-0 font-mono text-[11px] text-muted hover:text-texto"
                    >
                      Ocultar
                    </button>
                  </div>
                  <p className="m-0 text-kt-sm text-secundario leading-relaxed">
                    {clausulaDetalle.texto}
                  </p>
                </div>
              ) : (
                <p className="m-0 text-[12px] text-muted">
                  Haz clic en cualquier cláusula decisiva para revisar su texto
                  original del contrato.
                </p>
              )}
            </div>
          ) : (
            <p className="m-0 rounded-kt-sm bg-surface border border-borde px-3.5 py-3 text-kt-sm text-secundario">
              El veredicto no destacó cláusulas individuales específicas.
            </p>
          )}
        </GlassCard>
      </div>

      {/* Sección de fundamentos legales */}
      <GlassCard
        variant="glass"
        padding="md"
        animate
        style={{ animationDelay: "100ms" }}
        as="section"
        aria-labelledby="veredicto-fundamentos-titulo"
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span id="veredicto-fundamentos-titulo" className="label">
            Fundamentos
          </span>
          <span className="font-mono text-[11px] text-muted">
            {fundamentos.length}
          </span>
        </div>

        {fundamentos.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <ListaFundamentos fundamentos={fundamentos} />
            <p className="m-0 text-[12px] text-muted">
              Haz clic en cualquier cita para consultar el extracto y la fuente
              oficial.
            </p>
          </div>
        ) : (
          <p className="m-0 rounded-kt-sm bg-surface border border-borde px-3.5 py-3 text-kt-sm text-secundario">
            No se registraron fundamentos normativos específicos en este
            veredicto.
          </p>
        )}
      </GlassCard>

      {/* Estado de exportación del informe */}
      {construirInforme && <EstadoExportarInforme estado={informe} />}

      {/* Acciones de cierre */}
      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        <Button variant="secundario" size="md" onClick={onVolverSparring}>
          Volver al sparring
        </Button>
        <Button
          variant={construirInforme ? "secundario" : "primario"}
          size="md"
          onClick={onNuevoJuicio}
          className={construirInforme ? undefined : "!text-inverso"}
        >
          Nuevo juicio
        </Button>
        {construirInforme && (
          <BotonExportarInforme
            onClick={() => void informe.exportar()}
            cargando={informe.fase === "cargando"}
            variant="primario"
            size="md"
          />
        )}
      </div>
    </section>
  );
}
