import { useMemo, useRef, useState } from "react";
import {
  CLASE_INDICE_DICTAMEN,
  DictamenBadge,
  ETIQUETA_DICTAMEN,
  descargarBlob,
  formatearFechaCorta,
  nombreArchivoExpediente,
  tieneDictamen,
} from "../components/inicio";
import { Aviso, Button, GlassCard, Skeleton } from "../components/ui";
import {
  AVISO_ALMACEN,
  borrarTodo,
  eliminarExpediente,
  exportarExpediente,
  importarExpediente,
  renombrarExpediente,
  type Dictamen,
  type Expediente,
} from "../expedientes";

export interface ExpedientesProps {
  expedientes: Expediente[];
  cargando: boolean;
  onAbrirExpediente: (id: string) => void;
  onNuevoContrato: () => void;
  onAbrirBuscar: () => void;
  onDatosBorrados?: () => void;
}

type FiltroDictamen = "todos" | Dictamen;

interface AvisoEstado {
  tipo: "exito" | "error";
  titulo: string;
  detalle?: string;
  expedienteId?: string;
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const OPCIONES_FILTRO: readonly { valor: FiltroDictamen; etiqueta: string }[] = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "no_firmar", etiqueta: ETIQUETA_DICTAMEN.no_firmar },
  { valor: "negociar", etiqueta: ETIQUETA_DICTAMEN.negociar },
  { valor: "firmar", etiqueta: ETIQUETA_DICTAMEN.firmar },
];

export default function Expedientes({
  expedientes,
  cargando,
  onAbrirExpediente,
  onNuevoContrato,
  onAbrirBuscar,
  onDatosBorrados,
}: ExpedientesProps) {
  const [consulta, setConsulta] = useState("");
  const [filtro, setFiltro] = useState<FiltroDictamen>("todos");
  const [renombrandoId, setRenombrandoId] = useState<string | null>(null);
  const [tituloEditado, setTituloEditado] = useState("");
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [confirmandoBorrarTodo, setConfirmandoBorrarTodo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<AvisoEstado | null>(null);

  const importarRef = useRef<HTMLInputElement>(null);

  const conteos = useMemo(() => {
    const c: Record<FiltroDictamen, number> = {
      todos: expedientes.length,
      no_firmar: 0,
      negociar: 0,
      firmar: 0,
    };
    for (const e of expedientes) {
      if (tieneDictamen(e)) {
        c[e.dictamen] += 1;
      }
    }
    return c;
  }, [expedientes]);

  const filtrados = useMemo(() => {
    const q = normalizar(consulta);
    return expedientes.filter((e) => {
      if (filtro !== "todos") {
        if (!tieneDictamen(e) || e.dictamen !== filtro) return false;
      }
      if (!q) return true;
      const campos = [
        e.folio,
        e.titulo,
        e.rol,
        tieneDictamen(e) ? ETIQUETA_DICTAMEN[e.dictamen] : "sin analizar",
      ];
      if (campos.some((c) => normalizar(c).includes(q))) return true;
      return e.contrato.clausulas.some(
        (cl) =>
          normalizar(cl.titulo).includes(q) || normalizar(cl.texto).includes(q),
      );
    });
  }, [expedientes, consulta, filtro]);

  const iniciarRenombrar = (e: Expediente) => {
    setEliminandoId(null);
    setRenombrandoId(e.id);
    setTituloEditado(e.titulo);
  };

  const guardarRenombre = async (id: string) => {
    const limpio = tituloEditado.trim();
    if (!limpio) {
      setRenombrandoId(null);
      return;
    }
    try {
      setOcupado(true);
      await renombrarExpediente(id, limpio);
      setRenombrandoId(null);
      setAviso({
        tipo: "exito",
        titulo: "Expediente renombrado",
        detalle: `El nuevo título "${limpio}" se guardó en tu computadora.`,
      });
    } catch {
      setAviso({
        tipo: "error",
        titulo: "No se pudo renombrar el expediente",
        detalle: "No se realizaron cambios. Vuelve a intentarlo.",
      });
    } finally {
      setOcupado(false);
    }
  };

  const confirmarEliminar = async (exp: Expediente) => {
    try {
      setOcupado(true);
      await eliminarExpediente(exp.id);
      setEliminandoId(null);
      setAviso({
        tipo: "exito",
        titulo: `Expediente ${exp.folio} eliminado`,
        detalle: `"${exp.titulo}" se quitó del almacenamiento local.`,
      });
    } catch {
      setAviso({
        tipo: "error",
        titulo: `No se pudo eliminar ${exp.folio}`,
        detalle: "El expediente sigue guardado en tu computadora.",
      });
    } finally {
      setOcupado(false);
    }
  };

  const manejarExportar = async (exp: Expediente) => {
    try {
      const blob = await exportarExpediente(exp.id);
      descargarBlob(blob, nombreArchivoExpediente(exp));
      setAviso({
        tipo: "exito",
        titulo: `Expediente ${exp.folio} exportado`,
        detalle: "Se descargó una copia en formato .json para respaldo o traslado.",
      });
    } catch {
      setAviso({
        tipo: "error",
        titulo: `No se pudo exportar ${exp.folio}`,
        detalle: "Intenta nuevamente desde esta computadora.",
      });
    }
  };

  const manejarImportarArchivo = async (archivo: File) => {
    try {
      setOcupado(true);
      const nuevo = await importarExpediente(archivo);
      setAviso({
        tipo: "exito",
        titulo: `Expediente importado como ${nuevo.folio}`,
        detalle: `"${nuevo.titulo}" quedó guardado en tu archivo local.`,
        expedienteId: nuevo.id,
      });
    } catch (err) {
      setAviso({
        tipo: "error",
        titulo: "No se pudo importar el archivo",
        detalle:
          err instanceof Error && err.message
            ? err.message
            : "Verifica que sea un archivo .json exportado desde Keating.",
      });
    } finally {
      setOcupado(false);
    }
  };

  const confirmarBorrarTodo = async () => {
    try {
      setOcupado(true);
      await borrarTodo();
      setConfirmandoBorrarTodo(false);
      setEliminandoId(null);
      setRenombrandoId(null);
      onDatosBorrados?.();
      setAviso({
        tipo: "exito",
        titulo: "Se borraron todos tus datos locales",
        detalle: "El almacenamiento de expedientes en este navegador quedó vacío.",
      });
    } catch {
      setAviso({
        tipo: "error",
        titulo: "No se pudieron borrar los datos locales",
        detalle: "Intenta de nuevo o limpia el almacenamiento desde tu navegador.",
      });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section aria-labelledby="expedientes-titulo" className="flex flex-col gap-6">
      <input
        ref={importarRef}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        onChange={(ev) => {
          const archivo = ev.target.files?.[0];
          if (archivo) void manejarImportarArchivo(archivo);
          ev.target.value = "";
        }}
      />

      {/* Cabecera */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-linea">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-oro">
            Archivo local
          </span>
          <h1
            id="expedientes-titulo"
            className="m-0 font-serif text-[32px] sm:text-[36px] font-semibold tracking-[-0.015em] text-tinta leading-tight"
          >
            Expedientes
          </h1>
          <p className="m-0 text-kt-base text-tinta-suave">
            {cargando
              ? "Leyendo tus expedientes guardados en esta computadora…"
              : expedientes.length === 0
                ? "Tus contratos revisados se archivan aquí con folio consecutivo."
                : `${expedientes.length} ${expedientes.length === 1 ? "expediente guardado" : "expedientes guardados"} solo en esta computadora.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAbrirBuscar}
            aria-label="Abrir paleta de búsqueda"
            className="inline-flex items-center gap-2 min-h-[34px] px-3 rounded-kt-sm border border-linea bg-papel text-[12.5px] text-tinta-suave hover:border-oro hover:text-tinta transition-colors"
          >
            <span>Buscar</span>
            <kbd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[3px] border border-linea bg-marfil text-tinta-suave">
              ⌘K
            </kbd>
          </button>
          <Button
            variant="secundario"
            size="sm"
            disabled={ocupado}
            onClick={() => importarRef.current?.click()}
          >
            Importar archivo
          </Button>
          <Button variant="primario" size="sm" onClick={onNuevoContrato}>
            Nuevo contrato
          </Button>
        </div>
      </header>

      {/* Aviso de resultado */}
      {aviso && (
        <Aviso
          tipo={aviso.tipo}
          titulo={aviso.titulo}
          detalle={
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {aviso.detalle && <span>{aviso.detalle}</span>}
              {aviso.expedienteId && (
                <button
                  type="button"
                  onClick={() => onAbrirExpediente(aviso.expedienteId!)}
                  className="border-0 bg-transparent p-0 font-medium text-azul-tinta underline hover:opacity-80"
                >
                  Abrir expediente →
                </button>
              )}
            </div>
          }
          onClose={() => setAviso(null)}
        />
      )}

      {/* Barra de búsqueda y filtro por dictamen */}
      {expedientes.length > 0 && (
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-[440px]">
            <label htmlFor="expedientes-busqueda" className="sr-only">
              Buscar por folio, título, rol o cláusula
            </label>
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-suave"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="expedientes-busqueda"
              type="search"
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              placeholder="Filtrar por folio, título, rol o cláusula…"
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-kt-sm bg-papel border border-linea text-kt-sm text-tinta placeholder:text-tinta-suave/75 hover:border-oro/65 focus:border-oro transition-colors"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar por dictamen"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-kt-sm border border-linea bg-papel p-1"
          >
            {OPCIONES_FILTRO.map((opt) => {
              const activo = filtro === opt.valor;
              return (
                <button
                  key={opt.valor}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setFiltro(opt.valor)}
                  className={[
                    "inline-flex items-center gap-1.5 min-h-[28px] px-2.5 rounded-[3px] border-0 text-[12.5px] transition-colors",
                    activo
                      ? "bg-marfil text-tinta font-semibold shadow-[inset_0_0_0_1px_var(--color-oro)]"
                      : "bg-transparent text-tinta-suave hover:text-tinta hover:bg-marfil/60",
                  ].join(" ")}
                >
                  <span>{opt.etiqueta}</span>
                  <span className="font-mono text-[10.5px] text-tinta-suave">
                    {conteos[opt.valor]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Contenido principal */}
      {cargando ? (
        <GlassCard padding="md" className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center gap-4 py-3 border-b last:border-b-0 border-linea"
            >
              <Skeleton width={64} height={15} rounded="sm" />
              <div className="flex-1 flex flex-col gap-1.5">
                <Skeleton width="44%" height={16} rounded="sm" />
                <Skeleton width="26%" height={12} rounded="sm" />
              </div>
              <Skeleton width={82} height={22} rounded="sm" />
              <Skeleton width={56} height={15} rounded="sm" />
            </div>
          ))}
        </GlassCard>
      ) : expedientes.length === 0 ? (
        <GlassCard
          padding="lg"
          animate
          className="border-t-2 border-t-oro flex flex-col items-center text-center gap-4 py-12"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-oro">
            Archivo vacío
          </span>
          <h2 className="m-0 font-serif text-[25px] font-semibold text-tinta">
            Todavía no hay expedientes guardados
          </h2>
          <p className="m-0 text-kt-base text-tinta-suave max-w-[48ch]">
            Sube un contrato desde Inicio para recibir su dictamen y análisis por cláusula, o importa un expediente respaldado en formato <span className="font-mono text-tinta">.json</span>.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Button variant="primario" size="md" onClick={onNuevoContrato}>
              Subir primer contrato
            </Button>
            <Button
              variant="secundario"
              size="md"
              onClick={() => importarRef.current?.click()}
            >
              Importar archivo (.json)
            </Button>
          </div>
        </GlassCard>
      ) : filtrados.length === 0 ? (
        <GlassCard padding="lg" className="flex flex-col items-start gap-3">
          <h2 className="m-0 font-serif text-[21px] font-semibold text-tinta">
            Ningún expediente coincide con tu filtro
          </h2>
          <p className="m-0 text-kt-sm text-tinta-suave">
            Prueba con otro término de búsqueda o cambia el filtro de dictamen.
          </p>
          <Button
            variant="secundario"
            size="sm"
            onClick={() => {
              setConsulta("");
              setFiltro("todos");
            }}
          >
            Limpiar filtros
          </Button>
        </GlassCard>
      ) : (
        <div className="rounded-kt bg-papel border border-linea border-t-2 border-t-oro shadow-[var(--papel-sombra)] overflow-hidden">
          {/* Encabezado de columnas en escritorio */}
          <div className="hidden lg:grid lg:grid-cols-[96px_minmax(0,1.7fr)_130px_110px_124px_88px_196px] gap-3 items-center px-4 py-2.5 border-b border-linea bg-marfil/65 font-mono text-[10.5px] uppercase tracking-[0.08em] text-tinta-suave">
            <span>Folio</span>
            <span>Título</span>
            <span>Rol</span>
            <span>Fecha</span>
            <span>Dictamen</span>
            <span className="text-right">Índice</span>
            <span className="text-right">Acciones</span>
          </div>

          <ul className="m-0 p-0 list-none divide-y divide-linea">
            {filtrados.map((exp) => {
              const analizado = tieneDictamen(exp);
              const editando = renombrandoId === exp.id;
              const eliminando = eliminandoId === exp.id;

              return (
                <li
                  key={exp.id}
                  className="px-4 py-3.5 transition-colors hover:bg-marfil/45"
                >
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-[96px_minmax(0,1.7fr)_130px_110px_124px_88px_196px] lg:items-center">
                    {/* Folio */}
                    <div className="flex items-center justify-between lg:justify-start gap-2">
                      <span className="font-mono text-[12.5px] font-medium text-oro tracking-[0.04em]">
                        {exp.folio}
                        {exp.version > 1 && (
                          <span className="ml-1 text-[10.5px] text-tinta-suave">
                            v{exp.version}
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-[11px] text-tinta-suave lg:hidden">
                        {formatearFechaCorta(exp.actualizado)}
                      </span>
                    </div>

                    {/* Título (o editor de renombre) */}
                    <div className="min-w-0">
                      {editando ? (
                        <form
                          className="flex flex-wrap items-center gap-1.5"
                          onSubmit={(ev) => {
                            ev.preventDefault();
                            void guardarRenombre(exp.id);
                          }}
                        >
                          <label
                            htmlFor={`renombrar-${exp.id}`}
                            className="sr-only"
                          >
                            Nuevo título del expediente {exp.folio}
                          </label>
                          <input
                            id={`renombrar-${exp.id}`}
                            type="text"
                            autoFocus
                            value={tituloEditado}
                            onChange={(ev) => setTituloEditado(ev.target.value)}
                            onKeyDown={(ev) => {
                              if (ev.key === "Escape") {
                                setRenombrandoId(null);
                              }
                            }}
                            className="flex-1 min-w-[160px] min-h-[32px] px-2.5 py-1 rounded-kt-sm bg-marfil border border-oro text-kt-sm text-tinta"
                          />
                          <Button
                            type="submit"
                            variant="primario"
                            size="sm"
                            disabled={ocupado || !tituloEditado.trim()}
                          >
                            Guardar
                          </Button>
                          <Button
                            type="button"
                            variant="fantasma"
                            size="sm"
                            onClick={() => setRenombrandoId(null)}
                          >
                            Cancelar
                          </Button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAbrirExpediente(exp.id)}
                          className="group border-0 bg-transparent p-0 text-left max-w-full"
                        >
                          <span className="block font-serif text-[18px] font-semibold leading-snug text-tinta group-hover:text-azul-tinta group-hover:underline truncate">
                            {exp.titulo}
                          </span>
                          <span className="block text-[12px] text-tinta-suave">
                            <span className="font-mono">
                              {exp.contrato.clausulas.length}
                            </span>{" "}
                            cláusulas
                            {exp.defensas.length > 0 && (
                              <>
                                {" · "}
                                <span className="font-mono">
                                  {exp.defensas.length}
                                </span>{" "}
                                {exp.defensas.length === 1
                                  ? "defensa"
                                  : "defensas"}
                              </>
                            )}
                            {exp.veredicto && " · con sentencia"}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Rol */}
                    <div className="text-[13px] text-tinta-suave truncate">
                      <span className="lg:hidden font-mono text-[10.5px] uppercase tracking-[0.06em] mr-1.5">
                        Rol:
                      </span>
                      {exp.rol || "Sin rol"}
                    </div>

                    {/* Fecha (escritorio) */}
                    <div className="hidden lg:block font-mono text-[12px] text-tinta-suave">
                      {formatearFechaCorta(exp.actualizado)}
                    </div>

                    {/* Dictamen */}
                    <div className="flex items-center justify-between lg:justify-start gap-2">
                      <DictamenBadge
                        dictamen={exp.dictamen}
                        analizado={analizado}
                      />
                      <span className="font-mono text-[13px] font-medium text-tinta lg:hidden">
                        {analizado ? `${exp.indice}/100` : "—"}
                      </span>
                    </div>

                    {/* Índice (escritorio) */}
                    <div className="hidden lg:flex flex-col items-end gap-1">
                      <span className="font-mono text-[13.5px] font-medium text-tinta">
                        {analizado ? `${exp.indice}/100` : "—"}
                      </span>
                      <div
                        aria-hidden="true"
                        className="h-[2.5px] w-14 rounded-full bg-linea overflow-hidden"
                      >
                        <div
                          className={`h-full ${
                            analizado
                              ? CLASE_INDICE_DICTAMEN[exp.dictamen]
                              : "bg-linea"
                          }`}
                          style={{
                            width: analizado ? `${exp.indice}%` : "0%",
                          }}
                        />
                      </div>
                    </div>

                    {/* Acciones */}
                    <div className="flex flex-wrap items-center lg:justify-end gap-1.5">
                      <Button
                        variant="fantasma"
                        size="sm"
                        disabled={ocupado}
                        onClick={() => iniciarRenombrar(exp)}
                        aria-label={`Renombrar expediente ${exp.folio}`}
                      >
                        Renombrar
                      </Button>
                      <Button
                        variant="fantasma"
                        size="sm"
                        disabled={ocupado}
                        onClick={() => void manejarExportar(exp)}
                        aria-label={`Exportar expediente ${exp.folio}`}
                      >
                        Exportar
                      </Button>
                      <Button
                        variant="fantasma"
                        size="sm"
                        disabled={ocupado}
                        onClick={() => {
                          setRenombrandoId(null);
                          setEliminandoId(eliminando ? null : exp.id);
                        }}
                        aria-label={`Eliminar expediente ${exp.folio}`}
                        className="text-riesgo-alto enabled:hover:text-riesgo-alto enabled:hover:bg-riesgo-alto/10"
                      >
                        Eliminar
                      </Button>
                    </div>
                  </div>

                  {/* Confirmación de eliminación en segundo paso */}
                  {eliminando && (
                    <div
                      role="alert"
                      className="mt-3 rounded-kt-sm border border-riesgo-alto/45 bg-riesgo-alto/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <p className="m-0 text-kt-sm text-tinta">
                        ¿Eliminar el expediente{" "}
                        <span className="font-mono font-medium text-riesgo-alto">
                          {exp.folio}
                        </span>{" "}
                        (<span className="font-medium">{exp.titulo}</span>)? Esta acción no se puede deshacer.
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="peligro"
                          size="sm"
                          disabled={ocupado}
                          onClick={() => void confirmarEliminar(exp)}
                        >
                          Sí, eliminar
                        </Button>
                        <Button
                          variant="secundario"
                          size="sm"
                          onClick={() => setEliminandoId(null)}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Almacenamiento local y Borrar todos mis datos */}
      <footer className="rounded-kt border border-linea bg-papel/75 p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1 max-w-[66ch]">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-tinta-suave">
              Almacenamiento en tu computadora
            </span>
            <p className="m-0 text-[12.5px] text-tinta-suave leading-relaxed">
              {AVISO_ALMACEN}
            </p>
          </div>

          <Button
            variant="secundario"
            size="sm"
            disabled={ocupado || expedientes.length === 0}
            disabledReason="No hay expedientes guardados para borrar"
            onClick={() => setConfirmandoBorrarTodo((v) => !v)}
            className="border-riesgo-alto/40 text-riesgo-alto enabled:hover:border-riesgo-alto enabled:hover:bg-riesgo-alto/10 shrink-0"
          >
            Borrar todos mis datos
          </Button>
        </div>

        {confirmandoBorrarTodo && expedientes.length > 0 && (
          <div
            role="alert"
            className="rounded-kt-sm border border-riesgo-alto/50 bg-riesgo-alto/8 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="m-0 text-kt-sm text-tinta">
              Se borrarán permanentemente{" "}
              <strong className="font-semibold text-riesgo-alto">
                {expedientes.length}{" "}
                {expedientes.length === 1 ? "expediente" : "expedientes"}
              </strong>{" "}
              guardados en este navegador. Si deseas conservarlos, expórtalos antes.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="peligro"
                size="sm"
                disabled={ocupado}
                onClick={() => void confirmarBorrarTodo()}
              >
                Confirmar borrado total
              </Button>
              <Button
                variant="secundario"
                size="sm"
                onClick={() => setConfirmandoBorrarTodo(false)}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </footer>
    </section>
  );
}
