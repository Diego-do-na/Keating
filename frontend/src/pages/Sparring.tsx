import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { Ataque, InformeIn } from "../api/types";
import { FxEscaneo, usePausarWebgpu } from "../fx";
import { AgentPresence, AnimatedNumber, Aviso, Button, GlassCard, Kpi, Skeleton } from "../components/ui";
import { ResumenFundamentos, unirFundamentos } from "../components/fundamentos";
import {
  BotonExportarInforme,
  EstadoExportarInforme,
  construirDefensasInforme,
  guardarDefensasContrato,
  limpiarSesionInforme,
  obtenerDefensasContrato,
  obtenerJuicioContrato,
  useExportarInforme,
} from "../components/informe";
import { PanelDefensa, TablaAtaques, type ResultadoDefensa } from "../components/sparring";
import { registrarAtaques, registrarDefensa } from "../expedientes";
import type { PaginaProps } from "./Upload";

import { VisorContrato } from "../components/sparring/VisorContrato";
type Carga = "trabajando" | "listo" | "error";

const PASOS_SPARRING = [
  "Leyendo cláusulas del contrato en local",
  "Identificando riesgos y trampas contra tu rol",
  "Validando fundamentos legales aplicables",
] as const;

function horaActual(): string {
  return new Date().toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function Sparring({
  sesion,
  setSesion,
  ir,
  onAbrirExpediente,
}: PaginaProps) {
  const contrato = sesion.contrato;
  const claveActiva = sesion.expedienteId ?? contrato?.id ?? null;
  const [ataques, setAtaques] = useState<Ataque[]>(() => sesion.ataques ?? []);
  const [recientes, setRecientes] = useState<number[]>([]);
  const [carga, setCarga] = useState<Carga>(() => (sesion.ataques?.length ? "listo" : "trabajando"));
  const [resultados, setResultados] = useState<Record<number, ResultadoDefensa>>(() =>
    contrato ? obtenerDefensasContrato(contrato.id) : {},
  );
  const [abierto, setAbierto] = useState<number | null>(null);
  const [horaCompletado, setHoraCompletado] = useState<string | null>(null);
  const [avisoExitoCerrado, setAvisoExitoCerrado] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  const sesionRef = useRef(sesion);
  sesionRef.current = sesion;
  const contratoCargado = useRef<string | null>(null);
  const acumulados = useRef<Ataque[]>([]);

  usePausarWebgpu(Boolean(contrato && carga === "trabajando"));

  const cargar = useCallback((forzar = false) => {
    if (!contrato || !claveActiva) return;
    const guardados = sesionRef.current.ataques ?? [];
    const cambioExpediente =
      contratoCargado.current !== null && contratoCargado.current !== claveActiva;
    if (!forzar && guardados.length > 0 && !cambioExpediente) {
      contratoCargado.current = claveActiva;
      acumulados.current = [...guardados];
      setAtaques([...guardados]);
      setResultados(obtenerDefensasContrato(contrato.id));
      setCarga("listo");
      return;
    }
    if (!forzar && guardados.length > 0 && cambioExpediente) {
      contratoCargado.current = claveActiva;
      acumulados.current = [...guardados];
      setAtaques([...guardados]);
      setRecientes([]);
      setResultados(obtenerDefensasContrato(contrato.id));
      setAbierto(null);
      setHoraCompletado(null);
      setAvisoExitoCerrado(false);
      setCarga("listo");
      return;
    }
    contratoCargado.current = claveActiva;
    acumulados.current = [];
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setAtaques([]);
    setRecientes([]);
    setResultados({});
    limpiarSesionInforme(contrato.id);
    setHoraCompletado(null);
    setAvisoExitoCerrado(false);
    setSesion((s) => ({ ...s, ataques: [], defendidas: [], perdidas: [] }));
    setCarga("trabajando");
    const rol = sesionRef.current.rol;
    const expIdAlIniciar = sesionRef.current.expedienteId;
    api
      .ataques(contrato.id, rol, (a) => {
        if (c.signal.aborted) return;
        if (acumulados.current.some((x) => x.n === a.n)) return;
        acumulados.current.push(a);
        const sig = [...acumulados.current];
        setAtaques(sig);
        setRecientes((prev) => (prev.includes(a.n) ? prev : [...prev, a.n]));
        setSesion((s) => ({ ...s, ataques: sig }));
      }, c.signal)
      .then(() => {
        if (c.signal.aborted) return;
        setCarga("listo");
        if (expIdAlIniciar && acumulados.current.length > 0) {
          void registrarAtaques(expIdAlIniciar, [...acumulados.current]).catch(() => {});
        }
      })
      .catch(() => { if (!c.signal.aborted) setCarga("error"); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveActiva, contrato?.id, sesion.rol]);

  useEffect(() => {
    cargar();
    return () => ctrl.current?.abort();
  }, [cargar]);

  async function defender(n: number, defensa: string) {
    if (!contrato) return;
    const r = await api.defensa(contrato.id, n, defensa);
    const expId = sesionRef.current.expedienteId;
    if (expId) {
      void registrarDefensa(expId, { n, defensa, resultado: r }).catch(() => {});
    }
    setResultados((prev) => {
      const siguientes = { ...prev, [n]: { ...r, defensa } };
      guardarDefensasContrato(contrato.id, siguientes);
      return siguientes;
    });
    const siguientesDefendidas = Array.from(new Set([...(sesionRef.current.defendidas ?? []), n]));
    if (ataques.length > 0 && siguientesDefendidas.length >= ataques.length) {
      setHoraCompletado(horaActual());
      setAvisoExitoCerrado(false);
    }
    setSesion((s) => {
      const defendidas = Array.from(new Set([...(s.defendidas ?? []), n]));
      const resto = s.perdidas.filter((x) => x !== n);
      return { ...s, defendidas, perdidas: r.puntaje < 60 ? [...resto, n] : resto };
    });
  }

  const informe = useExportarInforme((): InformeIn | null => {
    if (!contrato) return null;
    const juicioGuardado = obtenerJuicioContrato(contrato.id);
    return {
      id: contrato.id,
      rol_usuario: sesion.rol.trim() || "Parte del contrato",
      ataques,
      defensas: construirDefensasInforme(resultados),
      escenario: juicioGuardado.escenario,
      veredicto: juicioGuardado.veredicto,
    };
  }, contrato?.id ?? null);

  if (!contrato) {
    return (
      <section aria-labelledby="sparring-titulo-pagina" className="flex flex-col gap-6">
        <header className="flex flex-col gap-1 pb-4 border-b border-linea">
          <span className="text-[12.5px] font-medium text-oro">Simulación · Sparring</span>
          <h1
            id="sparring-titulo-pagina"
            className="m-0 font-serif text-[30px] sm:text-[34px] font-semibold tracking-[-0.015em] text-tinta leading-tight"
          >
            Contraparte fantasma
          </h1>
          <p className="m-0 text-kt-base text-tinta-suave">
            Pon a prueba cada cláusula frente a la contraparte antes de sentarte a negociar.
          </p>
        </header>

        <GlassCard
          variant="glass"
          padding="lg"
          animate
          className="border-t-2 border-t-oro flex flex-col items-center text-center gap-5 py-10"
        >
          <AgentPresence
            state="idle"
            size="lg"
            name="Contraparte"
            phrase="En reposo · sin contrato cargado"
          />

          <div className="flex flex-col gap-1.5 max-w-[520px]">
            <h2 className="m-0 font-serif text-[23px] font-semibold text-tinta">
              Sube un contrato para comenzar el sparring
            </h2>
            <p className="m-0 text-kt-base text-tinta-suave leading-relaxed">
              La Contraparte necesita tus cláusulas para detectar trampas, calcular riesgos y retar tus argumentos de negociación.
            </p>
          </div>

          <div className="w-full max-w-[460px] rounded-kt border border-dashed border-oro/65 bg-marfil/65 px-5 py-5 flex flex-col items-center gap-3.5">
            <p className="m-0 text-kt-sm text-tinta-suave">
              Carga tu PDF o prueba con el contrato de ejemplo desde{" "}
              <strong className="font-medium text-tinta">Contrato</strong>.
            </p>
            <Button
              variant="primario"
              size="lg"
              onClick={() => ir("upload")}
            >
              Subir contrato
            </Button>
          </div>

          <div className="inline-flex items-center gap-2 text-[12px] text-tinta-suave">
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
              className="shrink-0 text-oro"
            >
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 1 1 8 0v4" />
            </svg>
            <span>
              Secreto profesional: el análisis corre por completo en tu computadora con el motor local.
            </span>
          </div>
        </GlassCard>
      </section>
    );
  }

  const defendidas = sesion.defendidas ?? [];
  const puntajes = Object.values(resultados).map((r) => r.puntaje);
  const promedio = puntajes.length ? Math.round(puntajes.reduce((a, b) => a + b, 0) / puntajes.length) : null;
  const ataqueAbierto = ataques.find((a) => a.n === abierto) ?? null;
  const trabajando = carga === "trabajando";
  const pasoSparring = ataques.length === 0 ? 1 : 2;
  const fundamentosSparring = unirFundamentos(
    ...ataques.map((a) => a.fundamentos),
    ...Object.values(resultados).map((r) => r.fundamentos),
  );
  const conteoAlto = ataques.filter((a) => a.riesgo === "alto").length;
  const conteoMedio = ataques.filter((a) => a.riesgo === "medio").length;
  const conteoBajo = ataques.filter((a) => a.riesgo === "bajo").length;
  const tieneVeredictoGuardado = obtenerJuicioContrato(contrato.id).veredicto !== null;

  return (
    <section aria-labelledby="sparring-titulo-pagina" className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-linea">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[12.5px] font-medium text-oro">Simulación · Sparring</span>
          <h1
            id="sparring-titulo-pagina"
            className="m-0 font-serif text-[30px] sm:text-[34px] font-semibold tracking-[-0.015em] text-tinta leading-tight"
          >
            Contraparte fantasma
          </h1>
          <p className="m-0 text-tinta-suave text-kt-base">
            La Contraparte objeta tu contrato; defiende cada cláusula y guarda las redacciones sugeridas.
          </p>
          <ResumenFundamentos fundamentos={fundamentosSparring} className="mt-1" />
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {sesion.expedienteId && onAbrirExpediente && (
            <Button
              variant="fantasma"
              size="sm"
              onClick={() => onAbrirExpediente(sesion.expedienteId!)}
            >
              ← Ver expediente
            </Button>
          )}
          <Button
            variant="primario"
            className="shrink-0"
            disabled={trabajando || ataques.length === 0}
            disabledReason="Espera a que lleguen los ataques"
            onClick={() => ir("juicio")}
          >
            Llevar a juicio
          </Button>
        </div>
      </header>

      {contrato && <VisorContrato contrato={contrato} ataques={ataques} />}

      {/* Estado Éxito: todas las cláusulas defendidas */}
      {carga === "listo" &&
        ataques.length > 0 &&
        defendidas.length === ataques.length &&
        !avisoExitoCerrado && (
          <Aviso
            tipo="exito"
            titulo="Defendiste todas las cláusulas atacadas"
            detalle={
              <span>
                {sesion.perdidas.length > 0
                  ? `Perdiste ${sesion.perdidas.length} ${sesion.perdidas.length === 1 ? "cláusula" : "cláusulas"}; llegarán al juzgado como punto vulnerable.`
                  : "Ninguna cláusula se perdió en el sparring."}{" "}
                {horaCompletado && (
                  <>
                    Cerrado a las <span className="font-mono">{horaCompletado}</span> ·{" "}
                  </>
                )}
                Folio <span className="font-mono text-oro">{sesion.folio ?? contrato.id}</span>.
              </span>
            }
            onClose={() => setAvisoExitoCerrado(true)}
          />
        )}

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Kpi
          className="kt-in"
          style={{ animationDelay: "0ms" }}
          label="Ataques recibidos"
          figure={<AnimatedNumber value={ataques.length} duration={450} />}
          sub={trabajando ? "Llegando…" : "Cláusulas objetadas"}
        />
        <Kpi
          className="kt-in"
          style={{ animationDelay: "50ms" }}
          label="Defendidas"
          figure={`${defendidas.length} de ${ataques.length}`}
          sub={`${sesion.perdidas.length} perdidas`}
        />
        <Kpi
          hero
          className="kt-in"
          style={{ animationDelay: "100ms" }}
          label="Puntaje promedio"
          figure={promedio === null ? "—" : <AnimatedNumber value={promedio} duration={650} />}
          sub={promedio === null ? "Aún sin defensas" : "Sobre 100"}
        />
      </div>

      {/* Estado Trabajando */}
      {trabajando && (
        <GlassCard
          padding="md"
          animate
          aria-busy="true"
          className="relative overflow-hidden flex flex-col gap-4"
        >
          <FxEscaneo activo={trabajando} tono="danger" opacidad={0.65} />
          <div className="relative z-[1] flex flex-wrap items-center justify-between gap-3">
            <AgentPresence
              state="working"
              size={ataques.length === 0 ? "lg" : "md"}
              name="Contraparte"
              phrase={
                ataques.length > 0
                  ? "Analizando más cláusulas débiles…"
                  : "Revisando cláusulas débiles…"
              }
            />
            <span className="text-[12.5px] font-medium text-tinta-suave">
              {ataques.length > 0
                ? `${ataques.length} ${ataques.length === 1 ? "objeción detectada" : "objeciones detectadas"}`
                : "Analizando cláusulas"}
            </span>
          </div>

          <ol className="relative z-[1] m-0 p-0 list-none grid grid-cols-1 gap-2 md:grid-cols-3">
            {PASOS_SPARRING.map((paso, idx) => {
              const hecho = idx < pasoSparring;
              const actual = idx === pasoSparring;
              return (
                <li
                  key={paso}
                  className={
                    actual
                      ? "flex items-center gap-2 rounded-kt-sm bg-marfil border border-oro/60 px-3 py-2 text-kt-sm text-tinta font-medium"
                      : hecho
                        ? "flex items-center gap-2 rounded-kt-sm bg-papel border border-linea px-3 py-2 text-kt-sm text-tinta-suave"
                        : "flex items-center gap-2 rounded-kt-sm bg-marfil/40 border border-linea/60 px-3 py-2 text-kt-sm text-tinta-suave/70"
                  }
                >
                  {hecho ? (
                    <span
                      aria-hidden="true"
                      className="font-mono text-[12px] font-semibold text-riesgo-bajo shrink-0"
                    >
                      ✓
                    </span>
                  ) : actual ? (
                    <AgentPresence
                      state="working"
                      size="sm"
                      name=""
                      phrase=""
                      role="presentation"
                      aria-hidden="true"
                      className="gap-0 [&>span:last-child]:hidden"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full border border-linea shrink-0"
                    />
                  )}
                  <span className="truncate">{paso}</span>
                </li>
              );
            })}
          </ol>
        </GlassCard>
      )}

      {/* Estado Error */}
      {carga === "error" && (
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
            name="Contraparte"
            phrase="Se detuvo al analizar el contrato"
          />

          <div className="rounded-kt bg-riesgo-alto/8 border border-riesgo-alto/30 px-4 py-3.5 flex flex-col gap-1.5">
            <h2 className="m-0 font-serif text-[20px] font-semibold text-riesgo-alto">
              No se pudieron generar los ataques
            </h2>
            <p className="m-0 text-kt-base text-tinta leading-relaxed">
              No hubo respuesta completa del motor local al revisar las cláusulas.
            </p>
            <p className="m-0 text-kt-sm text-tinta-suave">
              No se modificó tu contrato ni se envió información fuera de esta computadora. Verifica que el motor local esté activo y vuelve a intentarlo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="primario"
              size="md"
              onClick={() => cargar(true)}
            >
              Reintentar
            </Button>
            <Button
              variant="secundario"
              size="md"
              onClick={() => ir("upload")}
            >
              Volver al contrato
            </Button>
          </div>
        </GlassCard>
      )}

      {carga === "listo" && ataques.length === 0 && (
        <GlassCard
          variant="glass"
          padding="lg"
          animate
          className="flex flex-col gap-4 items-start"
        >
          <AgentPresence
            state="done"
            size="md"
            name="Contraparte"
            phrase="Revisión concluida sin hallazgos críticos"
          />
          <p className="m-0 text-kt-base text-tinta-suave">
            La Contraparte no encontró cláusulas débiles en este contrato. Puedes volver a analizarlo o pasar directo al juzgado simulado.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="primario"
              size="md"
              onClick={() => ir("juicio")}
            >
              Llevar a juicio
            </Button>
            <BotonExportarInforme
              onClick={() => void informe.exportar()}
              cargando={informe.fase === "cargando"}
              variant="secundario"
              size="md"
            />
            <Button
              variant="secundario"
              size="md"
              onClick={() => cargar(true)}
            >
              Volver a analizar
            </Button>
          </div>
          <EstadoExportarInforme estado={informe} dentroDeVidrio className="w-full" />
        </GlassCard>
      )}

      {ataques.length > 0 ? (
        <TablaAtaques
          ataques={ataques}
          clausulas={contrato.clausulas}
          perdidas={sesion.perdidas}
          defendidas={defendidas}
          recientes={recientes}
          onAbrir={setAbierto}
        />
      ) : trabajando ? (
        <GlassCard
          variant="glass"
          padding="md"
          className="flex flex-col gap-3"
          aria-hidden="true"
        >
          <div className="flex items-center gap-4 pb-1">
            <Skeleton width={56} height={12} rounded="sm" />
            <Skeleton width="28%" height={12} rounded="sm" />
            <Skeleton width={76} height={12} rounded="sm" />
            <Skeleton width="18%" height={12} rounded="sm" className="ml-auto" />
          </div>
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="flex items-center gap-4 py-2.5 border-t border-linea"
            >
              <Skeleton width={56} height={16} rounded="sm" />
              <div className="flex-1 flex flex-col gap-1.5">
                <Skeleton width="38%" height={14} rounded="sm" />
                <Skeleton width="76%" height={12} rounded="sm" />
              </div>
              <Skeleton width={72} height={22} rounded="sm" />
              <Skeleton width={92} height={16} rounded="sm" />
            </div>
          ))}
        </GlassCard>
      ) : null}

      {carga === "listo" && ataques.length > 0 && (
        <GlassCard
          variant="glass"
          padding="md"
          animate
          as="section"
          aria-labelledby="sparring-resumen-final"
          className="border-t-2 border-t-oro flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[12px] font-medium text-oro">Resumen de la sesión</span>
              <h2
                id="sparring-resumen-final"
                className="m-0 font-serif text-[21px] font-semibold text-tinta"
              >
                {defendidas.length === ataques.length
                  ? "Sparring concluido · informe listo para exportar"
                  : defendidas.length > 0
                    ? "Resumen de tu avance en sparring"
                    : "Revisión de riesgos lista"}
              </h2>
              <p className="m-0 text-kt-sm text-tinta-suave">
                <span className="font-mono text-riesgo-alto">{conteoAlto} alto</span>
                {" · "}
                <span className="font-mono text-riesgo-medio">{conteoMedio} medio</span>
                {" · "}
                <span className="font-mono text-riesgo-bajo">{conteoBajo} bajo</span>
                {" · "}
                <span className="font-mono text-tinta">
                  {defendidas.length}/{ataques.length}
                </span>{" "}
                defendidas
                {promedio !== null && (
                  <>
                    {" · "}Promedio{" "}
                    <span className="font-mono text-tinta">{promedio}/100</span>
                  </>
                )}
                {tieneVeredictoGuardado && " · Incluye sentencia del juzgado"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <BotonExportarInforme
                onClick={() => void informe.exportar()}
                cargando={informe.fase === "cargando"}
                variant="secundario"
                size="md"
              />
              <Button
                variant="primario"
                size="md"
                onClick={() => ir("juicio")}
              >
                Llevar a juicio
              </Button>
            </div>
          </div>

          <EstadoExportarInforme estado={informe} dentroDeVidrio />
        </GlassCard>
      )}

      <PanelDefensa
        ataque={ataqueAbierto}
        clausula={contrato.clausulas.find((c) => c.n === abierto)}
        resultado={abierto !== null ? resultados[abierto] : undefined}
        perdida={abierto !== null && sesion.perdidas.includes(abierto)}
        onClose={() => setAbierto(null)}
        onDefender={defender}
      />
    </section>
  );
}
