import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { AgentPresence, Button, GlassCard } from "../ui";
import { MAX_ARCHIVO_MB } from "./ejemplo";

export interface ZonaCargaProps {
  onArchivo: (archivo: File) => void;
  onProbarEjemplo: () => void;
  cargando?: boolean;
}

export function ZonaCarga({
  onArchivo,
  onProbarEjemplo,
  cargando = false,
}: ZonaCargaProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const abrirSelector = () => {
    if (cargando) return;
    inputRef.current?.click();
  };

  const manejarDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!cargando) setArrastrando(true);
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
    if (cargando) return;
    const archivo = e.dataTransfer.files?.[0];
    if (archivo) onArchivo(archivo);
  };

  const manejarTeclaZona = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      abrirSelector();
    }
  };

  return (
    <GlassCard variant="glass" padding="lg" animate className="flex flex-col gap-6">
      {/* Presencia idle grande + invitación */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3">
          <AgentPresence
            state="idle"
            size="lg"
            name="Contraparte"
            phrase="En reposo · lista para revisar tus cláusulas"
          />
          <div>
            <h2 className="m-0 text-kt-xl font-semibold tracking-[-0.025em] text-texto leading-tight">
              Sube el contrato que vas a negociar
            </h2>
            <p className="mt-1.5 mb-0 text-kt-base text-secundario max-w-[60ch]">
              Keating detecta y numera cada cláusula para que tu contraparte señale trampas,
              riesgos ocultos y puntos débiles antes de firmar.
            </p>
          </div>
        </div>
      </div>

      {/* Zona de arrastre con borde punteado savings */}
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
          "group relative flex flex-col items-center justify-center text-center gap-4",
          "rounded-kt border-2 border-dashed px-6 py-10 transition-colors cursor-pointer",
          arrastrando
            ? "border-savings bg-savings-soft"
            : "border-savings bg-surface hover:bg-savings-soft/50",
        ].join(" ")}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          className="sr-only"
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            if (archivo) onArchivo(archivo);
            e.target.value = "";
          }}
        />

        <div
          className="inline-flex items-center justify-center w-12 h-12 rounded-kt bg-savings-soft border border-savings-border text-savings-text"
          aria-hidden="true"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
            <path d="M12 17v-6" />
            <path d="M9.5 13.5 12 11l2.5 2.5" />
          </svg>
        </div>

        <div className="flex flex-col gap-1">
          <p className="m-0 text-kt-base font-semibold text-texto">
            {arrastrando
              ? "Suelta el archivo para comenzar la lectura"
              : "Arrastra y suelta tu contrato aquí"}
          </p>
          <p className="m-0 text-kt-sm text-secundario">
            Formatos compatibles:{" "}
            <span className="font-mono text-texto">.pdf</span> o{" "}
            <span className="font-mono text-texto">.txt</span> · hasta{" "}
            <span className="font-mono">{MAX_ARCHIVO_MB} MB</span>
          </p>
        </div>

        <div
          className="flex flex-wrap items-center justify-center gap-2.5 pt-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="primario"
            size="md"
            loading={cargando}
            onClick={abrirSelector}
            className="!text-inverso"
          >
            Subir contrato
          </Button>
          <Button
            variant="secundario"
            size="md"
            disabled={cargando}
            onClick={onProbarEjemplo}
          >
            Probar con contrato de ejemplo
          </Button>
        </div>
      </div>

      {/* Nota de privacidad con candado */}
      <div className="flex items-center gap-2.5 rounded-kt-sm bg-surface-muted border border-borde px-3.5 py-2.5 text-kt-sm text-secundario">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0 text-savings-text"
        >
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <span>
          <strong className="font-semibold text-texto">Privacidad local:</strong> tu contrato se
          procesa 100% en esta computadora con Qwen local y nunca sale de tu equipo.
        </span>
      </div>
    </GlassCard>
  );
}
