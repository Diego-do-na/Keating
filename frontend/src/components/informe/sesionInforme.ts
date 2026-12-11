import type { DefensaInforme, Veredicto } from "../../api/types";
import type { ResultadoDefensa } from "../sparring";

export interface EstadoJuicioInforme {
  escenario: string;
  veredicto: Veredicto | null;
}

interface RegistroContratoInforme {
  defensas: Record<number, ResultadoDefensa>;
  juicio: EstadoJuicioInforme;
}

const registros = new Map<string, RegistroContratoInforme>();

function crearRegistroVacio(): RegistroContratoInforme {
  return {
    defensas: {},
    juicio: { escenario: "", veredicto: null },
  };
}

function asegurarRegistro(contratoId: string): RegistroContratoInforme {
  let reg = registros.get(contratoId);
  if (!reg) {
    reg = crearRegistroVacio();
    registros.set(contratoId, reg);
  }
  return reg;
}

export function guardarDefensasContrato(
  contratoId: string,
  resultados: Record<number, ResultadoDefensa>,
): void {
  const reg = asegurarRegistro(contratoId);
  reg.defensas = { ...resultados };
}

export function obtenerDefensasContrato(
  contratoId: string,
): Record<number, ResultadoDefensa> {
  const reg = registros.get(contratoId);
  return reg ? { ...reg.defensas } : {};
}

export function construirDefensasInforme(
  resultados: Record<number, ResultadoDefensa>,
): DefensaInforme[] {
  return Object.entries(resultados)
    .map(([clave, r]) => ({
      n: Number(clave),
      defensa: r.defensa,
      resultado: {
        replica: r.replica,
        puntaje: r.puntaje,
        redaccion_sugerida: r.redaccion_sugerida,
        ...(r.fundamentos ? { fundamentos: r.fundamentos } : {}),
      },
    }))
    .filter((d) => Number.isFinite(d.n))
    .sort((a, b) => a.n - b.n);
}

export function guardarJuicioContrato(
  contratoId: string,
  datos: EstadoJuicioInforme,
): void {
  const reg = asegurarRegistro(contratoId);
  reg.juicio = {
    escenario: datos.escenario,
    veredicto: datos.veredicto,
  };
}

export function obtenerJuicioContrato(contratoId: string): EstadoJuicioInforme {
  const reg = registros.get(contratoId);
  return reg ? { ...reg.juicio } : { escenario: "", veredicto: null };
}

export function limpiarSesionInforme(contratoId?: string): void {
  if (contratoId) {
    registros.delete(contratoId);
    return;
  }
  registros.clear();
}
