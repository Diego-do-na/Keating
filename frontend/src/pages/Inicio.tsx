import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { api } from "../api/client";
import {
  EstadoError,
  EstadoTrabajando,
  MAX_ARCHIVO_MB,
  PASOS_LECTURA,
  ROL_EJEMPLO_SUGERIDO,
  SelectorRol,
  formatearErrorCarga,
  obtenerArchivoEjemplo,
  validarArchivoContrato,
} from "../components/contrato";
import { RecientesInicio } from "../components/inicio";
import { Button, GlassCard } from "../components/ui";
import { crearExpediente, type Expediente } from "../expedientes";
import { guardarPdf } from "../expedientes/pdf";

export interface InicioProps {
  expedientes: Expediente[];
  cargandoExpedientes: boolean;
  onAbrirExpediente: (id: string) => void;
  onVerExpedientes: () => void;
  onAbrirBuscar: () => void;
}

type EstadoCarga = "reposo" | "trabajando" | "error";

type UltimoIntento =
  | { tipo: "archivo"; archivo: File }
  | { tipo: "ejemplo" };

export default function Inicio({
  expedientes,
  cargandoExpedientes,
  onAbrirExpediente,
  onVerExpedientes,
  onAbrirBuscar,
}: InicioProps) {
  const [rol, setRol] = useState("");
  const [estadoCarga, setEstadoCarga] = useState<EstadoCarga>("reposo");
  const [pasoActual, setPasoActual] = useState(0);
  const [nombreEnProceso, setNombreEnProceso] = useState("");
  const [mensajeError, setMensajeError] = useState("");
  const [ultimoIntento, setUltimoIntento] = useState<UltimoIntento | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const solicitudRef = useRef(0);
  const intervaloRef = useRef<number | null>(null);
  const rolRef = useRef(rol);
  rolRef.current = rol;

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

  const abrirSelector = () => {
    if (estadoCarga === "trabajando") return;
    inputRef.current?.click();
  };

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

        const rolElegido = rolRef.current.trim();
        const rolFinal = rolElegido
          ? rolElegido
          : esEjemplo
            ? ROL_EJEMPLO_SUGERIDO
            : "Parte del contrato";

        const expediente = await crearExpediente(contrato, rolFinal);
        void guardarPdf(expediente.id, archivo);
        if (solicitudRef.current !== idActual) return;

        setEstadoCarga("reposo");
        onAbrirExpediente(expediente.id);
      } catch (err) {
        if (solicitudRef.current !== idActual) return;
        detenerPasos();
        setMensajeError(formatearErrorCarga(err));
        setEstadoCarga("error");
      }
    },
    [detenerPasos, onAbrirExpediente],
  );

  const manejarProbarEjemplo = useCallback(async () => {
    setUltimoIntento({ tipo: "ejemplo" });
    setNombreEnProceso("arrendamiento_local.pdf");
    setEstadoCarga("trabajando");
    setPasoActual(0);
    setMensajeError("");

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

  const manejarDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (estadoCarga !== "trabajando") setArrastrando(true);
  };

  const manejarDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setArrastrando(false);
  };

  const manejarDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastrando(false);
    if (estadoCarga === "trabajando") return;
    const archivo = e.dataTransfer.files?.[0];
    if (archivo) void procesarArchivo(archivo);
  };

  const manejarTeclaZona = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      abrirSelector();
    }
  };

  return (
    <section aria-labelledby="inicio-titulo" className="flex flex-col gap-7">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.txt,application/pdf,text/plain"
        className="sr-only"
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          if (archivo) void procesarArchivo(archivo);
          e.target.value = "";
        }}
      />

      {/* Cabecera editorial */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-linea">
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-oro">
            Despacho local · Revisión de contratos
          </span>
          <h1
            id="inicio-titulo"
            className="m-0 font-serif text-[32px] sm:text-[38px] font-semibold tracking-[-0.02em] text-tinta leading-[1.12]"
          >
            Revisa tu contrato antes de firmar
          </h1>
          <p className="m-0 text-kt-base text-tinta-suave">
            Obtienes riesgos por cláusula, fundamento legal y redacción sugerida.
          </p>
        </div>

        <button
          type="button"
          onClick={onAbrirBuscar}
          aria-label="Buscar expedientes y cláusulas"
          className="inline-flex items-center gap-2.5 min-h-[34px] px-3 rounded-kt-sm border border-linea bg-papel text-[12.5px] text-tinta-suave hover:border-oro hover:text-tinta transition-colors shrink-0"
        >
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
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span>Buscar</span>
          <kbd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[3px] border border-linea bg-marfil text-tinta-suave">
            ⌘K
          </kbd>
        </button>
      </header>

      {/* Acción principal */}
      {estadoCarga === "trabajando" ? (
        <EstadoTrabajando
          nombreArchivo={nombreEnProceso}
          pasoActual={pasoActual}
        />
      ) : estadoCarga === "error" ? (
        <EstadoError
          mensaje={mensajeError}
          nombreArchivo={nombreEnProceso}
          tieneContratoPrevio={false}
          onReintentar={manejarReintentar}
          onElegirOtro={abrirSelector}
          onVolver={() => setEstadoCarga("reposo")}
        />
      ) : (
        <GlassCard
          variant="glass"
          padding="lg"
          animate
          className="border-t-2 border-t-oro flex flex-col gap-6"
        >
          {/* Paso 1: Elegir rol */}
          <SelectorRol value={rol} onChange={setRol} />

          <hr className="m-0 border-0 border-t border-linea" />

          {/* Paso 2: Subir contrato o probar ejemplo */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Soltar archivo de contrato PDF o texto plano, o presionar Enter para elegir un archivo"
            onClick={abrirSelector}
            onKeyDown={manejarTeclaZona}
            onDragEnter={manejarDragOver}
            onDragOver={manejarDragOver}
            onDragLeave={manejarDragLeave}
            onDrop={manejarDrop}
            className={[
              "flex flex-col items-center justify-center text-center gap-4",
              "rounded-kt border border-dashed px-6 py-10 sm:py-12 transition-colors cursor-pointer",
              arrastrando
                ? "border-oro bg-oro/10"
                : "border-oro/65 bg-marfil/65 hover:border-oro hover:bg-marfil",
            ].join(" ")}
          >
            <div
              className="inline-flex items-center justify-center w-12 h-12 rounded-kt bg-papel border border-oro/45 text-oro"
              aria-hidden="true"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                <path d="M14 3v5h5" />
                <path d="M12 17v-6" />
                <path d="M9.5 13.5 12 11l2.5 2.5" />
              </svg>
            </div>

            <div className="flex flex-col gap-1 max-w-[46ch]">
              <p className="m-0 font-serif text-[22px] font-semibold text-tinta leading-snug">
                {arrastrando
                  ? "Suelta el archivo para abrir su expediente"
                  : "Sube tu contrato o prueba con un ejemplo"}
              </p>
              <p className="m-0 text-kt-sm text-tinta-suave">
                Arrastra un archivo{" "}
                <span className="font-mono text-tinta">.pdf</span> o{" "}
                <span className="font-mono text-tinta">.txt</span> (hasta{" "}
                <span className="font-mono">{MAX_ARCHIVO_MB} MB</span>). Se abrirá su expediente con análisis automático.
              </p>
            </div>

            <div
              className="flex flex-wrap items-center justify-center gap-3 pt-1"
              onClick={(e) => e.stopPropagation()}
            >
              <Button variant="primario" size="lg" onClick={abrirSelector}>
                Subir contrato
              </Button>
              <Button
                variant="secundario"
                size="lg"
                onClick={() => void manejarProbarEjemplo()}
              >
                Probar con contrato de ejemplo
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-kt-sm bg-marfil/70 border border-linea px-3.5 py-2.5 text-[12.5px] text-tinta-suave">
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
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span>
              <strong className="font-medium text-tinta">
                Secreto profesional:
              </strong>{" "}
              todo se analiza en tu computadora con el motor local. Tu contrato nunca sale de este equipo.
            </span>
          </div>
        </GlassCard>
      )}

      {/* 3 expedientes recientes */}
      <RecientesInicio
        expedientes={expedientes}
        cargando={cargandoExpedientes}
        onAbrir={onAbrirExpediente}
        onVerTodos={onVerExpedientes}
      />
    </section>
  );
}
