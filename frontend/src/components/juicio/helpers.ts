import type { Agente, Clausula, Contrato } from "../../api/types";

export type LadoProcesal = "actor" | "demandado";

export interface EjemploEscenario {
  etiqueta: string;
  texto: string;
}

export interface TranscripcionSala {
  actor: string[];
  demandado: string[];
  juez: string[];
}

export function crearTranscripcionVacia(): TranscripcionSala {
  return { actor: [], demandado: [], juez: [] };
}

/** Formatea número de cláusula como "Cl. 03". */
export function formatoClausulaId(n: number): string {
  return `Cl. ${String(n).padStart(2, "0")}`;
}

/** Busca una cláusula por su número dentro del contrato cargado. */
export function buscarClausula(
  contrato: Contrato | null,
  n: number,
): Clausula | undefined {
  return contrato?.clausulas.find((c) => c.n === n);
}

/**
 * Infiere si el rol del usuario en el contrato actúa típicamente como Actor o Demandado.
 * El usuario puede cambiar esta asignación en la tarjeta de escenario antes o después del juicio.
 */
export function inferirLadoUsuario(rol: string): LadoProcesal {
  const normalizado = rol
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (!normalizado) return "demandado";

  if (
    normalizado.includes("demandado") ||
    normalizado.includes("arrendatario") ||
    normalizado.includes("inquilino") ||
    normalizado.includes("deudor") ||
    normalizado.includes("cliente") ||
    normalizado.includes("comprador") ||
    normalizado.includes("franquiciatario") ||
    normalizado.includes("prestatario")
  ) {
    return "demandado";
  }

  if (
    normalizado.includes("actor") ||
    normalizado.includes("demandante") ||
    normalizado.includes("arrendador") ||
    normalizado.includes("prestador") ||
    normalizado.includes("proveedor") ||
    normalizado.includes("acreedor") ||
    normalizado.includes("vendedor") ||
    normalizado.includes("franquiciante")
  ) {
    return "actor";
  }

  return "demandado";
}

/** Devuelve 2 escenarios de conflicto sugeridos y clicables según el tipo de contrato. */
export function obtenerEjemplosEscenario(
  contrato: Contrato | null,
): [EjemploEscenario, EjemploEscenario] {
  const textoRef = `${contrato?.titulo ?? ""} ${contrato?.preambulo ?? ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const esServicios =
    textoRef.includes("servicio") ||
    textoRef.includes("prestador") ||
    textoRef.includes("honorario") ||
    textoRef.includes("obra");

  if (esServicios) {
    return [
      {
        etiqueta: "Atraso en entregables y pena",
        texto:
          "El prestador entregó con tres semanas de retraso y el cliente retiene el saldo final exigiendo la pena convencional completa.",
      },
      {
        etiqueta: "Rescisión anticipada sin aviso",
        texto:
          "El cliente da por terminado el contrato de forma unilateral alegando incumplimiento de confidencialidad y solicita el reembolso de los anticipos.",
      },
    ];
  }

  return [
    {
      etiqueta: "Impago de 3 meses y pena",
      texto:
        "El arrendatario dejó de pagar tres meses de renta consecutivos y el arrendador demanda la rescisión más el cobro íntegro de la pena convencional.",
    },
    {
      etiqueta: "Retiro anticipado y mejoras",
      texto:
        "El arrendatario desocupa el local antes del vencimiento por fallas en el inmueble y reclama la devolución del depósito y las mejoras invertidas.",
    },
  ];
}

/** Devuelve la hora local actual en formato 24h (HH:MM). */
export function horaActual(): string {
  return new Date().toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** Extrae un mensaje claro en español de México a partir de errores de red o API. */
export function formatearErrorJuicio(error: unknown): string {
  if (!(error instanceof Error)) {
    return "Ocurrió un error inesperado durante la simulación del juicio.";
  }

  const raw = error.message.trim();
  if (!raw) {
    return "El servidor local cerró la respuesta sin detallar el motivo.";
  }

  if (
    raw === "Failed to fetch" ||
    raw.includes("NetworkError") ||
    raw.includes("Load failed")
  ) {
    return "No se pudo conectar con el servidor local de Keating. Verifica que el backend esté activo en el puerto 8010 y que el motor local esté en ejecución.";
  }

  try {
    const parsed = JSON.parse(raw) as { detail?: unknown };
    if (typeof parsed.detail === "string" && parsed.detail.trim()) {
      return parsed.detail.trim();
    }
  } catch {
    // Respuesta en texto plano
  }

  return raw;
}

export function nombreAgente(agente: Agente): string {
  if (agente === "actor") return "Actor";
  if (agente === "demandado") return "Demandado";
  return "Juez";
}
