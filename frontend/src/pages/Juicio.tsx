import { useCallback, useEffect, useRef, useState } from "react";
import type { Agente, EventoJuicio, Fundamento, InformeIn, Veredicto } from "../api/types";
import { api } from "../api/client";
import { ResumenFundamentos, unirFundamentos } from "../components/fundamentos";
import {
  construirDefensasInforme,
  guardarJuicioContrato,
  obtenerDefensasContrato,
} from "../components/informe";
import { Aviso, Button, Pill } from "../components/ui";
import {
  EstadoErrorJuicio,
  EstadoVacioJuicio,
  PanelVeredicto,
  ProgresoJuicio,
  SalaJuicio,
  TarjetaEscenario,
  crearTranscripcionVacia,
  formatearErrorJuicio,
  horaActual,
  inferirLadoUsuario,
  type LadoProcesal,
  type TranscripcionSala,
} from "../components/juicio";
import "../components/juicio/juicio.css";
import type { PaginaProps } from "./Upload";

type FaseJuicio = "reposo" | "trabajando" | "veredicto" | "error";

interface AvisoVeredicto {
  hora: string;
  folio: string;
}

export default function Juicio({ sesion, ir }: PaginaProps) {
  const contrato = sesion.contrato;
  const rolUsuario = sesion.rol;

  const [escenario, setEscenario] = useState("");
  const [ladoOverride, setLadoOverride] = useState<{
    rol: string;
    lado: LadoProcesal;
  } | null>(null);
  const [fase, setFase] = useState<FaseJuicio>("reposo");
  const [agenteActivo, setAgenteActivo] = useState<Agente | null>(null);
  const [transcripcion, setTranscripcion] = useState<TranscripcionSala>(() =>
    crearTranscripcionVacia(),
  );
  const [veredicto, setVeredicto] = useState<Veredicto | null>(null);
  const [fundamentosTurnos, setFundamentosTurnos] = useState<Fundamento[]>([]);
  const [mensajeError, setMensajeError] = useState("");
  const [avisoExito, setAvisoExito] = useState<AvisoVeredicto | null>(null);

  const solicitudRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const ultimoAgenteRef = useRef<Agente | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const ladoUsuario: LadoProcesal =
    ladoOverride && ladoOverride.rol === rolUsuario
      ? ladoOverride.lado
      : inferirLadoUsuario(rolUsuario);

  const manejarCambiarLado = useCallback(
    (lado: LadoProcesal) => {
      setLadoOverride({ rol: rolUsuario, lado });
    },
    [rolUsuario],
  );

  const cancelarSolicitud = useCallback(() => {
    solicitudRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  // Limpiar streaming si el usuario sale de la pantalla
  useEffect(() => {
    return () => {
      cancelarSolicitud();
    };
  }, [cancelarSolicitud]);

  // Reiniciar la sala si cambia el contrato cargado en sesión
  const contratoId = contrato?.id ?? null;
  useEffect(() => {
    cancelarSolicitud();
    ultimoAgenteRef.current = null;
    setFase("reposo");
    setAgenteActivo(null);
    setTranscripcion(crearTranscripcionVacia());
    setVeredicto(null);
    setFundamentosTurnos([]);
    setMensajeError("");
    setAvisoExito(null);
  }, [contratoId, cancelarSolicitud]);

  const iniciarJuicio = useCallback(async () => {
    const escenarioLimpio = escenario.trim();
    if (!contrato || !escenarioLimpio) return;

    cancelarSolicitud();
    const idActual = ++solicitudRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    ultimoAgenteRef.current = null;

    setFase("trabajando");
    setAgenteActivo(null);
    setTranscripcion(crearTranscripcionVacia());
    setVeredicto(null);
    setFundamentosTurnos([]);
    setMensajeError("");
    setAvisoExito(null);
    guardarJuicioContrato(contrato.id, { escenario: escenarioLimpio, veredicto: null });

    let veredictoRecibido: Veredicto | null = null;

    try {
      await api.juicio(
        {
          id: contrato.id,
          escenario: escenarioLimpio,
          rol_usuario:
            rolUsuario.trim() ||
            (ladoUsuario === "actor" ? "Actor" : "Demandado"),
          clausulas_perdidas: sesion.perdidas,
        },
        (evento: EventoJuicio) => {
          if (solicitudRef.current !== idActual) return;

          if ("token" in evento) {
            const { agente, token } = evento;
            const cambioAgente = ultimoAgenteRef.current !== agente;
            ultimoAgenteRef.current = agente;
            setAgenteActivo(agente);
            setTranscripcion((prev) => {
              const turnos = [...prev[agente]];
              if (cambioAgente || turnos.length === 0) {
                turnos.push(token);
              } else {
                turnos[turnos.length - 1] += token;
              }
              return { ...prev, [agente]: turnos };
            });
            return;
          }

          if (evento.tipo === "turno_validado") {
            const { agente, texto, fundamentos } = evento;
            setTranscripcion((prev) => {
              const turnos = [...prev[agente]];
              if (turnos.length === 0) {
                turnos.push(texto);
              } else {
                turnos[turnos.length - 1] = texto;
              }
              return { ...prev, [agente]: turnos };
            });
            if (fundamentos && fundamentos.length > 0) {
              setFundamentosTurnos((prev) =>
                unirFundamentos(prev, fundamentos),
              );
            }
            return;
          }

          if (evento.tipo === "veredicto") {
            veredictoRecibido = evento;
            setVeredicto(evento);
            setAgenteActivo(null);
            setFase("veredicto");
            setAvisoExito({
              hora: horaActual(),
              folio: contrato.id,
            });
          }
        },
        controller.signal,
      );

      if (solicitudRef.current !== idActual) return;
      abortRef.current = null;

      if (!veredictoRecibido) {
        setFase("error");
        setMensajeError(
          "La audiencia concluyó sin recibir el veredicto estructurado del juez.",
        );
      }
    } catch (err) {
      if (solicitudRef.current !== idActual) return;
      abortRef.current = null;

      if (err instanceof DOMException && err.name === "AbortError") {
        setFase("reposo");
        setAgenteActivo(null);
        return;
      }

      setFase("error");
      setMensajeError(formatearErrorJuicio(err));
    }
  }, [
    cancelarSolicitud,
    contrato,
    escenario,
    ladoUsuario,
    rolUsuario,
    sesion.perdidas,
  ]);

  const detenerSimulacion = useCallback(() => {
    cancelarSolicitud();
    setFase("reposo");
    setAgenteActivo(null);
  }, [cancelarSolicitud]);

  const iniciarNuevoJuicio = useCallback(() => {
    cancelarSolicitud();
    ultimoAgenteRef.current = null;
    setFase("reposo");
    setAgenteActivo(null);
    setTranscripcion(crearTranscripcionVacia());
    setVeredicto(null);
    setFundamentosTurnos([]);
    setMensajeError("");
    setAvisoExito(null);
    if (contrato) {
      guardarJuicioContrato(contrato.id, { escenario: "", veredicto: null });
    }
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 40);
  }, [cancelarSolicitud, contrato]);

  useEffect(() => {
    if (!contrato || !veredicto) return;
    guardarJuicioContrato(contrato.id, {
      escenario: escenario.trim(),
      veredicto: {
        ...veredicto,
        fundamentos: unirFundamentos(veredicto.fundamentos, fundamentosTurnos),
      },
    });
  }, [contrato, escenario, veredicto, fundamentosTurnos]);

  const construirInforme = useCallback((): InformeIn | null => {
    if (!contrato) return null;
    const fundamentosCombinados = veredicto
      ? unirFundamentos(veredicto.fundamentos, fundamentosTurnos)
      : [];
    return {
      id: contrato.id,
      rol_usuario:
        rolUsuario.trim() ||
        (ladoUsuario === "actor" ? "Actor" : "Demandado"),
      ataques: sesion.ataques ?? [],
      defensas: construirDefensasInforme(obtenerDefensasContrato(contrato.id)),
      escenario: escenario.trim(),
      veredicto: veredicto
        ? { ...veredicto, fundamentos: fundamentosCombinados }
        : null,
    };
  }, [
    contrato,
    escenario,
    fundamentosTurnos,
    ladoUsuario,
    rolUsuario,
    sesion.ataques,
    veredicto,
  ]);

  const probUsuarioAviso = veredicto
    ? ladoUsuario === "actor"
      ? Math.round(veredicto.prob_actor)
      : Math.round(veredicto.prob_demandado)
    : null;
  const fundamentosJuicio = unirFundamentos(
    veredicto?.fundamentos,
    fundamentosTurnos,
  );

  return (
    <section
      aria-labelledby="juicio-titulo-pagina"
      className="flex flex-col gap-[22px]"
    >
      {/* Encabezado de página */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="label">JUICIO SIMULADO</span>
          <h1
            id="juicio-titulo-pagina"
            className="m-0 text-kt-xl font-semibold tracking-[-0.025em] text-texto leading-tight"
          >
            {contrato ? "Sala de audiencia en vivo" : "Juicio simulado"}
          </h1>
          <p className="m-0 text-kt-base text-secundario">
            {contrato
              ? "Pon a prueba el contrato ante Actor, Demandado y Juez bajo un escenario concreto de conflicto."
              : "Simula cómo respondería un tribunal ante un incumplimiento real de tu contrato."}
          </p>
          <ResumenFundamentos
            fundamentos={fundamentosJuicio}
            className="mt-0.5"
          />
        </div>

        {contrato && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {rolUsuario.trim() && (
              <Pill tone="savings">Rol: {rolUsuario.trim()}</Pill>
            )}
            <Button
              variant="secundario"
              size="sm"
              onClick={() => ir("sparring")}
            >
              Volver al sparring
            </Button>
          </div>
        )}
      </header>

      {/* Estado Vacío: no hay contrato cargado */}
      {!contrato && <EstadoVacioJuicio onIrContrato={() => ir("upload")} />}

      {/* Contenido con contrato cargado */}
      {contrato && (
        <div className="flex flex-col gap-5">
          {/* Estado Éxito: aviso superior al emitir veredicto */}
          {fase === "veredicto" && avisoExito && probUsuarioAviso !== null && (
            <Aviso
              tipo="exito"
              titulo="Veredicto simulado emitido por el tribunal"
              detalle={
                <span>
                  Probabilidad estimada para{" "}
                  <span className="font-semibold text-texto">
                    {rolUsuario.trim() ||
                      (ladoUsuario === "actor" ? "Actor" : "Demandado")}
                  </span>
                  :{" "}
                  <span className="font-mono font-semibold text-texto">
                    {probUsuarioAviso}%
                  </span>{" "}
                  · Emitido en local a las{" "}
                  <span className="font-mono">{avisoExito.hora}</span> · Folio{" "}
                  <span className="font-mono text-texto">
                    {avisoExito.folio}
                  </span>
                  .
                </span>
              }
              onClose={() => setAvisoExito(null)}
            />
          )}

          {/* Tarjeta del escenario */}
          <TarjetaEscenario
            contrato={contrato}
            rolUsuario={rolUsuario}
            ladoUsuario={ladoUsuario}
            onCambiarLado={manejarCambiarLado}
            escenario={escenario}
            onCambiarEscenario={setEscenario}
            clausulasPerdidas={sesion.perdidas}
            enCurso={fase === "trabajando"}
            onIniciar={() => void iniciarJuicio()}
            onDetener={detenerSimulacion}
            onIrSparring={() => ir("sparring")}
            textareaRef={textareaRef}
          />

          {/* Estado Trabajando: presencia 56px + lista de pasos en vivo */}
          {fase === "trabajando" && (
            <ProgresoJuicio
              agenteActivo={agenteActivo}
              transcripcion={transcripcion}
            />
          )}

          {/* Estado Error (§10) */}
          {fase === "error" && (
            <EstadoErrorJuicio
              mensaje={mensajeError}
              onReintentar={() => void iniciarJuicio()}
              onIrSparring={() => ir("sparring")}
              onEditarEscenario={() => {
                setFase("reposo");
                setMensajeError("");
                window.setTimeout(() => textareaRef.current?.focus(), 40);
              }}
            />
          )}

          {/* Sala de tres columnas: Actor, Juez (centro y más alto), Demandado */}
          <SalaJuicio
            transcripcion={transcripcion}
            agenteActivo={agenteActivo}
            ladoUsuario={ladoUsuario}
            enCurso={fase === "trabajando"}
            tieneVeredicto={fase === "veredicto" && veredicto !== null}
            huboError={fase === "error"}
          />

          {/* Veredicto (o esqueletos mientras se delibera) */}
          <PanelVeredicto
            veredicto={veredicto}
            contrato={contrato}
            rolUsuario={rolUsuario}
            ladoUsuario={ladoUsuario}
            cargando={fase === "trabajando"}
            fundamentosAdicionales={fundamentosTurnos}
            construirInforme={construirInforme}
            onNuevoJuicio={iniciarNuevoJuicio}
            onVolverSparring={() => ir("sparring")}
          />
        </div>
      )}
    </section>
  );
}
