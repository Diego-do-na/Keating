import { useCallback, useEffect, useState } from "react";
import type { Ataque, Contrato } from "./api/types";
import { PaletaBuscar, type AccionNavegacion } from "./components/buscar";
import {
  guardarDefensasContrato,
  guardarJuicioContrato,
  limpiarSesionInforme,
} from "./components/informe";
import { Shell, type SeccionShell } from "./components/shell";
import type { ResultadoDefensa } from "./components/sparring";
import { prefiereMovimientoReducido } from "./components/ui";
import {
  obtenerExpediente,
  useExpedientes,
  type Expediente,
} from "./expedientes";
import { PaginaExpediente } from "./pages/Expediente";
import Expedientes from "./pages/Expedientes";
import Inicio from "./pages/Inicio";
import Juicio from "./pages/Juicio";
import Sparring from "./pages/Sparring";
import Upload from "./pages/Upload";

export type Pantalla = "upload" | "sparring" | "juicio";

export type Vista =
  | { tipo: "inicio" }
  | { tipo: "expedientes" }
  | { tipo: "expediente"; id: string; clausula?: number | null; marca?: number }
  | { tipo: "simulacion"; pantalla: Pantalla };

export interface Sesion {
  expedienteId?: string | null;
  folio?: string | null;
  contrato: Contrato | null;
  rol: string;
  perdidas: number[]; // cláusulas que el usuario perdió en el sparring
  ataques?: Ataque[]; // ataques generados en el sparring (alimenta el contador)
  defendidas?: number[]; // n de los ataques ya defendidos
}

const SESION_VACIA: Sesion = {
  expedienteId: null,
  folio: null,
  contrato: null,
  rol: "",
  perdidas: [],
  ataques: [],
  defendidas: [],
};

function expedienteASesion(exp: Expediente): Sesion {
  const defendidas = exp.defensas.map((d) => d.n);
  const perdidas = exp.defensas
    .filter((d) => d.resultado.puntaje < 60)
    .map((d) => d.n);
  return {
    expedienteId: exp.id,
    folio: exp.folio,
    contrato: exp.contrato,
    rol: exp.rol,
    ataques: exp.ataques,
    defendidas,
    perdidas,
  };
}

function hidratarInformeDesdeExpediente(exp: Expediente): void {
  const mapaDefensas: Record<number, ResultadoDefensa> = {};
  for (const d of exp.defensas) {
    mapaDefensas[d.n] = { ...d.resultado, defensa: d.defensa };
  }
  guardarDefensasContrato(exp.contrato.id, mapaDefensas);
  guardarJuicioContrato(exp.contrato.id, {
    escenario: exp.escenario ?? "",
    veredicto: exp.veredicto ?? null,
  });
}

export default function App() {
  const [vista, setVista] = useState<Vista>({ tipo: "inicio" });
  const [sesion, setSesion] = useState<Sesion>(SESION_VACIA);
  const [buscarAbierto, setBuscarAbierto] = useState(false);

  const { expedientes, cargando } = useExpedientes();

  const sincronizarExpedienteActivo = useCallback((exp: Expediente) => {
    hidratarInformeDesdeExpediente(exp);
    setSesion(expedienteASesion(exp));
  }, []);

  // Mantener sincronizada la sesión cuando el expediente activo cambia o se elimina.
  useEffect(() => {
    if (cargando || !sesion.expedienteId) return;
    const actual = expedientes.find((e) => e.id === sesion.expedienteId);
    if (!actual) {
      limpiarSesionInforme();
      setSesion(SESION_VACIA);
      return;
    }
    if (vista.tipo !== "simulacion") {
      sincronizarExpedienteActivo(actual);
    }
  }, [
    cargando,
    expedientes,
    sesion.expedienteId,
    vista.tipo,
    sincronizarExpedienteActivo,
  ]);

  const abrirExpediente = useCallback(
    (id: string, clausula?: number | null) => {
      setVista({
        tipo: "expediente",
        id,
        clausula: clausula ?? null,
        marca: Date.now(),
      });
      const enLista = expedientes.find((e) => e.id === id);
      if (enLista) {
        sincronizarExpedienteActivo(enLista);
      } else {
        void obtenerExpediente(id)
          .then((exp) => {
            if (exp) sincronizarExpedienteActivo(exp);
          })
          .catch(() => {});
      }
    },
    [expedientes, sincronizarExpedienteActivo],
  );

  const simularExpediente = useCallback(
    async (id: string, pantallaDestino: Pantalla = "sparring") => {
      const fresco =
        (await obtenerExpediente(id).catch(() => undefined)) ??
        expedientes.find((e) => e.id === id);
      if (fresco) {
        sincronizarExpedienteActivo(fresco);
      }
      setVista({ tipo: "simulacion", pantalla: pantallaDestino });
    },
    [expedientes, sincronizarExpedienteActivo],
  );

  const irSimulacion = useCallback((pantalla: Pantalla) => {
    setVista({ tipo: "simulacion", pantalla });
  }, []);

  const cambiarSeccion = useCallback(
    (seccion: SeccionShell) => {
      if (seccion === "inicio") {
        setVista({ tipo: "inicio" });
        return;
      }
      if (seccion === "expedientes") {
        setVista({ tipo: "expedientes" });
        return;
      }
      // Simulación: si hay un expediente abierto o activo, recargarlo y entrar a Sparring.
      if (vista.tipo === "expediente") {
        void simularExpediente(vista.id, "sparring");
        return;
      }
      if (sesion.expedienteId) {
        const destino: Pantalla =
          vista.tipo === "simulacion" ? vista.pantalla : "sparring";
        void simularExpediente(sesion.expedienteId, destino);
        return;
      }
      if (sesion.contrato) {
        setVista({
          tipo: "simulacion",
          pantalla: vista.tipo === "simulacion" ? vista.pantalla : "sparring",
        });
        return;
      }
      setVista({ tipo: "simulacion", pantalla: "upload" });
    },
    [sesion.contrato, sesion.expedienteId, simularExpediente, vista],
  );

  const ejecutarAccionPaleta = useCallback(
    (accion: AccionNavegacion) => {
      if (accion === "inicio") {
        setVista({ tipo: "inicio" });
        return;
      }
      if (accion === "expedientes") {
        setVista({ tipo: "expedientes" });
        return;
      }
      if (sesion.expedienteId) {
        void simularExpediente(sesion.expedienteId, accion);
        return;
      }
      setVista({ tipo: "simulacion", pantalla: accion });
    },
    [sesion.expedienteId, simularExpediente],
  );

  // Cuando la paleta Cmd+K navega a una cláusula específica de un expediente,
  // esperamos a que la hoja monte y desplazamos/activamos esa cláusula.
  useEffect(() => {
    if (vista.tipo !== "expediente" || vista.clausula == null) return;
    const numero = vista.clausula;
    let cancelado = false;
    let intentos = 0;

    const enfocarClausula = () => {
      if (cancelado) return;
      const hallazgo = document.querySelector<HTMLElement>(
        `[data-hallazgo="${numero}"]`,
      );
      const nodoClausula = document.querySelector<HTMLElement>(
        `[data-cl="${numero}"]`,
      );

      if (hallazgo) {
        hallazgo.click();
        return;
      }
      if (nodoClausula) {
        const comportamiento: ScrollBehavior = prefiereMovimientoReducido()
          ? "auto"
          : "smooth";
        nodoClausula.scrollIntoView({
          block: "center",
          behavior: comportamiento,
        });
        nodoClausula.classList.add("ex-activa");
        window.setTimeout(() => {
          nodoClausula.classList.remove("ex-activa");
        }, 1600);
        return;
      }

      if (intentos < 24) {
        intentos += 1;
        window.setTimeout(enfocarClausula, 60);
      }
    };

    const timer = window.setTimeout(enfocarClausula, 40);
    return () => {
      cancelado = true;
      window.clearTimeout(timer);
    };
  }, [vista]);

  const pantallaShell: Pantalla =
    vista.tipo === "simulacion" ? vista.pantalla : "upload";

  const seccionShell: SeccionShell =
    vista.tipo === "inicio"
      ? "inicio"
      : vista.tipo === "expedientes" || vista.tipo === "expediente"
        ? "expedientes"
        : "simulacion";

  const defendidas = sesion.defendidas ?? [];
  const sinDefender = (sesion.ataques ?? []).filter(
    (a) => !defendidas.includes(a.n),
  ).length;

  const expedienteActivo = sesion.expedienteId
    ? expedientes.find((e) => e.id === sesion.expedienteId)
    : undefined;

  const tituloBase = expedienteActivo?.titulo ?? sesion.contrato?.titulo ?? null;
  const tituloContratoShell = tituloBase
    ? sesion.folio
      ? `${sesion.folio} · ${tituloBase}`
      : tituloBase
    : null;

  const claveVista =
    vista.tipo === "expediente"
      ? `expediente:${vista.id}`
      : vista.tipo === "simulacion"
        ? `simulacion:${vista.pantalla}`
        : vista.tipo;

  const propsSimulacion = {
    sesion,
    setSesion,
    ir: irSimulacion,
    onAbrirExpediente: (id: string) => abrirExpediente(id),
  };

  return (
    <>
      <Shell
        pantalla={pantallaShell}
        ir={irSimulacion}
        seccion={seccionShell}
        onCambiarSeccion={cambiarSeccion}
        tituloContrato={tituloContratoShell}
        sinDefender={sinDefender}
      >
        <div key={claveVista} className="kt-tab-enter flex flex-col gap-6 flex-1">
          {vista.tipo === "inicio" && (
            <Inicio
              expedientes={expedientes}
              cargandoExpedientes={cargando}
              onAbrirExpediente={(id) => abrirExpediente(id)}
              onVerExpedientes={() => setVista({ tipo: "expedientes" })}
              onAbrirBuscar={() => setBuscarAbierto(true)}
            />
          )}

          {vista.tipo === "expedientes" && (
            <Expedientes
              expedientes={expedientes}
              cargando={cargando}
              onAbrirExpediente={(id) => abrirExpediente(id)}
              onNuevoContrato={() => setVista({ tipo: "inicio" })}
              onAbrirBuscar={() => setBuscarAbierto(true)}
              onDatosBorrados={() => {
                limpiarSesionInforme();
                setSesion(SESION_VACIA);
              }}
            />
          )}

          {vista.tipo === "expediente" && (
            <PaginaExpediente
              id={vista.id}
              onSimular={(id, pantalla) => void simularExpediente(id, pantalla)}
              onVolver={() => setVista({ tipo: "expedientes" })}
            />
          )}

          {vista.tipo === "simulacion" && vista.pantalla === "upload" && (
            <Upload {...propsSimulacion} />
          )}
          {vista.tipo === "simulacion" && vista.pantalla === "sparring" && (
            <Sparring {...propsSimulacion} />
          )}
          {vista.tipo === "simulacion" && vista.pantalla === "juicio" && (
            <Juicio {...propsSimulacion} />
          )}
        </div>
      </Shell>

      <PaletaBuscar
        abierta={buscarAbierto}
        expedientes={expedientes}
        tieneContratoActivo={Boolean(sesion.contrato)}
        onAbrir={() => setBuscarAbierto(true)}
        onCerrar={() => setBuscarAbierto(false)}
        onSeleccionarExpediente={(id, clausula) => abrirExpediente(id, clausula)}
        onAccion={ejecutarAccionPaleta}
      />
    </>
  );
}
