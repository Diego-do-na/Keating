import { useEffect, useMemo, useState } from "react";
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

function fechaSentenciaMx(): string {
  return new Date().toLocaleDateString("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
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
  const fechaEmision = useMemo(() => fechaSentenciaMx(), [veredicto]);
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
        aria-label="Esperando sentencia del tribunal"
        className="flex flex-col gap-3"
      >
        <div className="flex flex-col gap-0.5">
          <span className="text-[12px] font-medium text-oro">Sentencia</span>
          <h2 className="m-0 font-serif text-[23px] font-semibold text-tinta">
            Esperando resolución del tribunal
          </h2>
        </div>

        <GlassCard variant="glass" padding="lg" className="border-t-2 border-t-oro flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-linea">
            <Skeleton height={24} width={160} rounded="sm" />
            <Skeleton height={14} width={180} rounded="sm" />
          </div>
          <Skeleton height={14} width="92%" rounded="sm" />
          <Skeleton height={14} width="78%" rounded="sm" />
          <Skeleton height={18} width="100%" rounded="sm" />
        </GlassCard>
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
      aria-labelledby="sentencia-titulo"
      className="flex flex-col gap-5 kt-sentencia-enter"
    >
      {/* Hoja de papel de la SENTENCIA */}
      <article className="hoja-sentencia px-6 py-7 sm:px-9 sm:py-9 flex flex-col gap-7">
        {/* Membrete: título SENTENCIA + folio y fecha */}
        <header className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-linea">
          <div className="flex flex-col gap-1">
            <span className="text-[12.5px] font-medium text-oro">
              Resolución simulada · Tribunal de preparación
            </span>
            <h2
              id="sentencia-titulo"
              className="m-0 font-serif text-[32px] sm:text-[36px] font-semibold tracking-[0.04em] text-tinta leading-none"
            >
              SENTENCIA
            </h2>
            <p className="m-0 mt-1 text-kt-sm text-tinta-suave">
              {contrato.titulo}
            </p>
          </div>

          <dl className="m-0 flex flex-col sm:items-end gap-1 text-[12.5px] text-tinta-suave">
            <div className="flex items-center gap-2">
              <dt className="text-tinta-suave">Folio</dt>
              <dd className="m-0 font-mono font-medium text-oro">
                {contrato.id}
              </dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="text-tinta-suave">Fecha</dt>
              <dd className="m-0 text-tinta">{fechaEmision}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="text-tinta-suave">Posición</dt>
              <dd className="m-0 text-tinta font-medium">
                {rolLimpio ? `${rolLimpio} (${nombreLadoUsuario})` : nombreLadoUsuario}
              </dd>
            </div>
          </dl>
        </header>

        {/* Bloque principal: Se resuelve + barra de probabilidad con conteo */}
        <section aria-labelledby="sentencia-se-resuelve" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id="sentencia-se-resuelve"
              className="m-0 font-serif text-[23px] font-semibold text-tinta"
            >
              Se resuelve
            </h3>
            <AgentPresence
              state="done"
              size="sm"
              name="Juez"
              phrase="Deliberación concluida"
            />
          </div>

          <div className="rounded-kt border border-linea bg-papel/70 px-5 py-4 flex flex-col gap-1">
            <span className="text-[12px] font-medium text-oro">Fallo</span>
            <p className="m-0 font-serif text-[22px] font-semibold text-tinta leading-snug">
              {probActor === probDemandado
                ? "Empate técnico: el Juez no se inclina por ninguna de las partes."
                : probActor > probDemandado
                  ? `Gana la parte actora (quien demanda), con ${probActor}% de probabilidad.`
                  : `Gana la parte demandada (quien se defiende), con ${probDemandado}% de probabilidad.`}
            </p>
            <p className="m-0 text-kt-sm text-tinta-suave">
              {probActor > probDemandado === nombreLadoUsuario.toLowerCase().includes("actor")
                ? "El fallo te favorece."
                : probActor === probDemandado
                  ? "El resultado depende de cómo se prueben los hechos."
                  : "El fallo no te favorece: revisa los puntos vulnerables de abajo antes de firmar o litigar."}
            </p>
          </div>

          <blockquote className="m-0 pl-4 border-l-2 border-l-oro text-[15.5px] text-tinta leading-relaxed">
            {veredicto.resumen.trim() ||
              "El tribunal concluyó el debate ponderando las cláusulas citadas y los argumentos expuestos por ambas partes."}
          </blockquote>

          {/* Barra de probabilidad que se llena con conteo */}
          <div className="rounded-kt bg-marfil/70 border border-linea p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-[12.5px] font-medium text-tinta-suave">
                  Probabilidad estimada para tu posición ({nombreLadoUsuario})
                </span>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-[36px] font-medium tracking-[-0.03em] text-tinta leading-none">
                    <AnimatedNumber value={probUsuario} suffix="%" duration={850} />
                  </span>
                  <span className="text-kt-sm text-tinta-suave">
                    frente a{" "}
                    <span className="font-mono font-medium text-tinta">
                      <AnimatedNumber value={probContraparte} suffix="%" duration={850} />
                    </span>{" "}
                    de la contraparte
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[12px] text-tinta-suave">
                <span>
                  <span className="font-mono font-medium text-tinta">{veredicto.argumentos_debiles.length}</span>{" "}
                  {veredicto.argumentos_debiles.length === 1 ? "argumento débil" : "argumentos débiles"}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-mono font-medium text-tinta">{clausulasDecisivas.length}</span>{" "}
                  {clausulasDecisivas.length === 1 ? "cláusula decisiva" : "cláusulas decisivas"}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      ladoUsuario === "actor" ? "bg-riesgo-bajo" : "bg-azul-tinta"
                    }`}
                  />
                  <span className="font-medium text-tinta">
                    Actor ·{" "}
                    <span className="font-mono">
                      <AnimatedNumber value={probActor} suffix="%" duration={850} />
                    </span>
                  </span>
                  {ladoUsuario === "actor" && <Pill tone="savings">Tu lado</Pill>}
                </div>

                <div className="flex items-center gap-2">
                  {ladoUsuario === "demandado" && <Pill tone="savings">Tu lado</Pill>}
                  <span className="font-medium text-tinta">
                    <span className="font-mono">
                      <AnimatedNumber value={probDemandado} suffix="%" duration={850} />
                    </span>{" "}
                    · Demandado
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      ladoUsuario === "demandado" ? "bg-riesgo-bajo" : "bg-azul-tinta"
                    }`}
                  />
                </div>
              </div>

              <div
                role="img"
                aria-label={`Distribución de probabilidad: Actor ${probActor} por ciento, Demandado ${probDemandado} por ciento`}
                className="h-3.5 w-full rounded-full overflow-hidden bg-papel border border-linea flex"
              >
                <div
                  className={`kt-juicio-bar-segment h-full ${
                    ladoUsuario === "actor" ? "bg-riesgo-bajo" : "bg-azul-tinta"
                  }`}
                  style={{ width: `${anchoActor}%` }}
                />
                <div
                  className={`kt-juicio-bar-segment h-full border-l border-papel ${
                    ladoUsuario === "demandado" ? "bg-riesgo-bajo" : "bg-azul-tinta"
                  }`}
                  style={{ width: `${anchoDemandado}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Considerandos breves */}
        <section aria-labelledby="sentencia-considerandos" className="flex flex-col gap-5 pt-2 border-t border-linea">
          <h3
            id="sentencia-considerandos"
            className="m-0 font-serif text-[22px] font-semibold text-tinta"
          >
            Considerandos
          </h3>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Considerando I: Argumentos débiles */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="m-0 font-serif text-[17px] font-semibold text-tinta">
                  I. Puntos vulnerables detectados
                </h4>
                <span className="font-mono text-[11.5px] text-tinta-suave">
                  {veredicto.argumentos_debiles.length}
                </span>
              </div>

              {veredicto.argumentos_debiles.length > 0 ? (
                <ul className="m-0 p-0 list-none flex flex-col gap-2">
                  {veredicto.argumentos_debiles.map((arg, idx) => (
                    <li
                      key={`${idx}-${arg.slice(0, 20)}`}
                      style={{ animationDelay: `${Math.min(idx, 10) * 45}ms` }}
                      className="kt-in flex items-start gap-2.5 rounded-kt-sm bg-marfil/60 border border-linea px-3.5 py-2.5"
                    >
                      <Pill tone="attention" className="mt-0.5 shrink-0">
                        Débil
                      </Pill>
                      <span className="text-kt-sm text-tinta leading-relaxed">
                        {arg}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 rounded-kt-sm bg-marfil/60 border border-linea px-3.5 py-3 text-kt-sm text-tinta-suave">
                  El tribunal no reportó argumentos débiles puntuales en esta resolución.
                </p>
              )}
            </div>

            {/* Considerando II: Cláusulas decisivas */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="m-0 font-serif text-[17px] font-semibold text-tinta">
                  II. Cláusulas decisivas del contrato
                </h4>
                <span className="font-mono text-[11.5px] text-tinta-suave">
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
                          style={{ animationDelay: `${Math.min(idx, 10) * 45}ms` }}
                          className={[
                            "kt-in inline-flex items-center gap-2 rounded-kt-sm border px-3 py-2 text-left transition-colors",
                            seleccionada
                              ? "bg-oro/12 border-oro text-tinta"
                              : "bg-marfil/60 border-linea text-tinta hover:border-oro/70",
                          ].join(" ")}
                        >
                          <span className="font-mono text-[11.5px] font-medium text-oro shrink-0">
                            {formatoClausulaId(n)}
                          </span>
                          <span className="text-kt-sm font-medium text-tinta truncate max-w-[230px]">
                            {cl?.titulo ?? `Cláusula ${n}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {clausulaDetalle ? (
                    <div className="rounded-kt-sm bg-marfil/70 border border-linea border-l-2 border-l-oro px-4 py-3 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11.5px] font-medium text-oro">
                          {formatoClausulaId(clausulaDetalle.n)} · {clausulaDetalle.titulo}
                        </span>
                        <button
                          type="button"
                          onClick={() => setClausulaActiva(null)}
                          className="border-0 bg-transparent p-0 text-[12px] text-tinta-suave hover:text-tinta"
                        >
                          Ocultar
                        </button>
                      </div>
                      <p className="m-0 text-kt-sm text-tinta-suave leading-relaxed">
                        {clausulaDetalle.texto}
                      </p>
                    </div>
                  ) : (
                    <p className="m-0 text-[12px] text-tinta-suave">
                      Selecciona una cláusula decisiva para revisar su redacción original.
                    </p>
                  )}
                </div>
              ) : (
                <p className="m-0 rounded-kt-sm bg-marfil/60 border border-linea px-3.5 py-3 text-kt-sm text-tinta-suave">
                  La sentencia no destacó cláusulas individuales específicas.
                </p>
              )}
            </div>
          </div>

          {/* Considerando III: Fundamentos normativos */}
          <div className="flex flex-col gap-2.5 pt-2">
            <div className="flex items-baseline justify-between gap-2">
              <h4
                id="veredicto-fundamentos-titulo"
                className="m-0 font-serif text-[17px] font-semibold text-tinta"
              >
                III. Fundamentos normativos citados
              </h4>
              <span className="font-mono text-[11.5px] text-tinta-suave">
                {fundamentos.length}
              </span>
            </div>

            {fundamentos.length > 0 ? (
              <div className="flex flex-col gap-2">
                <ListaFundamentos fundamentos={fundamentos} />
                <p className="m-0 text-[12px] text-tinta-suave">
                  Haz clic en cualquier cita para consultar el extracto y la fuente oficial.
                </p>
              </div>
            ) : (
              <p className="m-0 rounded-kt-sm bg-marfil/60 border border-linea px-3.5 py-3 text-kt-sm text-tinta-suave">
                No se registraron fundamentos normativos específicos en esta sentencia.
              </p>
            )}
          </div>
        </section>

        {/* Pie formal de la hoja de sentencia */}
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-linea text-[12px] text-tinta-suave">
          <span className="font-serif italic text-[14px]">
            Simulación con fines de preparación. No constituye asesoría legal.
          </span>
          <span className="font-mono text-[11.5px] text-oro">
            Folio {contrato.id} · {fechaEmision}
          </span>
        </footer>
      </article>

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
