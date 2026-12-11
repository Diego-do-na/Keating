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

export interface PaginaProps {
  sesion: Sesion;
  setSesion: Dispatch<SetStateAction<Sesion>>;
  ir: (p: Pantalla) => void;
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

export default function Upload({ sesion, setSesion, ir }: PaginaProps) {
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

  const actualizarRol = useCallback(
    (rol: string) => {
      setSesion((prev) => ({ ...prev, rol }));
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

        setSesion((prev) => ({
          contrato,
          rol: prev.rol.trim()
            ? prev.rol
            : esEjemplo
              ? ROL_EJEMPLO_SUGERIDO
              : prev.rol,
          perdidas: [],
        }));

        setAvisoExito({
          nombreArchivo: archivo.name,
          clausulas: contrato.clausulas.length,
          folio: contrato.id,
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
      className="flex flex-col gap-[22px]"
    >
      {/* Input oculto para cambiar contrato desde la vista con datos o desde error */}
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

      {/* Encabezado de página: label mono 'CONTRATO', título y línea de contexto */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="label">CONTRATO</span>
          <h1
            id="contrato-titulo-pagina"
            className="m-0 text-kt-xl font-semibold tracking-[-0.025em] text-texto leading-tight"
          >
            {mostrandoDatos ? contrato.titulo : "Prepara tu contrato"}
          </h1>
          <p className="m-0 text-kt-base text-secundario">
            {mostrandoDatos
              ? "Revisa las cláusulas detectadas, confirma tu rol y entra al sparring cuando estés listo."
              : "Sube tu documento en PDF o texto, define tu rol y revisa cada cláusula antes de negociar."}
          </p>
        </div>

        {mostrandoDatos && (
          <div className="flex items-center gap-2 shrink-0">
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

      {/* Estado Éxito: aviso arriba del contenido tras cargar un contrato */}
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
              <span className="font-mono text-texto">
                {avisoExito.nombreArchivo}
              </span>{" "}
              con{" "}
              <span className="font-mono font-medium text-texto">
                {avisoExito.clausulas} cláusulas
              </span>{" "}
              en modo local a las{" "}
              <span className="font-mono">{avisoExito.hora}</span> · Folio{" "}
              <span className="font-mono text-texto">{avisoExito.folio}</span>.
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
          {/* Fila de KPIs: cifra principal de cláusulas en variante hero */}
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
                <span className="text-[20px] leading-tight block truncate">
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
                  <span className="font-mono text-texto">{contrato.id}</span> ·
                  Sin salir de tu equipo
                </span>
              }
            />
          </div>

          {/* Selector de rol + acción principal Entrar al sparring */}
          <GlassCard
            variant="glass"
            padding="lg"
            animate
            style={{ animationDelay: "150ms" }}
            className="flex flex-col gap-4"
          >
            <SelectorRol value={sesion.rol} onChange={actualizarRol} compacto />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-borde">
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
                className="!text-inverso"
              >
                Entrar al sparring
              </Button>
            </div>
          </GlassCard>

          {/* Tarjetas de cláusulas con panel lateral de detalle */}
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
