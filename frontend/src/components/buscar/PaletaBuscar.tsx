import { useEffect, useMemo, useRef, useState } from "react";
import type { Riesgo } from "../../api/types";
import type { Expediente } from "../../expedientes";
import { DictamenBadge } from "../inicio";
import {
  buscarEnExpedientes,
  type AccionNavegacion,
  type ResultadoBusqueda,
} from "./buscar";

export interface PaletaBuscarProps {
  abierta: boolean;
  expedientes: Expediente[];
  tieneContratoActivo: boolean;
  onAbrir: () => void;
  onCerrar: () => void;
  onSeleccionarExpediente: (expedienteId: string, clausula?: number) => void;
  onAccion: (accion: AccionNavegacion) => void;
}

const CLASE_RIESGO_MINI: Record<Riesgo, string> = {
  alto: "text-riesgo-alto border-riesgo-alto/45 bg-riesgo-alto/10",
  medio: "text-riesgo-medio border-riesgo-medio/45 bg-riesgo-medio/10",
  bajo: "text-riesgo-bajo border-riesgo-bajo/45 bg-riesgo-bajo/10",
};

const ETIQUETA_RIESGO: Record<Riesgo, string> = {
  alto: "Alto",
  medio: "Medio",
  bajo: "Bajo",
};

export function PaletaBuscar({
  abierta,
  expedientes,
  tieneContratoActivo,
  onAbrir,
  onCerrar,
  onSeleccionarExpediente,
  onAccion,
}: PaletaBuscarProps) {
  const [consulta, setConsulta] = useState("");
  const [indiceActivo, setIndiceActivo] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  const focoPrevioRef = useRef<HTMLElement | null>(null);

  // Atajo global Cmd+K / Ctrl+K
  useEffect(() => {
    const manejarTeclaGlobal = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (abierta) {
          onCerrar();
        } else {
          onAbrir();
        }
      }
    };
    window.addEventListener("keydown", manejarTeclaGlobal);
    return () => window.removeEventListener("keydown", manejarTeclaGlobal);
  }, [abierta, onAbrir, onCerrar]);

  // Foco y reinicio al abrir/cerrar
  useEffect(() => {
    if (abierta) {
      focoPrevioRef.current = document.activeElement as HTMLElement | null;
      setConsulta("");
      setIndiceActivo(0);
      const id = window.requestAnimationFrame(() => inputRef.current?.focus());
      return () => window.cancelAnimationFrame(id);
    } else if (focoPrevioRef.current) {
      focoPrevioRef.current.focus();
      focoPrevioRef.current = null;
    }
  }, [abierta]);

  const grupos = useMemo(
    () =>
      buscarEnExpedientes(expedientes, consulta, {
        tieneContratoActivo,
      }),
    [expedientes, consulta, tieneContratoActivo],
  );

  const planos: ResultadoBusqueda[] = useMemo(
    () => [...grupos.expedientes, ...grupos.clausulas, ...grupos.acciones],
    [grupos],
  );

  useEffect(() => {
    setIndiceActivo(0);
  }, [consulta]);

  useEffect(() => {
    if (!abierta) return;
    const el = listaRef.current?.querySelector<HTMLElement>(
      `[data-buscar-idx="${indiceActivo}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [abierta, indiceActivo]);

  if (!abierta) return null;

  const ejecutar = (item: ResultadoBusqueda) => {
    onCerrar();
    if (item.tipo === "expediente") {
      onSeleccionarExpediente(item.expedienteId);
      return;
    }
    if (item.tipo === "clausula") {
      onSeleccionarExpediente(item.expedienteId, item.n);
      return;
    }
    onAccion(item.accion);
  };

  const manejarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onCerrar();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (planos.length > 0) {
        setIndiceActivo((i) => (i + 1) % planos.length);
      }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (planos.length > 0) {
        setIndiceActivo((i) => (i - 1 + planos.length) % planos.length);
      }
      return;
    }
    if (e.key === "Enter") {
      const elegido = planos[indiceActivo];
      if (elegido) {
        e.preventDefault();
        ejecutar(elegido);
      }
    }
  };

  const inicioClausulas = grupos.expedientes.length;
  const inicioAcciones = inicioClausulas + grupos.clausulas.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] sm:pt-[12vh]"
      onKeyDown={manejarKeyDown}
    >
      {/* Velo sobrio */}
      <div
        aria-hidden="true"
        onClick={onCerrar}
        className="fixed inset-0 bg-tinta/35"
      />

      {/* Diálogo en papel membretado */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buscar expedientes y cláusulas"
        className="kt-tab-enter relative z-10 w-full max-w-[640px] rounded-kt bg-papel border border-linea border-t-2 border-t-oro shadow-[var(--papel-elevado)] overflow-hidden flex flex-col max-h-[74vh]"
      >
        {/* Campo de búsqueda */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-linea bg-papel">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0 text-oro"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>

          <label htmlFor="paleta-buscar-input" className="sr-only">
            Buscar expedientes, folios o cláusulas
          </label>
          <input
            ref={inputRef}
            id="paleta-buscar-input"
            type="text"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            placeholder="Buscar expediente, folio (K-0001) o texto de cláusula…"
            autoComplete="off"
            spellCheck={false}
            className="flex-1 min-w-0 border-0 bg-transparent text-[15px] text-tinta placeholder:text-tinta-suave/75 focus:outline-none"
          />

          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar búsqueda"
            className="shrink-0 font-mono text-[10.5px] px-1.5 py-0.5 rounded-[3px] border border-linea bg-marfil text-tinta-suave hover:border-oro hover:text-tinta transition-colors"
          >
            ESC
          </button>
        </div>

        {/* Resultados */}
        <div
          ref={listaRef}
          role="listbox"
          aria-label="Resultados de búsqueda"
          className="overflow-y-auto p-2 flex flex-col gap-2"
        >
          {planos.length === 0 ? (
            <div className="px-4 py-9 text-center flex flex-col items-center gap-1.5">
              <p className="m-0 font-serif text-[19px] font-semibold text-tinta">
                Sin coincidencias para “{consulta.trim()}”
              </p>
              <p className="m-0 text-kt-sm text-tinta-suave">
                Prueba buscando por folio, rol, nombre del contrato o alguna palabra clave de una cláusula.
              </p>
            </div>
          ) : (
            <>
              {/* Grupo: Expedientes */}
              {grupos.expedientes.length > 0 && (
                <div role="group" aria-label="Expedientes" className="flex flex-col gap-0.5">
                  <div className="px-2.5 pt-1.5 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-oro">
                    {consulta.trim() ? "Expedientes" : "Expedientes recientes"}
                  </div>
                  {grupos.expedientes.map((item, i) => {
                    const idx = i;
                    const activo = indiceActivo === idx;
                    return (
                      <button
                        key={item.clave}
                        type="button"
                        role="option"
                        aria-selected={activo}
                        data-buscar-idx={idx}
                        onMouseEnter={() => setIndiceActivo(idx)}
                        onClick={() => ejecutar(item)}
                        className={[
                          "w-full text-left px-3 py-2.5 rounded-kt-sm border-0 border-l-2 transition-colors flex items-center justify-between gap-3",
                          activo
                            ? "bg-marfil border-l-oro text-tinta"
                            : "bg-transparent border-l-transparent text-tinta hover:bg-marfil/60",
                        ].join(" ")}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11.5px] font-medium text-oro shrink-0">
                              {item.folio}
                            </span>
                            <span className="font-serif text-[16.5px] font-semibold text-tinta truncate">
                              {item.titulo}
                            </span>
                          </div>
                          <span className="block text-[12px] text-tinta-suave truncate">
                            {item.rol || "Sin rol"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <DictamenBadge
                            dictamen={item.dictamen}
                            analizado={item.analizado}
                          />
                          <span className="font-mono text-[12px] text-tinta-suave w-11 text-right">
                            {item.analizado ? `${item.indice}/100` : "—"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Grupo: Cláusulas */}
              {grupos.clausulas.length > 0 && (
                <div role="group" aria-label="Cláusulas" className="flex flex-col gap-0.5">
                  <div className="px-2.5 pt-1.5 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-oro">
                    {consulta.trim() ? "Cláusulas" : "Cláusulas destacadas"}
                  </div>
                  {grupos.clausulas.map((item, i) => {
                    const idx = inicioClausulas + i;
                    const activo = indiceActivo === idx;
                    return (
                      <button
                        key={item.clave}
                        type="button"
                        role="option"
                        aria-selected={activo}
                        data-buscar-idx={idx}
                        onMouseEnter={() => setIndiceActivo(idx)}
                        onClick={() => ejecutar(item)}
                        className={[
                          "w-full text-left px-3 py-2.5 rounded-kt-sm border-0 border-l-2 transition-colors flex flex-col gap-1",
                          activo
                            ? "bg-marfil border-l-oro text-tinta"
                            : "bg-transparent border-l-transparent text-tinta hover:bg-marfil/60",
                        ].join(" ")}
                      >
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] font-medium text-oro shrink-0">
                              CL. {String(item.n).padStart(2, "0")}
                            </span>
                            <span className="text-[13.5px] font-medium text-tinta truncate">
                              {item.tituloClausula}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.riesgo && (
                              <span
                                className={`rounded-[3px] border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] ${CLASE_RIESGO_MINI[item.riesgo]}`}
                              >
                                {ETIQUETA_RIESGO[item.riesgo]}
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-tinta-suave">
                              {item.folio}
                            </span>
                          </div>
                        </div>
                        <p className="m-0 text-[12px] text-tinta-suave line-clamp-2 leading-relaxed">
                          {item.extracto}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Grupo: Navegación */}
              {grupos.acciones.length > 0 && (
                <div role="group" aria-label="Navegación rápida" className="flex flex-col gap-0.5">
                  <div className="px-2.5 pt-1.5 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-oro">
                    Navegación
                  </div>
                  {grupos.acciones.map((item, i) => {
                    const idx = inicioAcciones + i;
                    const activo = indiceActivo === idx;
                    return (
                      <button
                        key={item.clave}
                        type="button"
                        role="option"
                        aria-selected={activo}
                        data-buscar-idx={idx}
                        onMouseEnter={() => setIndiceActivo(idx)}
                        onClick={() => ejecutar(item)}
                        className={[
                          "w-full text-left px-3 py-2 rounded-kt-sm border-0 border-l-2 transition-colors flex items-center justify-between gap-3",
                          activo
                            ? "bg-marfil border-l-oro text-tinta"
                            : "bg-transparent border-l-transparent text-tinta hover:bg-marfil/60",
                        ].join(" ")}
                      >
                        <div className="min-w-0">
                          <span className="block text-[13.5px] font-medium text-tinta">
                            {item.titulo}
                          </span>
                          <span className="block text-[12px] text-tinta-suave">
                            {item.detalle}
                          </span>
                        </div>
                        <span
                          aria-hidden="true"
                          className="font-mono text-[11px] text-tinta-suave shrink-0"
                        >
                          ↵
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Pie con atajos de teclado */}
        <div className="px-4 py-2 border-t border-linea bg-marfil/65 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] text-tinta-suave">
          <div className="flex items-center gap-3">
            <span>↑↓ navegar</span>
            <span>↵ abrir</span>
            <span>Esc cerrar</span>
          </div>
          <span>
            {expedientes.length}{" "}
            {expedientes.length === 1 ? "expediente" : "expedientes"} en local
          </span>
        </div>
      </div>
    </div>
  );
}
