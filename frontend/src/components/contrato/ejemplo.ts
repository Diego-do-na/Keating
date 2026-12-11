import { USE_MOCK } from "../../api/client";

const NOMBRE_DEMO_PDF = "arrendamiento_local.pdf";
const NOMBRE_DEMO_TXT = "arrendamiento_local.txt";

const TEXTO_CONTRATO_EJEMPLO = `CONTRATO DE ARRENDAMIENTO DE LOCAL COMERCIAL

CONTRATO DE ARRENDAMIENTO celebrado el 11 de diciembre de 2026 entre:

ARRENDADOR: Industria Quetzal, S. de R.L. de C.V., representada por Valeria Montes Pineda, sociedad constituida en Guadalajara, Jalisco.

ARRENDATARIO: Alimentos Luciérnaga, S.A. de C.V., representada por Mateo Ríos Salazar, con domicilio comercial en Zapopan, Jalisco.

PRIMERA. OBJETO.
La arrendadora entrega en arrendamiento al arrendatario el local comercial 8-A del Centro Comercial Lirio, ubicado en Avenida Vallarta 2480, colonia Jardines, Zapopan, Jalisco, para operar una cafetería bajo el nombre comercial "Café Amanecer".

SEGUNDA. PLAZO.
El contrato tendrá una vigencia de doce meses, iniciando el 1 de enero de 2027 y concluyendo el 31 de diciembre de 2027. Ambas partes podrán solicitar la entrega del local al término del plazo mediante aviso escrito.

TERCERA. RENTA.
El arrendatario pagará una renta mensual de $38,000.00 (treinta y ocho mil pesos 00/100 M.N.), más los impuestos aplicables, dentro de los primeros cinco días naturales de cada mes por transferencia bancaria.

CUARTA. DEPÓSITO.
A la firma, el arrendatario entrega un depósito de $76,000.00 equivalente a dos mensualidades. La arrendadora podrá aplicarlo a rentas vencidas, daños o adeudos y devolverá el saldo dentro de treinta días posteriores a la entrega real del local.

QUINTA. INCREMENTO Y RENOVACIÓN AUTOMÁTICA.
La renta se incrementará anualmente en 12% aunque no exista acuerdo escrito. Si ninguna parte manifiesta inconformidad treinta días antes del vencimiento, el contrato se renovará por doce meses adicionales aplicando el mismo incremento unilateral.

SEXTA. CONSERVACIÓN Y USOS.
El arrendatario mantendrá el local en buen estado, no hará remodelaciones permanentes sin autorización previa y destinará el inmueble únicamente a venta de alimentos y bebidas.

SÉPTIMA. DAÑOS Y PENA CONVENCIONAL.
Por cualquier incumplimiento, incluido retiro anticipado, atraso en pagos o entrega incompleta, el arrendatario pagará una pena convencional equivalente a doce mensualidades completas de renta, además de los daños reales que se acrediten.

OCTAVA. TERMINACIÓN ANTICIPADA.
El arrendatario solo podrá devolver el local antes del plazo si paga la renta de los meses restantes, la pena convencional de la cláusula Séptima y los gastos de promoción del nuevo arrendamiento. El arrendador podrá rescindir por incumplimiento con diez días de aviso.

NOVENA. RENUNCIA DE DERECHOS.
El arrendatario renuncia a oponer prescripción, caducidad, vicios ocultos o defectos del local y a ejercer cualquier acción de reducción de renta, restitución de mejoras o defensa posesoria.

DÉCIMA. RESPONSABILIDAD Y ASEGURAMIENTO.
El arrendatario contratará seguro de responsabilidad civil por $5,000,000.00 y seguro de contenidos por el valor declarado, nombrando al arrendador como beneficiario preferente durante toda la vigencia.

UNDÉCIMA. INFORMACIÓN PERSONAL.
El arrendador podrá solicitar datos comerciales y personales del arrendatario para verificar identidad y solvencia, conservándolos en expedientes físicos o digitales durante cinco años tras concluir el contrato.

DUODÉCIMA. JURISDICCIÓN.
Para toda controversia derivada de este contrato, las partes se someten a los tribunales competentes de Mérida, Yucatán, renunciando a cualquier otro fuero por razón de domicilio o ubicación del inmueble.`;

export const ROL_EJEMPLO_SUGERIDO = "Arrendatario";
export const MAX_ARCHIVO_MB = 25;

/**
 * Obtiene el archivo del contrato de ejemplo:
 * 1. Si no estamos en modo mock, intenta cargar /demo/arrendamiento_local.pdf o .txt si el servidor los expone.
 * 2. Si no existen (o estamos en VITE_USE_MOCK=1), construye un File .txt local válido para api.subirContrato().
 */
export async function obtenerArchivoEjemplo(): Promise<{
  archivo: File;
  origen: "demo" | "respaldo";
}> {
  if (!USE_MOCK) {
    try {
      const resPdf = await fetch(`/demo/${NOMBRE_DEMO_PDF}`);
      const ctPdf = resPdf.headers.get("content-type") ?? "";
      if (resPdf.ok && !ctPdf.includes("text/html")) {
        const buf = await resPdf.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const esPdf =
          bytes.length >= 4 &&
          bytes[0] === 0x25 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x44 &&
          bytes[3] === 0x46;
        if (esPdf) {
          return {
            archivo: new File([buf], NOMBRE_DEMO_PDF, { type: "application/pdf" }),
            origen: "demo",
          };
        }
      }
    } catch {
      // Continuar con respaldo .txt
    }

    try {
      const resTxt = await fetch(`/demo/${NOMBRE_DEMO_TXT}`);
      const ctTxt = resTxt.headers.get("content-type") ?? "";
      if (resTxt.ok && !ctTxt.includes("text/html")) {
        const texto = await resTxt.text();
        if (texto.trim().length >= 100) {
          return {
            archivo: new File([texto], NOMBRE_DEMO_TXT, { type: "text/plain" }),
            origen: "demo",
          };
        }
      }
    } catch {
      // Continuar con texto integrado
    }
  }

  return {
    archivo: new File([TEXTO_CONTRATO_EJEMPLO], NOMBRE_DEMO_TXT, {
      type: "text/plain;charset=utf-8",
    }),
    origen: "respaldo",
  };
}

/** Valida extensión y tamaño antes de enviar el archivo al backend. */
export function validarArchivoContrato(archivo: File): string | null {
  const nombre = archivo.name.toLowerCase();
  const extensionValida = nombre.endsWith(".pdf") || nombre.endsWith(".txt");
  const tipoValido =
    archivo.type === "application/pdf" ||
    archivo.type === "text/plain" ||
    archivo.type === "";

  if (!extensionValida && !tipoValido) {
    return "El formato no es compatible. Sube un contrato en PDF (.pdf) o texto plano (.txt).";
  }
  if (!extensionValida) {
    return "El archivo debe terminar en .pdf o .txt para poder leer sus cláusulas.";
  }
  if (archivo.size === 0) {
    return "El archivo está vacío y no contiene texto para analizar.";
  }
  if (archivo.size > MAX_ARCHIVO_MB * 1024 * 1024) {
    return `El archivo supera el límite de ${MAX_ARCHIVO_MB} MB.`;
  }
  return null;
}

/** Extrae un mensaje claro en español a partir de errores HTTP o de red. */
export function formatearErrorCarga(error: unknown): string {
  if (!(error instanceof Error)) {
    return "Ocurrió un error inesperado al procesar el contrato.";
  }
  const raw = error.message.trim();
  if (!raw) {
    return "El servidor local no devolvió detalles del error.";
  }
  if (raw === "Failed to fetch" || raw.includes("NetworkError")) {
    return "No se pudo conectar con el servidor local de Keating. Verifica que el backend esté corriendo en el puerto 8010.";
  }
  try {
    const parsed = JSON.parse(raw) as { detail?: unknown };
    if (typeof parsed.detail === "string" && parsed.detail.trim()) {
      return parsed.detail.trim();
    }
  } catch {
    // No era JSON; usar texto directo
  }
  return raw;
}

/** Formatea número de cláusula como "CL. 01". */
export function formatoClausulaId(n: number): string {
  return `CL. ${String(n).padStart(2, "0")}`;
}

/** Limpia el extracto quitando el título repetido al inicio del texto si aplica. */
export function extractoClausula(titulo: string, texto: string, max = 160): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  const tituloLimpio = titulo.replace(/\s+/g, " ").trim();
  let cuerpo = limpio;
  if (
    tituloLimpio &&
    limpio.toLowerCase().startsWith(tituloLimpio.toLowerCase()) &&
    limpio.length > tituloLimpio.length + 12
  ) {
    cuerpo = limpio.slice(tituloLimpio.length).replace(/^[\s.:–—-]+/, "").trim();
  }
  if (cuerpo.length <= max) return cuerpo;
  return `${cuerpo.slice(0, max - 1).trimEnd()}…`;
}
