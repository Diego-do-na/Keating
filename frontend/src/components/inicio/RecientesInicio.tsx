import type { Expediente } from "../../expedientes";
import { Button, Skeleton } from "../ui";
import { DictamenBadge } from "./DictamenBadge";
import {
  CLASE_INDICE_DICTAMEN,
  formatearFechaCorta,
  tieneDictamen,
} from "./dictamen";

export interface RecientesInicioProps {
  expedientes: Expediente[];
  cargando: boolean;
  onAbrir: (id: string) => void;
  onVerTodos: () => void;
}

export function RecientesInicio({
  expedientes,
  cargando,
  onAbrir,
  onVerTodos,
}: RecientesInicioProps) {
  const recientes = expedientes.slice(0, 3);

  return (
    <section aria-labelledby="inicio-recientes-titulo" className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-linea pb-2.5">
        <div className="flex items-baseline gap-2.5">
          <h2
            id="inicio-recientes-titulo"
            className="m-0 font-serif text-[22px] font-semibold tracking-[-0.01em] text-tinta"
          >
            Expedientes recientes
          </h2>
          {!cargando && expedientes.length > 0 && (
            <span className="font-mono text-[11.5px] text-tinta-suave">
              {expedientes.length}{" "}
              {expedientes.length === 1 ? "guardado" : "guardados"}
            </span>
          )}
        </div>

        {expedientes.length > 0 && (
          <Button variant="fantasma" size="sm" onClick={onVerTodos}>
            Ver todos los expedientes →
          </Button>
        )}
      </div>

      {cargando ? (
        <div
          className="grid grid-cols-1 gap-3.5 md:grid-cols-3"
          aria-busy="true"
          aria-label="Cargando expedientes recientes"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-kt bg-papel border border-linea p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <Skeleton width={64} height={13} rounded="sm" />
                <Skeleton width={76} height={12} rounded="sm" />
              </div>
              <Skeleton width="86%" height={18} rounded="sm" />
              <Skeleton width="55%" height={13} rounded="sm" />
              <div className="pt-2 border-t border-linea flex items-center justify-between">
                <Skeleton width={76} height={20} rounded="sm" />
                <Skeleton width={46} height={15} rounded="sm" />
              </div>
            </div>
          ))}
        </div>
      ) : recientes.length === 0 ? (
        <p className="m-0 rounded-kt border border-linea bg-papel/70 px-4 py-3.5 text-kt-sm text-tinta-suave">
          Aún no tienes expedientes guardados en esta computadora. Al subir tu primer contrato o probar el ejemplo aparecerá aquí con su folio.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {recientes.map((exp, idx) => {
            const analizado = tieneDictamen(exp);
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => onAbrir(exp.id)}
                style={{ animationDelay: `${idx * 45}ms` }}
                className="kt-in group text-left rounded-kt bg-papel border border-linea p-4 flex flex-col gap-3 shadow-[var(--papel-sombra)] transition-[border-color,transform] duration-150 hover:border-oro hover:-translate-y-[1px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11.5px] font-medium text-oro tracking-[0.04em]">
                    {exp.folio}
                    {exp.version > 1 ? ` · v${exp.version}` : ""}
                  </span>
                  <span className="font-mono text-[11px] text-tinta-suave">
                    {formatearFechaCorta(exp.actualizado)}
                  </span>
                </div>

                <div className="flex flex-col gap-1 min-w-0">
                  <h3 className="m-0 font-serif text-[18px] font-semibold leading-snug text-tinta line-clamp-2 group-hover:text-azul-tinta transition-colors">
                    {exp.titulo}
                  </h3>
                  <p className="m-0 text-[12.5px] text-tinta-suave truncate">
                    {exp.rol || "Sin rol"} ·{" "}
                    <span className="font-mono">
                      {exp.contrato.clausulas.length}
                    </span>{" "}
                    cláusulas
                  </p>
                </div>

                <div className="mt-auto pt-3 border-t border-linea flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <DictamenBadge
                      dictamen={exp.dictamen}
                      analizado={analizado}
                    />
                    <span className="font-mono text-[13px] font-medium text-tinta">
                      {analizado ? `${exp.indice}/100` : "—"}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-[2.5px] w-full rounded-full bg-linea overflow-hidden"
                  >
                    <div
                      className={`h-full transition-[width] duration-300 ${
                        analizado
                          ? CLASE_INDICE_DICTAMEN[exp.dictamen]
                          : "bg-linea"
                      }`}
                      style={{ width: analizado ? `${exp.indice}%` : "0%" }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
