import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../api/client";
import type { Status } from "../../api/types";
import type { Pantalla } from "../../App";
import { FxFondo } from "../../fx";
import { EstadoConexion } from "../status/EstadoConexion";
import { StatusChip } from "../ui";
import "./shell.css";

export type Tema = "claro" | "noche";
export type SeccionShell = "inicio" | "expedientes" | "simulacion";

const ICONOS = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z",
  expedientes: "M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  simulacion: "M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z",
  colapsar: "M4 5h16v14H4zM9 5v14",
  claro: "M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  noche: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z",
  documento: "M7 3h7l5 5v13H7zM14 3v5h5",
};

function Icono({ d }: { d: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function temaInicial(): Tema {
  try {
    return localStorage.getItem("keating-tema") === "noche" ? "noche" : "claro";
  } catch {
    return "claro";
  }
}

export interface ShellProps {
  pantalla: Pantalla;
  ir: (p: Pantalla) => void;
  tituloContrato: string | null;
  /** Ataques generados que el usuario aún no defiende. */
  sinDefender: number;
  /** Sección principal activa cuando la app enruta Inicio, Expedientes y Simulación. */
  seccion?: SeccionShell;
  /** Manejador opcional para las secciones principales (Inicio, Expedientes, Simulación). */
  onCambiarSeccion?: (s: SeccionShell) => void;
  /** Si es true, pausa el fondo WebGPU mientras el motor local trabaja. */
  ocupado?: boolean;
  children: ReactNode;
}

const rotulo: Partial<Record<string, string>> = {
  upload: "Simulación · Contrato",
  sparring: "Simulación · Sparring",
  juicio: "Simulación · Juzgado",
};

const SUBSECCIONES_SIMULACION: readonly {
  id: Pantalla;
  label: string;
  requiereContrato: boolean;
}[] = [
  { id: "sparring", label: "Sparring", requiereContrato: true },
  { id: "juicio", label: "Juzgado", requiereContrato: true },
];

export function Shell({
  pantalla,
  ir,
  tituloContrato,
  sinDefender,
  seccion,
  onCambiarSeccion,
  ocupado = false,
  children,
}: ShellProps) {
  const [tema, setTema] = useState<Tema>(temaInicial);
  const [manual, setManual] = useState(false);
  const [angosto, setAngosto] = useState(() => window.matchMedia("(max-width: 899px)").matches);
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", tema);
  }, [tema]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 899px)");
    const f = () => setAngosto(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);

  useEffect(() => {
    let vivo = true;
    const leer = () =>
      api.status().then((s) => vivo && setStatus(s)).catch(() => vivo && setStatus(null));
    leer();
    const t = setInterval(leer, 10000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);

  const colapsada = angosto || manual;
  const elegirTema = (nuevo: Tema) => {
    setTema(nuevo);
    try {
      localStorage.setItem("keating-tema", nuevo);
    } catch {
      /* sin almacenamiento: el tema vale solo en esta sesión */
    }
  };

  const activo = !!status?.ollama;
  const seccionActiva: SeccionShell =
    seccion ?? (pantalla === "sparring" || pantalla === "juicio" ? "simulacion" : "simulacion");

  const navegarSeccion = (destino: SeccionShell) => {
    if (onCambiarSeccion) {
      onCambiarSeccion(destino);
      return;
    }
    if (destino === "inicio" || destino === "expedientes") {
      ir("upload");
      return;
    }
    if (tituloContrato) {
      ir(pantalla === "juicio" ? "juicio" : "sparring");
    } else {
      ir("upload");
    }
  };

  const enSimulacion = seccionActiva === "simulacion";

  return (
    <div className="shell" data-collapsed={colapsada ? "" : undefined}>
      <FxFondo habilitado={!ocupado} />

      <aside className="side" aria-label="Barra lateral">
        <div className="side-top">
          <div className="side-brand">
            <svg className="side-logo" viewBox="0 0 40 40" aria-hidden="true">
              <rect x="1" y="1" width="38" height="38" rx="5" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.55" />
              <line x1="14" y1="9" x2="14" y2="31" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              <line x1="14.5" y1="20.5" x2="27" y2="9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="17.5" y1="18.5" x2="27.5" y2="31" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="16" cy="19.6" r="2.1" fill="var(--color-riesgo-alto)" stroke="currentColor" strokeWidth="0.8" />
            </svg>
            <span className="side-wordmark">Keating</span>
          </div>
          {!angosto && (
            <button
              type="button"
              className="side-collapse"
              onClick={() => setManual((m) => !m)}
              aria-label={colapsada ? "Expandir barra lateral" : "Colapsar barra lateral"}
              aria-pressed={manual}
              title={colapsada ? "Expandir barra lateral" : "Colapsar barra lateral"}
            >
              <Icono d={ICONOS.colapsar} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="side-buscar"
          aria-label="Buscar en expedientes y cláusulas"
          title="Buscar (⌘K)"
          onClick={() =>
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true }))
          }
        >
          <Icono d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />
          <span className="nav-label">Buscar</span>
          <kbd className="nav-label">⌘K</kbd>
        </button>

        <nav className="nav" aria-label="Secciones">
          <button
            type="button"
            className="nav-item"
            aria-current={seccionActiva === "inicio" ? "page" : undefined}
            title={colapsada ? "Inicio" : undefined}
            aria-label="Inicio"
            onClick={() => navegarSeccion("inicio")}
          >
            <Icono d={ICONOS.inicio} />
            <span className="nav-label">Inicio</span>
          </button>

          <button
            type="button"
            className="nav-item"
            aria-current={seccionActiva === "expedientes" ? "page" : undefined}
            title={colapsada ? "Expedientes" : undefined}
            aria-label="Expedientes"
            onClick={() => navegarSeccion("expedientes")}
          >
            <Icono d={ICONOS.expedientes} />
            <span className="nav-label">Expedientes</span>
          </button>

          <button
            type="button"
            className="nav-item"
            data-activo={enSimulacion ? "true" : undefined}
            aria-current={enSimulacion && !onCambiarSeccion ? undefined : enSimulacion ? "page" : undefined}
            title={colapsada ? "Simulación" : undefined}
            aria-label={
              sinDefender > 0
                ? `Simulación, ${sinDefender} ataques sin defender`
                : "Simulación"
            }
            onClick={() => navegarSeccion("simulacion")}
          >
            <Icono d={ICONOS.simulacion} />
            <span className="nav-label">Simulación</span>
            {sinDefender > 0 && (
              <span className="nav-badge" aria-hidden="true">
                {sinDefender}
              </span>
            )}
          </button>

          {enSimulacion && (
            <div className="nav-sub" role="group" aria-label="Etapas de simulación">
              {SUBSECCIONES_SIMULACION.map((sub) => {
                const bloqueada = sub.requiereContrato && !tituloContrato;
                const mostrarBadge = sub.id === "sparring" && sinDefender > 0;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    className="nav-sub-item"
                    aria-current={pantalla === sub.id ? "page" : undefined}
                    disabled={bloqueada}
                    title={bloqueada ? "Sube un contrato primero" : undefined}
                    aria-label={
                      mostrarBadge
                        ? `${sub.label}, ${sinDefender} ataques sin defender`
                        : sub.label
                    }
                    onClick={() => ir(sub.id)}
                  >
                    <span>{sub.label}</span>
                    {mostrarBadge && (
                      <span className="nav-badge" aria-hidden="true">
                        {sinDefender}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        <div className="side-foot">
          {!colapsada && (
            <div className="side-estado">
              <StatusChip
                on={activo}
                label={activo ? "Motor local listo" : "Motor local sin conexión"}
              />
              <EstadoConexion />
            </div>
          )}
          {colapsada ? (
            <button
              type="button"
              className="side-btn-compacto"
              onClick={() => elegirTema(tema === "claro" ? "noche" : "claro")}
              aria-label={tema === "claro" ? "Cambiar a tema noche" : "Cambiar a tema claro"}
              title={tema === "claro" ? "Tema noche" : "Tema claro (marfil)"}
            >
              <Icono d={tema === "claro" ? ICONOS.noche : ICONOS.claro} />
            </button>
          ) : (
            <div className="tema-seg" role="group" aria-label="Apariencia">
              <button
                type="button"
                className="tema-opt"
                aria-pressed={tema === "claro"}
                onClick={() => elegirTema("claro")}
              >
                <Icono d={ICONOS.claro} />
                <span>Claro</span>
              </button>
              <button
                type="button"
                className="tema-opt"
                aria-pressed={tema === "noche"}
                onClick={() => elegirTema("noche")}
              >
                <Icono d={ICONOS.noche} />
                <span>Noche</span>
              </button>
            </div>
          )}
          {!colapsada && (
            <p className="side-aviso">
              Simulación con fines de preparación. No constituye asesoría legal.
            </p>
          )}
        </div>
      </aside>

      <div className="main">

        <main className="content">
          <div key={pantalla} className="kt-tab-enter shell-view">
            {children}
          </div>
        </main>

      </div>
    </div>
  );
}
