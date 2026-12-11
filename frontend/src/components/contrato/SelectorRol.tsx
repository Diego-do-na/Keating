import { useId, useState } from "react";
import { Pill, Seg, type SegOption } from "../ui";

export const ROLES_PREDEFINIDOS = [
  "Arrendador",
  "Arrendatario",
  "Prestador",
  "Cliente",
] as const;

export type RolPredefinido = (typeof ROLES_PREDEFINIDOS)[number];

const OPCIONES_ROL: readonly SegOption<RolPredefinido>[] = [
  { value: "Arrendador", label: "Arrendador" },
  { value: "Arrendatario", label: "Arrendatario" },
  { value: "Prestador", label: "Prestador" },
  { value: "Cliente", label: "Cliente" },
];

function esRolPredefinido(valor: string): valor is RolPredefinido {
  return (ROLES_PREDEFINIDOS as readonly string[]).includes(valor);
}

export interface SelectorRolProps {
  value: string;
  onChange: (rol: string) => void;
  compacto?: boolean;
  disabled?: boolean;
}

export function SelectorRol({
  value,
  onChange,
  compacto = false,
  disabled = false,
}: SelectorRolProps) {
  const inputId = useId();
  const [campoLibre, setCampoLibre] = useState<string>(() =>
    value && !esRolPredefinido(value) ? value : "",
  );

  // Si un agente externo o preset actualiza value hacia otro rol libre, reflejarlo.
  const valorCampoLibre =
    campoLibre !== ""
      ? campoLibre
      : value && !esRolPredefinido(value)
        ? value
        : "";

  const presetActivo =
    valorCampoLibre.trim() === "" && esRolPredefinido(value)
      ? value
      : ("" as RolPredefinido);

  const manejarSeleccionPreset = (nuevo: RolPredefinido) => {
    setCampoLibre("");
    onChange(nuevo);
  };

  const manejarCambioLibre = (texto: string) => {
    setCampoLibre(texto);
    onChange(texto);
  };

  const rolTrimmed = value.trim();

  return (
    <div className={compacto ? "flex flex-col gap-3" : "flex flex-col gap-3.5"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="label">Tu rol en el contrato</span>
          <p className="m-0 text-kt-sm text-secundario">
            La contraparte atacará las cláusulas desde el lado opuesto al que elijas.
          </p>
        </div>

        {rolTrimmed ? (
          <Pill tone="savings">{rolTrimmed}</Pill>
        ) : (
          <span className="font-mono text-[11px] text-muted uppercase tracking-[0.06em]">
            Sin elegir
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:flex-wrap">
        <Seg
          ariaLabel="Roles frecuentes en el contrato"
          options={OPCIONES_ROL.map((o) => ({ ...o, disabled }))}
          value={presetActivo}
          onChange={manejarSeleccionPreset}
          className="flex-wrap max-w-full !bg-surface-muted"
        />

        <div className="flex items-center gap-2 flex-1 min-w-[210px]">
          <label htmlFor={inputId} className="sr-only">
            Otro rol en el contrato
          </label>
          <input
            id={inputId}
            type="text"
            value={valorCampoLibre}
            disabled={disabled}
            onChange={(e) => manejarCambioLibre(e.target.value)}
            placeholder="Otro rol (ej. Franquiciatario, Comprador…)"
            maxLength={60}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-kt-sm bg-surface border border-borde-fuerte text-kt-sm text-texto placeholder:text-muted transition-colors hover:border-savings-border focus:border-savings disabled:opacity-50 disabled:cursor-not-allowed"
          />
          {valorCampoLibre && !disabled && (
            <button
              type="button"
              onClick={() => manejarCambioLibre("")}
              aria-label="Limpiar rol personalizado"
              className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-kt-sm border border-borde bg-surface text-secundario hover:text-texto hover:bg-surface-muted transition-colors"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
