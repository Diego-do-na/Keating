// Datos falsos para construir la UI sin backend. Activar con VITE_USE_MOCK=1.
import type { Agente, Ataque, Contrato, DefensaOut, EventoJuicio, Fundamento, InformeIn, InformeOut, Status } from "./types";

// MOCK: fundamentos de ejemplo para la UI; no vienen del índice legal real.
const F_PENA: Fundamento = {
  ley: "CCJ",
  articulo: "1987",
  extracto: "[MOCK] Las partes pueden estipular una pena para el caso de incumplimiento; el juez puede reducirla si es excesiva.",
  fuente_url: "",
  tipo: "ley",
};
const F_COMPETENCIA: Fundamento = {
  ley: "CCF",
  articulo: "1",
  extracto: "[MOCK] Ejemplo de fundamento sobre competencia y sumisión expresa a tribunales.",
  fuente_url: "",
  tipo: "ley",
};

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const CONTRATO: Contrato = {
  id: "demo",
  titulo: "CONTRATO DE ARRENDAMIENTO DE LOCAL COMERCIAL",
  preambulo: "Que celebran Juan Pérez (arrendador) y Comercial XYZ, S.A. de C.V. (arrendatario).",
  clausulas: [
    { n: 1, titulo: "PRIMERA. OBJETO", texto: "El arrendador da en arrendamiento el local ubicado en Av. Patria 100, Zapopan." },
    { n: 2, titulo: "SEGUNDA. RENTA", texto: "La renta mensual será de $25,000.00 pagaderos los primeros 3 días de cada mes." },
    { n: 3, titulo: "TERCERA. PENA CONVENCIONAL", texto: "Por cada día de retraso el arrendatario pagará el 20% de la renta mensual." },
    { n: 4, titulo: "CUARTA. RENUNCIA", texto: "El arrendatario renuncia al derecho de preferencia y a cualquier indemnización por mejoras." },
    { n: 5, titulo: "QUINTA. JURISDICCIÓN", texto: "Las partes se someten a los tribunales de Mérida, Yucatán." },
  ],
};

export async function status(): Promise<Status> {
  return { ollama: true, modelo: "qwen2.5:14b (mock)", modelo_listo: true, modelos: [] };
}

export async function subirContrato(_f: File): Promise<Contrato> {
  await espera(600);
  return CONTRATO;
}

const ATAQUES: Ataque[] = [
  { n: 3, riesgo: "alto", ataque: "Un 20% diario de pena convierte un retraso de una semana en más de una renta completa. Mi cliente lo va a cobrar.", costo_posible: "$35,000 por 7 días de retraso", fundamentos: [F_PENA] },
  { n: 4, riesgo: "alto", ataque: "Renunciaste a las mejoras: todo lo que inviertas en el local se queda conmigo sin pagarte un peso.", costo_posible: "Pérdida total de la inversión en adecuaciones" },
  { n: 5, riesgo: "medio", ataque: "Si hay pleito, vas a litigar en Mérida. Viáticos y abogado local corren por tu cuenta.", costo_posible: "Costos de litigio foráneo", fundamentos: [F_COMPETENCIA] },
  { n: 2, riesgo: "bajo", ataque: "Tres días para pagar es poco margen. Cualquier retraso bancario activa la pena.", costo_posible: "" },
];

export async function ataques(onAtaque: (a: Ataque) => void) {
  for (const a of ATAQUES) {
    await espera(900);
    onAtaque(a);
  }
}

export async function defensa(): Promise<DefensaOut> {
  await espera(1200);
  return {
    replica: "Buen punto sobre la desproporción, pero el juez solo la reduce si la impugnas. Mientras tanto, la cláusula sigue vigente.",
    puntaje: 62,
    redaccion_sugerida: "Por cada día de retraso el arrendatario pagará una pena equivalente al 0.5% de la renta mensual, sin exceder en total el 10% de dicha renta.",
    fundamentos: [F_PENA],
  };
}

export async function juicio(onEvento: (e: EventoJuicio) => void) {
  const turnos: [Agente, string][] = [
    ["actor", "Su Señoría, el arrendatario dejó de pagar tres meses y la cláusula tercera es clara sobre la pena. "],
    ["demandado", "La pena del 20% diario es desproporcionada y excede el valor de la obligación principal. Pedimos su reducción. "],
    ["juez", "El tribunal toma nota. La pena pactada supera la obligación principal, lo que permite moderarla. "],
  ];
  let n = 0;
  for (const [agente, texto] of turnos) {
    n += 1;
    // El mock "alucina" una cita en streaming; turno_validado la quita.
    const enVivo = texto + (agente === "demandado" ? "Véase el art. 9999 del CCJ. " : "");
    for (const palabra of enVivo.split(" ")) {
      await espera(40);
      onEvento({ agente, token: palabra + " " });
    }
    onEvento({ tipo: "turno_validado", agente, n, texto: texto.trim(), fundamentos: agente === "demandado" ? [F_PENA] : [] });
  }
  onEvento({
    tipo: "veredicto",
    prob_actor: 64,
    prob_demandado: 36,
    argumentos_debiles: ["La pena convencional es impugnable por desproporcionada", "Jurisdicción en Mérida es discutible si el inmueble está en Zapopan"],
    clausulas_decisivas: [2, 3],
    resumen: "El arrendador gana el pago de rentas, pero la pena probablemente se reduce.",
    fundamentos: [F_PENA, F_COMPETENCIA],
  });
  onEvento({ tipo: "fin" });
}

export async function informe(body: InformeIn): Promise<InformeOut> {
  // MOCK: documento mínimo para probar el flujo de la UI sin backend.
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const resumen = "[MOCK] Resumen ejecutivo de ejemplo.";
  return { resumen, html: `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>Informe</title></head><body><h1>Informe de preparación</h1><p>${esc(body.rol_usuario)}</p><p>${esc(resumen)}</p></body></html>` };
}
