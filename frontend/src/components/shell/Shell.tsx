import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../api/client";
import type { Status } from "../../api/types";
import type { Pantalla } from "../../App";
import { FxFondo } from "../../fx";
import { EstadoConexion } from "../status/EstadoConexion";
import { KeatingMark, StatusChip } from "../ui";
import "./shell.css";

type Tema = "noche" | "claro";

const ICONOS = {
  upload: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  sparring: "M13 2 4 14h7l-1 8 9-12h-7z",
  juicio: "M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z",
  colapsar: "M4 5h16v14H4zM9 5v14",
  noche: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z",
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
    return localStorage.getItem("keating-tema") === "claro" ? "claro" : "noche";
  } catch {
    return "noche";
  }
}

export interface ShellProps {
  pantalla: Pantalla;
  ir: (p: Pantalla) => void;
  tituloContrato: string | null;
  /** Ataques generados que el usuario aún no defiende. */
  sinDefender: number;
  children: ReactNode;
}

const SECCIONES: { id: Pantalla; label: string; requiereContrato: boolean }[] = [
  { id: "upload", label: "Contrato", requiereContrato: false },
  { id: "sparring", label: "Sparring", requiereContrato: true },
  { id: "juicio", label: "Juicio", requiereContrato: true },
];

export function Shell({ pantalla, ir, tituloContrato, sinDefender, children }: ShellProps) {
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
  const alternarTema = () => {
    const nuevo: Tema = tema === "noche" ? "claro" : "noche";
    setTema(nuevo);
    try {
      localStorage.setItem("keating-tema", nuevo);
    } catch {
      /* sin almacenamiento: el tema vale solo en esta sesión */
    }
  };

  const activo = !!status?.ollama;

  return (
    <div className="shell" data-collapsed={colapsada ? "" : undefined}>
      <div className="blob blob-a" aria-hidden="true" />
      <div className="blob blob-b" aria-hidden="true" />
      <FxFondo />

      <aside className="side" aria-label="Barra lateral">
        <div className="side-top">
          <KeatingMark size={24} wordmark={!colapsada} />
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

        <nav className="nav" aria-label="Secciones">
          {SECCIONES.map((s) => {
            const bloqueada = s.requiereContrato && !tituloContrato;
            const mostrarContador = s.id === "sparring" && sinDefender > 0;
            return (
              <button
                key={s.id}
                type="button"
                className="nav-item"
                aria-current={pantalla === s.id ? "page" : undefined}
                disabled={bloqueada}
                title={bloqueada ? "Sube un contrato primero" : colapsada ? s.label : undefined}
                aria-label={mostrarContador ? `${s.label}, ${sinDefender} ataques sin defender` : s.label}
                onClick={() => ir(s.id)}
              >
                <Icono d={ICONOS[s.id]} />
                <span className="nav-label">{s.label}</span>
                {mostrarContador && (
                  <span className="nav-badge" aria-hidden="true">
                    {sinDefender}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="side-foot">
          <button
            type="button"
            className="side-btn"
            onClick={alternarTema}
            aria-label="Modo noche"
            aria-pressed={tema === "noche"}
            title="Modo noche"
          >
            <Icono d={ICONOS.noche} />
            <span className="nav-label">Modo noche</span>
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <StatusChip
            on={activo}
            label={activo ? "Qwen local activo" : "Ollama no responde"}
            detail={activo ? status?.modelo : undefined}
          />
          <EstadoConexion />
          {tituloContrato && (
            <span className="top-contrato" title={tituloContrato}>
              {tituloContrato}
            </span>
          )}
        </header>
        <main className="content">
          <div key={pantalla} className="kt-tab-enter shell-view">
            {children}
          </div>
        </main>
        <footer className="shell-foot">
          <span>Simulación con fines de preparación. No constituye asesoría legal.</span>
          <span>Tu contrato nunca sale de esta computadora.</span>
        </footer>
      </div>
    </div>
  );
}
