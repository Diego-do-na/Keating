import { FxEscaneo } from "../../fx";
import { AgentPresence, GlassCard, Skeleton } from "../ui";

export const PASOS_LECTURA = [
  "Recibiendo archivo en modo local",
  "Extrayendo texto del documento",
  "Detectando y numerando cláusulas",
  "Preparando vista de negociación",
] as const;

export interface EstadoTrabajandoProps {
  nombreArchivo: string;
  pasoActual: number;
}

export function EstadoTrabajando({
  nombreArchivo,
  pasoActual,
}: EstadoTrabajandoProps) {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <GlassCard
        variant="glass"
        padding="lg"
        animate
        className="relative overflow-hidden flex flex-col gap-5"
      >
        <FxEscaneo activo tono="savings" opacidad={0.5} />
        <div className="relative z-[1] flex flex-wrap items-center justify-between gap-4">
          <AgentPresence
            state="working"
            size="lg"
            name="Contraparte"
            phrase="Leyendo cláusulas"
          />
          <div className="flex flex-col items-start sm:items-end gap-0.5">
            <span className="label">Documento en lectura</span>
            <span className="font-mono text-kt-sm text-texto break-all">
              {nombreArchivo}
            </span>
          </div>
        </div>

        {/* Lista de pasos en vivo (§10) */}
        <ol className="relative z-[1] m-0 p-0 list-none flex flex-col gap-2">
          {PASOS_LECTURA.map((paso, idx) => {
            const completado = idx < pasoActual;
            const activo = idx === pasoActual;

            return (
              <li
                key={paso}
                className={[
                  "flex items-center gap-3 rounded-kt-sm px-3 py-2.5 border transition-colors",
                  activo
                    ? "bg-surface border-savings-border text-texto"
                    : completado
                      ? "bg-surface/60 border-borde text-secundario"
                      : "bg-transparent border-transparent text-muted",
                ].join(" ")}
              >
                {completado ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-savings-soft border border-savings-border text-savings-text font-mono text-[11px] font-semibold shrink-0"
                  >
                    ✓
                  </span>
                ) : activo ? (
                  <AgentPresence
                    state="working"
                    size="sm"
                    name=""
                    phrase=""
                    role="presentation"
                    aria-hidden="true"
                    className="gap-0 [&>span]:hidden"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-block w-2 h-2 mx-1.5 rounded-full bg-borde-fuerte shrink-0"
                  />
                )}

                <span
                  className={
                    activo
                      ? "text-kt-base font-medium text-texto"
                      : completado
                        ? "text-kt-sm text-secundario"
                        : "text-kt-sm text-muted"
                  }
                >
                  {paso}
                </span>

                <span className="ml-auto font-mono text-[11px] uppercase tracking-[0.06em]">
                  {completado ? "Hecho" : activo ? "En curso" : "Pendiente"}
                </span>
              </li>
            );
          })}
        </ol>
      </GlassCard>

      {/* Esqueletos de tarjetas KPI y tabla de cláusulas */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-hidden="true">
        <GlassCard variant="glass" padding="md" className="min-h-[118px] flex flex-col justify-between">
          <Skeleton width="55%" height={12} rounded="sm" />
          <Skeleton width="35%" height={34} rounded="sm" />
          <Skeleton width="75%" height={12} rounded="sm" />
        </GlassCard>
        <GlassCard variant="glass" padding="md" className="min-h-[118px] flex flex-col justify-between">
          <Skeleton width="48%" height={12} rounded="sm" />
          <Skeleton width="62%" height={26} rounded="sm" />
          <Skeleton width="70%" height={12} rounded="sm" />
        </GlassCard>
        <GlassCard variant="glass" padding="md" className="min-h-[118px] flex flex-col justify-between">
          <Skeleton width="52%" height={12} rounded="sm" />
          <Skeleton width="44%" height={26} rounded="sm" />
          <Skeleton width="60%" height={12} rounded="sm" />
        </GlassCard>
      </div>

      <GlassCard variant="glass" padding="md" className="flex flex-col gap-3" aria-hidden="true">
        <Skeleton width="28%" height={14} rounded="sm" />
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="flex items-center gap-4 py-2.5 border-t border-borde"
          >
            <Skeleton width={56} height={14} rounded="sm" />
            <Skeleton width="24%" height={14} rounded="sm" />
            <Skeleton width="54%" height={14} rounded="sm" />
          </div>
        ))}
      </GlassCard>
    </div>
  );
}
