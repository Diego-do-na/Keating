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
        <FxEscaneo activo tono="attention" opacidad={0.7} />
        <div className="relative z-[1] flex flex-wrap items-center justify-between gap-4">
          <AgentPresence
            state="working"
            size="lg"
            name="Contraparte"
            phrase="Leyendo cláusulas en local"
          />
          <div className="flex flex-col items-start sm:items-end gap-0.5">
            <span className="text-[12px] text-tinta-suave">Documento en lectura</span>
            <span className="font-mono text-kt-sm text-tinta break-all">
              {nombreArchivo}
            </span>
          </div>
        </div>

        <ol className="relative z-[1] m-0 p-0 list-none flex flex-col gap-2">
          {PASOS_LECTURA.map((paso, idx) => {
            const completado = idx < pasoActual;
            const activo = idx === pasoActual;

            return (
              <li
                key={paso}
                className={[
                  "flex items-center gap-3 rounded-kt-sm px-3.5 py-2.5 border transition-colors",
                  activo
                    ? "bg-marfil border-oro/60 text-tinta"
                    : completado
                      ? "bg-papel border-linea text-tinta-suave"
                      : "bg-transparent border-transparent text-tinta-suave/65",
                ].join(" ")}
              >
                {completado ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-riesgo-bajo/12 border border-riesgo-bajo/40 text-riesgo-bajo font-mono text-[11px] font-semibold shrink-0"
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
                    className="inline-block w-2 h-2 mx-1.5 rounded-full bg-linea shrink-0"
                  />
                )}

                <span
                  className={
                    activo
                      ? "text-kt-base font-medium text-tinta"
                      : completado
                        ? "text-kt-sm text-tinta-suave"
                        : "text-kt-sm text-tinta-suave/70"
                  }
                >
                  {paso}
                </span>

                <span className="ml-auto text-[12px] text-tinta-suave">
                  {completado ? "Hecho" : activo ? "En curso" : "Pendiente"}
                </span>
              </li>
            );
          })}
        </ol>
      </GlassCard>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <GlassCard key={i} variant="glass" padding="md" className="min-h-[116px] flex flex-col justify-between">
            <Skeleton width="52%" height={12} rounded="sm" />
            <Skeleton width="38%" height={30} rounded="sm" />
            <Skeleton width="70%" height={12} rounded="sm" />
          </GlassCard>
        ))}
      </div>

      <GlassCard variant="glass" padding="md" className="flex flex-col gap-3" aria-hidden="true">
        <Skeleton width="28%" height={14} rounded="sm" />
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="flex items-center gap-4 py-2.5 border-t border-linea"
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
