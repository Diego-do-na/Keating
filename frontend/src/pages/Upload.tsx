import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Pantalla, Sesion } from "../App";
import { api } from "../api/client";
import { AgentPresence, AnimatedNumber, Aviso, Button, GlassCard, Kpi } from "../components/ui";
import { limpiarSesionInforme } from "../components/informe";
import {
  EstadoError,
  EstadoTrabajando,
  PASOS_LECTURA,
  ROL_EJEMPLO_SUGERIDO,
  SelectorRol,
  TablaClausulas,
  ZonaCarga,
  formatearErrorCarga,
  obtenerArchivoEjemplo,
  validarArchivoContrato,
} from "../components/contrato";
import {
  crearExpediente,
  guardarExpediente,
  obtenerExpediente,
} from "../expedientes";

export interface PaginaProps {
  sesion: Sesion;
  setSesion: Dispatch<SetStateAction<Sesion>>;
  ir: (p: Pantalla) => void;
  onAbrirExpediente?: (id: string) => void;
}

type EstadoCarga = "reposo" | "trabajando" | "error";

type UltimoIntento =
  | { tipo: "archivo"; archivo: File }
  | { tipo: "ejemplo" };

interface AvisoExito {
  nombreArchivo: string;
  clausulas: number;
  folio: string;
  hora: string;
  esEjemplo: boolean;
}

function horaActual(): string {
  return new Date().toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function Upload({
  sesion,
  setSesion,
  ir,
  onAbrirExpediente,
}: PaginaProps) {
  const [estadoCarga, setEstadoCarga] = useState<EstadoCarga>("reposo");
  const [pasoActual, setPasoActual] = useState(0);
  const [nombreEnProceso, setNombreEnProceso] = useState("");
  const [mensajeError, setMensajeError] = useState("");
  const [ultimoIntento, setUltimoIntento] = useState<UltimoIntento | null>(null);
  const [avisoExito, setAvisoExito] = useState<AvisoExito | null>(null);

  const reemplazoInputRef = useRef<HTMLInputElement>(null);
  const solicitudRef = useRef(0);
  const intervaloRef = useRef<number | null>(null);

  const detenerPasos = useCallback(() => {
    if (intervaloRef.current !== null) {
      window.clearInterval(intervaloRef.current);
      intervaloRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      solicitudRef.current += 1;
      detenerPasos();
    };
  }, [detenerPasos]);

  const sesionRef = useRef(sesion);
  sesionRef.current = sesion;

  const actualizarRol = useCallback(
    (rol: string) => {
      setSesion((prev) => ({ ...prev, rol }));
      const expId = sesionRef.current.expedienteId;
      if (expId) {
        void obtenerExpediente(expId)
          .then((exp) => (exp ? guardarExpediente({ ...exp, rol }) : undefined))
          .catch(() => {});
      }
    },
    [setSesion],
  );

  const procesarArchivo = useCallback(
    async (
      archivo: File,
      opciones?: { esEjemplo?: boolean; intento?: UltimoIntento },
    ) => {
      const esEjemplo = opciones?.esEjemplo ?? false;
      const intento: UltimoIntento = opciones?.intento ?? {
        tipo: "archivo",
        archivo,
      };
      setUltimoIntento(intento);
      setNombreEnProceso(archivo.name);
      setAvisoExito(null);

      const errorValidacion = validarArchivoContrato(archivo);
      if (errorValidacion) {
        detenerPasos();
        setMensajeError(errorValidacion);
        setEstadoCarga("error");
        return;
      }

      const idActual = ++solicitudRef.current;
      setEstadoCarga("trabajando");
      setPasoActual(0);
      setMensajeError("");
      detenerPasos();

      intervaloRef.current = window.setInterval(() => {
        setPasoActual((prev) =>
          prev < PASOS_LECTURA.length - 1 ? prev + 1 : prev,
        );
      }, 220);

      try {
        const contrato = await api.subirContrato(archivo);
        if (solicitudRef.current !== idActual) return;

        detenerPasos();
        setPasoActual(PASOS_LECTURA.length);
        limpiarSesionInforme();

        const rolFinal = sesionRef.current.rol.trim()
          ? sesionRef.current.rol
          : esEjemplo
            ? ROL_EJEMPLO_SUGERIDO
            : "";

        let expedienteId: string | null = null;
        let folio: string | null = null;
        try {
          const exp = await crearExpediente(
            contrato,
            rolFinal || "Parte del contrato",
          );
          if (solicitudRef.current !== idActual) return;
          expedienteId = exp.id;
          folio = exp.folio;
        } catch {
          /* si IndexedDB falla, continuamos en memoria */
        }

        setSesion({
          expedienteId,
          folio,
          contrato,
          rol: rolFinal,
          perdidas: [],
          ataques: [],
          defendidas: [],
        });

        setAvisoExito({
          nombreArchivo: archivo.name,
          clausulas: contrato.clausulas.length,
          folio: folio ?? contrato.id,
          hora: horaActual(),
          esEjemplo,
        });
        setEstadoCarga("reposo");
      } catch (err) {
        if (solicitudRef.current !== idActual) return;
        detenerPasos();
        setMensajeError(formatearErrorCarga(err));
        setEstadoCarga("error");
      }
    },
    [detenerPasos, setSesion],
  );

  const manejarProbarEjemplo = useCallback(async () => {
    setUltimoIntento({ tipo: "ejemplo" });
    setNombreEnProceso("arrendamiento_local.pdf");
    setAvisoExito(null);
    setEstadoCarga("trabajando");
    setPasoActual(0);

    try {
      const { archivo } = await obtenerArchivoEjemplo();
      await procesarArchivo(archivo, {
        esEjemplo: true,
        intento: { tipo: "ejemplo" },
      });
    } catch (err) {
      detenerPasos();
      setMensajeError(formatearErrorCarga(err));
      setEstadoCarga("error");
    }
  }, [detenerPasos, procesarArchivo]);

  const manejarReintentar = useCallback(() => {
    if (!ultimoIntento) {
      setEstadoCarga("reposo");
      return;
    }
    if (ultimoIntento.tipo === "ejemplo") {
      void manejarProbarEjemplo();
    } else {
      void procesarArchivo(ultimoIntento.archivo, { intento: ultimoIntento });
    }
  }, [manejarProbarEjemplo, procesarArchivo, ultimoIntento]);

  const abrirSelectorReemplazo = () => {
    reemplazoInputRef.current?.click();
  };

  const contrato = sesion.contrato;
  const rolLimpio = sesion.rol.trim();
  const mostrandoDatos = estadoCarga === "reposo" && contrato !== null;

  return (
    <section
      aria-labelledby="contrato-titulo-pagina"
      className="flex flex-col gap-6"
    >
      <input
        ref={reemplazoInputRef}
        type="file"
        accept=".pdf,.txt,application/pdf,text/plain"
        className="sr-only"
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          if (archivo) void procesarArchivo(archivo);
          e.target.value = "";
        }}
      />

      {/* Encabezado editorial de página */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-linea">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[12.5px] font-medium text-oro">Simulación · Contrato</span>
          <h1
            id="contrato-titulo-pagina"
            className="m-0 font-serif text-[30px] sm:text-[34px] font-semibold tracking-[-0.015em] text-tinta leading-tight"
          >
            {mostrandoDatos ? contrato.titulo : "Prepara tu contrato"}
          </h1>
          <p className="m-0 text-kt-base text-tinta-suave">
            {mostrandoDatos
              ? "Revisa las cláusulas detectadas, confirma tu rol y entra al sparring cuando estés listo."
              : "Sube tu documento en PDF o texto, define tu rol y revisa cada cláusula antes de negociar."}
          </p>
        </div>

        {mostrandoDatos && (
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
              variant="secundario"
              size="sm"
              onClick={abrirSelectorReemplazo}
            >
              Cambiar contrato
            </Button>
          </div>
        )}
      </header>

      {/* Estado Éxito */}
      {mostrandoDatos && avisoExito && (
        <Aviso
          tipo="exito"
          titulo={
            avisoExito.esEjemplo
              ? "Contrato de ejemplo cargado y dividido en cláusulas"
              : "Contrato cargado y dividido en cláusulas"
          }
          detalle={
            <span>
              Se procesó{" "}
              <span className="font-mono text-tinta">
                {avisoExito.nombreArchivo}
              </span>{" "}
              con{" "}
              <span className="font-mono font-medium text-tinta">
                {avisoExito.clausulas} cláusulas
              </span>{" "}
              en modo local a las{" "}
              <span className="font-mono">{avisoExito.hora}</span> · Folio{" "}
              <span className="font-mono text-oro">{avisoExito.folio}</span>.
            </span>
          }
          onClose={() => setAvisoExito(null)}
        />
      )}

      {/* Estado Trabajando */}
      {estadoCarga === "trabajando" && (
        <EstadoTrabajando
          nombreArchivo={nombreEnProceso}
          pasoActual={pasoActual}
        />
      )}

      {/* Estado Error */}
      {estadoCarga === "error" && (
        <EstadoError
          mensaje={mensajeError}
          nombreArchivo={nombreEnProceso}
          tieneContratoPrevio={contrato !== null}
          onReintentar={manejarReintentar}
          onElegirOtro={abrirSelectorReemplazo}
          onConservarPrevio={
            contrato ? () => setEstadoCarga("reposo") : undefined
          }
          onVolver={!contrato ? () => setEstadoCarga("reposo") : undefined}
        />
      )}

      {/* Estado Vacío */}
      {estadoCarga === "reposo" && contrato === null && (
        <div className="flex flex-col gap-5">
          <ZonaCarga
            onArchivo={(archivo) => void procesarArchivo(archivo)}
            onProbarEjemplo={() => void manejarProbarEjemplo()}
          />

          <GlassCard
            variant="glass"
            padding="lg"
            animate
            style={{ animationDelay: "50ms" }}
          >
            <SelectorRol value={sesion.rol} onChange={actualizarRol} />
          </GlassCard>
        </div>
      )}

      {/* Estado Con datos */}
      {mostrandoDatos && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Kpi
              hero
              className="kt-in"
              style={{ animationDelay: "0ms" }}
              label="Cláusulas detectadas"
              figure={
                <AnimatedNumber
                  key={contrato.id}
                  value={contrato.clausulas.length}
                  duration={550}
                />
              }
              sub={
                avisoExito?.nombreArchivo ? (
                  <span className="font-mono">{avisoExito.nombreArchivo}</span>
                ) : (
                  "Listas para revisión y sparring"
                )
              }
            />
            <Kpi
              className="kt-in"
              style={{ animationDelay: "50ms" }}
              label="Tu rol en negociación"
              figure={
                <span className="font-serif text-[23px] font-semibold leading-tight block truncate">
                  {rolLimpio || "Sin elegir"}
                </span>
              }
              sub={
                rolLimpio
                  ? "La contraparte atacará desde el lado opuesto"
                  : "Selecciona o escribe tu rol abajo"
              }
            />
            <Kpi
              className="kt-in"
              style={{ animationDelay: "100ms" }}
              label="Entorno local"
              figure="100%"
              sub={
                <span>
                  Folio{" "}
                  <span className="font-mono text-oro">
                    {sesion.folio ?? contrato.id}
                  </span>{" "}
                  · Sin salir de tu equipo
                </span>
              }
            />
          </div>

          <GlassCard
            variant="glass"
            padding="lg"
            animate
            style={{ animationDelay: "150ms" }}
            className="flex flex-col gap-4"
          >
            <SelectorRol value={sesion.rol} onChange={actualizarRol} compacto />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-linea">
              <AgentPresence
                state={rolLimpio ? "done" : "waiting"}
                size="sm"
                name="Contraparte"
                phrase={
                  rolLimpio
                    ? `Lista para atacar tu posición de ${rolLimpio}`
                    : "Elige tu rol para preparar el sparring"
                }
              />

              <Button
                variant="primario"
                size="lg"
                disabled={!rolLimpio}
                disabledReason="Elige o escribe tu rol en el contrato para entrar al sparring"
                onClick={() => ir("sparring")}
              >
                Entrar al sparring
              </Button>
            </div>
          </GlassCard>

          <TablaClausulas
            key={contrato.id}
            clausulas={contrato.clausulas}
            preambulo={contrato.preambulo}
          />
        </div>
      )}
    </section>
  );
}
