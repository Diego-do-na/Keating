// Glosario civil y mercantil. Cada término cita un artículo cuyo texto se verificó
// contra data/leyes/*.jsonl (CCF = Código Civil Federal, CCOM = Código de Comercio,
// LFPC, LFPDPPP). Las definiciones son breves y prudentes: describen, no dan asesoría.

export interface ReferenciaGlosario {
  ley: "CCF" | "CCOM" | "LFPC" | "LFPDPPP";
  articulo: string;
}

export interface TerminoGlosario {
  id: string;
  termino: string;
  /** Formas en que puede aparecer en el texto (en minúsculas). */
  variantes: string[];
  definicion: string;
  referencias: ReferenciaGlosario[];
}

export const GLOSARIO: TerminoGlosario[] = [
  {
    id: "pena-convencional",
    termino: "Pena convencional",
    variantes: ["pena convencional", "cláusula penal", "clausula penal"],
    definicion:
      "Prestación que las partes pactan de antemano para el caso de que la obligación no se cumpla o no se cumpla como se convino. La ley dice que no puede exceder ni en valor ni en cuantía a la obligación principal.",
    referencias: [{ ley: "CCF", articulo: "1840" }, { ley: "CCF", articulo: "1843" }],
  },
  {
    id: "danos",
    termino: "Daños y perjuicios",
    variantes: ["daños y perjuicios", "daños", "perjuicios"],
    definicion:
      "Daño es la pérdida o menoscabo en el patrimonio por no cumplirse una obligación; perjuicio es la ganancia lícita que se dejó de obtener por el mismo motivo.",
    referencias: [{ ley: "CCF", articulo: "2108" }, { ley: "CCF", articulo: "2109" }],
  },
  {
    id: "incumplimiento",
    termino: "Incumplimiento",
    variantes: ["incumplimiento", "incumplir"],
    definicion:
      "Quien debe una prestación y no la realiza, o no la realiza como se convino, responde por los daños y perjuicios que cause, generalmente desde el vencimiento del plazo.",
    referencias: [{ ley: "CCF", articulo: "2104" }],
  },
  {
    id: "interpelacion",
    termino: "Interpelación",
    variantes: ["interpelación", "interpelacion"],
    definicion:
      "Requerimiento de pago hecho al deudor, de forma judicial o extrajudicial (ante notario o dos testigos), cuando no se fijó plazo para pagar.",
    referencias: [{ ley: "CCF", articulo: "2080" }],
  },
  {
    id: "rescision",
    termino: "Rescisión",
    variantes: ["rescisión", "rescision", "rescindir", "resolución del contrato"],
    definicion:
      "En las obligaciones recíprocas, si una parte no cumple, la otra puede escoger entre exigir el cumplimiento o la resolución (rescisión), con daños y perjuicios en ambos casos.",
    referencias: [{ ley: "CCF", articulo: "1949" }],
  },
  {
    id: "caso-fortuito",
    termino: "Caso fortuito",
    variantes: ["caso fortuito", "fuerza mayor"],
    definicion:
      "Nadie está obligado al caso fortuito salvo que haya dado causa o contribuido a él, haya aceptado expresamente esa responsabilidad o la ley se la imponga.",
    referencias: [{ ley: "CCF", articulo: "2111" }],
  },
  {
    id: "solidaridad",
    termino: "Solidaridad",
    variantes: ["solidario", "solidaria", "solidariamente", "obligado solidario", "solidaridad"],
    definicion:
      "Hay solidaridad pasiva cuando dos o más deudores responden cada uno por la totalidad de la obligación, de modo que el acreedor puede exigírsela a cualquiera de ellos.",
    referencias: [{ ley: "CCF", articulo: "1987" }],
  },
  {
    id: "fianza",
    termino: "Fianza",
    variantes: ["fianza", "fiador"],
    definicion:
      "Contrato por el que una persona se compromete con el acreedor a pagar por el deudor si este no lo hace.",
    referencias: [{ ley: "CCF", articulo: "2794" }],
  },
  {
    id: "arrendamiento",
    termino: "Arrendamiento",
    variantes: ["arrendamiento", "arrendador", "arrendatario"],
    definicion:
      "Contrato en que una parte concede el uso o goce temporal de una cosa y la otra paga por ello un precio cierto.",
    referencias: [{ ley: "CCF", articulo: "2398" }],
  },
  {
    id: "subarrendamiento",
    termino: "Subarrendamiento",
    variantes: ["subarrendar", "subarrendamiento", "subarrendatario"],
    definicion:
      "El arrendatario no puede subarrendar ni ceder sus derechos sin consentimiento del arrendador; si lo hace, responde solidariamente con el subarrendatario por los daños y perjuicios.",
    referencias: [{ ley: "CCF", articulo: "2480" }],
  },
  {
    id: "mejoras",
    termino: "Mejoras",
    variantes: ["mejoras", "mejora"],
    definicion:
      "Obras o adecuaciones que el arrendatario hace en la cosa arrendada. La ley prevé casos en que el arrendador debe pagarlas, por ejemplo si las autorizó y se obligó a ello.",
    referencias: [{ ley: "CCF", articulo: "2423" }],
  },
  {
    id: "deposito",
    termino: "Depósito",
    variantes: ["depósito", "deposito"],
    definicion:
      "Contrato por el que el depositario recibe una cosa que se le confía y se obliga a guardarla para restituirla cuando el depositante la pida.",
    referencias: [{ ley: "CCF", articulo: "2516" }],
  },
  {
    id: "prenda",
    termino: "Prenda",
    variantes: ["prenda"],
    definicion:
      "Derecho real sobre un bien mueble enajenable que garantiza el cumplimiento de una obligación y da preferencia en el pago.",
    referencias: [{ ley: "CCF", articulo: "2856" }],
  },
  {
    id: "hipoteca",
    termino: "Hipoteca",
    variantes: ["hipoteca", "hipotecaria"],
    definicion:
      "Garantía real sobre bienes que no se entregan al acreedor; si la obligación se incumple, da derecho a ser pagado con el valor de esos bienes.",
    referencias: [{ ley: "CCF", articulo: "2893" }],
  },
  {
    id: "mandato",
    termino: "Mandato",
    variantes: ["mandato", "mandatario", "mandante"],
    definicion:
      "Contrato por el que el mandatario se obliga a ejecutar por cuenta del mandante los actos jurídicos que este le encarga.",
    referencias: [{ ley: "CCF", articulo: "2546" }],
  },
  {
    id: "dolo",
    termino: "Dolo",
    variantes: ["dolo"],
    definicion:
      "En los contratos, cualquier sugestión o artificio para inducir a error a una parte o mantenerla en él.",
    referencias: [{ ley: "CCF", articulo: "1815" }],
  },
  {
    id: "lesion",
    termino: "Lesión",
    variantes: ["lucro excesivo", "lesión"],
    definicion:
      "Si alguien explota la ignorancia, inexperiencia o miseria de otro y obtiene un lucro excesivo evidentemente desproporcionado, la parte perjudicada puede pedir la nulidad o la reducción equitativa de su obligación, según la ley.",
    referencias: [{ ley: "CCF", articulo: "17" }],
  },
  {
    id: "sumision-expresa",
    termino: "Sumisión expresa",
    variantes: ["sumisión expresa", "se someten a los tribunales", "someten expresamente"],
    definicion:
      "En materia mercantil, hay sumisión expresa cuando las partes renuncian clara y terminantemente al fuero que la ley les concede y señalan tribunales competentes para una controversia.",
    referencias: [{ ley: "CCOM", articulo: "1093" }],
  },
  {
    id: "contrato-adhesion",
    termino: "Contrato de adhesión",
    variantes: ["contrato de adhesión", "contrato de adhesion"],
    definicion:
      "Documento elaborado unilateralmente por el proveedor, en formatos uniformes, para fijar los términos de un producto o servicio. La Ley Federal de Protección al Consumidor le impone requisitos de forma.",
    referencias: [{ ley: "LFPC", articulo: "85" }],
  },
  {
    id: "aviso-privacidad",
    termino: "Aviso de privacidad",
    variantes: ["aviso de privacidad"],
    definicion:
      "Documento que el responsable pone a disposición de la persona titular para informar quién trata sus datos personales, cuáles y para qué finalidades, y cómo ejercer sus derechos ARCO.",
    referencias: [{ ley: "LFPDPPP", articulo: "2" }, { ley: "LFPDPPP", articulo: "15" }],
  },
];
