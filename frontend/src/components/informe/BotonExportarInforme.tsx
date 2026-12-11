import type { ReactNode } from "react";
import { FxEscaneo } from "../../fx";
import {
  AgentPresence,
  Aviso,
  Button,
  GlassCard,
  type ButtonSize,
  type ButtonVariant,
} from "../ui";
import type { EstadoExportacionInforme } from "./useExportarInforme";

export interface BotonExportarInformeProps {
  /** Dispara la generación y apertura del informe. */
  onClick: () => void;
  /** Muestra estado de carga en el botón. */
  cargando?: boolean;
  /** Variante visual del botón. Por defecto `"secundario"`. */
  variant?: ButtonVariant;
  /** Tamaño del botón. Por defecto `"md"`. */
  size?: ButtonSize;
  /** Deshabilitado externo. */
  disabled?: boolean;
  /** Motivo mostrado al pasar el cursor si está deshabilitado. */
  disabledReason?: string;
  /** Etiqueta del botón. Por defecto `"Exportar informe"`. */
  label?: string;
  className?: string;
}

function IconoInforme() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6" />
      <path d="M9 17h4" />
    </svg>
  );
}

export function BotonExportarInforme({
  onClick,
  cargando = false,
  variant = "secundario",
  size = "md",
  disabled = false,
  disabledReason,
  label = "Exportar informe",
  className,
}: BotonExportarInformeProps) {
  const clasePrimaria = variant === "primario" ? "!text-inverso" : undefined;

  return (
    <Button
      variant={variant}
      size={size}
      loading={cargando}
      disabled={disabled || cargando}
      disabledReason={cargando ? "Generando el informe en local" : disabledReason}
      onClick={onClick}
      className={[clasePrimaria, className].filter(Boolean).join(" ") || undefined}
    >
      <IconoInforme />
      <span>{cargando ? "Generando informe…" : label}</span>
    </Button>
  );
}

export interface EstadoExportarInformeProps {
  estado: EstadoExportacionInforme;
  /**
   * Indica si el bloque se renderiza dentro de una tarjeta `.glass` o `SidePanel`.
   * Cuando es `true`, usa una superficie sólida (`bg-surface`) para no anidar vidrio.
   */
  dentroDeVidrio?: boolean;
  className?: string;
}

function EnlaceAbrirInforme({
  href,
  primario = false,
  children,
}: {
  href: string;
  primario?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={[
        "inline-flex items-center justify-center gap-2 min-h-[32px] px-3 rounded-kt-sm border font-semibold text-kt-sm leading-none no-underline transition-colors",
        primario
          ? "bg-savings !text-inverso border-transparent hover:bg-savings-hover"
          : "bg-surface text-texto border-borde-fuerte hover:bg-surface-muted",
      ].join(" ")}
    >
      {children}
    </a>
  );
}

export function EstadoExportarInforme({
  estado,
  dentroDeVidrio = false,
  className,
}: EstadoExportarInformeProps) {
  const { fase, error, blobUrl, hora, exportar, limpiar } = estado;

  if (fase === "reposo") return null;

  if (fase === "cargando") {
    const contenido = (
      <>
        <FxEscaneo activo tono="savings" opacidad={0.46} />
        <div className="relative z-[1] flex flex-wrap items-center justify-between gap-3">
          <AgentPresence
            state="working"
            size="sm"
            name="Keating"
            phrase="Redactando resumen ejecutivo y armando el informe imprimible…"
          />
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-secundario">
            Generación local
          </span>
        </div>
      </>
    );

    if (dentroDeVidrio) {
      return (
        <div
          aria-busy="true"
          className={[
            "relative overflow-hidden rounded-kt bg-surface border border-borde px-4 py-3",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {contenido}
        </div>
      );
    }

    return (
      <GlassCard
        variant="glass"
        padding="sm"
        aria-busy="true"
        className={["relative overflow-hidden px-4 py-3", className]
          .filter(Boolean)
          .join(" ")}
      >
        {contenido}
      </GlassCard>
    );
  }

  if (fase === "error") {
    return (
      <Aviso
        tipo="error"
        titulo="No se pudo generar el informe de auditoría"
        detalle={
          <span>
            {error} No se perdió tu análisis ni se envió tu contrato fuera de esta
            computadora.
          </span>
        }
        onClose={limpiar}
        action={
          <Button
            variant="primario"
            size="sm"
            className="!text-inverso"
            onClick={() => void exportar()}
          >
            Reintentar
          </Button>
        }
        className={className}
      />
    );
  }

  if (fase === "bloqueado" && blobUrl) {
    return (
      <Aviso
        tipo="exito"
        titulo="Informe listo · tu navegador bloqueó la pestaña nueva"
        detalle={
          <span>
            El documento se generó en local
            {hora ? (
              <>
                {" "}
                a las <span className="font-mono">{hora}</span>
              </>
            ) : null}
            . Ábrelo desde el botón de abajo para usar «Imprimir o guardar PDF».
          </span>
        }
        onClose={limpiar}
        action={
          <EnlaceAbrirInforme href={blobUrl} primario>
            Abrir informe
          </EnlaceAbrirInforme>
        }
        className={className}
      />
    );
  }

  if (fase === "listo" && blobUrl) {
    return (
      <Aviso
        tipo="exito"
        titulo="Informe de auditoría abierto en una pestaña nueva"
        detalle={
          <span>
            Generado en local
            {hora ? (
              <>
                {" "}
                a las <span className="font-mono">{hora}</span>
              </>
            ) : null}
            . Usa el botón «Imprimir o guardar PDF» en la parte superior del
            documento.
          </span>
        }
        onClose={limpiar}
        action={
          <EnlaceAbrirInforme href={blobUrl}>Abrir de nuevo</EnlaceAbrirInforme>
        }
        className={className}
      />
    );
  }

  return null;
}
