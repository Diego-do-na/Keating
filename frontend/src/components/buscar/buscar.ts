import type { Ataque, Riesgo } from "../../api/types";
import type { Dictamen, Expediente } from "../../expedientes";
import { ETIQUETA_DICTAMEN, tieneDictamen } from "../inicio";

export type AccionNavegacion = "inicio" | "expedientes" | "sparring" | "juicio";

export interface ResultadoExpediente {
  tipo: "expediente";
  clave: string;
  expedienteId: string;
  folio: string;
  titulo: string;
  rol: string;
  dictamen: Dictamen;
  analizado: boolean;
  indice: number;
  puntaje: number;
}

export interface ResultadoClausula {
  tipo: "clausula";
  clave: string;
  expedienteId: string;
  folio: string;
  tituloExpediente: string;
  n: number;
  tituloClausula: string;
  extracto: string;
  riesgo?: Riesgo;
  puntaje: number;
}

export interface ResultadoAccion {
  tipo: "accion";
  clave: string;
  accion: AccionNavegacion;
  titulo: string;
  detalle: string;
}

export type ResultadoBusqueda =
  | ResultadoExpediente
  | ResultadoClausula
  | ResultadoAccion;

export interface GruposBusqueda {
  expedientes: ResultadoExpediente[];
  clausulas: ResultadoClausula[];
  acciones: ResultadoAccion[];
}

const PESO_RIESGO: Record<Riesgo, number> = { alto: 3, medio: 2, bajo: 1 };

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function ataquePrincipalPorClausula(ataques: Ataque[]): Map<number, Ataque> {
  const mapa = new Map<number, Ataque>();
  for (const a of ataques) {
    const prev = mapa.get(a.n);
    if (!prev || PESO_RIESGO[a.riesgo] > PESO_RIESGO[prev.riesgo]) {
      mapa.set(a.n, a);
    }
  }
  return mapa;
}

function recortarExtracto(texto: string, primerTermino: string, max = 128): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (limpio.length <= max) return limpio;
  if (!primerTermino) return `${limpio.slice(0, max - 1).trimEnd()}…`;
  const norm = normalizar(limpio);
  const idx = norm.indexOf(primerTermino);
  if (idx < 0 || idx < 36) return `${limpio.slice(0, max - 1).trimEnd()}…`;
  const inicio = Math.max(0, idx - 32);
  const fin = Math.min(limpio.length, inicio + max);
  const prefijo = inicio > 0 ? "…" : "";
  const sufijo = fin < limpio.length ? "…" : "";
  return `${prefijo}${limpio.slice(inicio, fin).trim()}${sufijo}`;
}

export function buscarEnExpedientes(
  expedientes: Expediente[],
  consulta: string,
  opciones: { tieneContratoActivo: boolean },
): GruposBusqueda {
  const qNorm = normalizar(consulta);
  const terminos = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];

  const accionesBase: ResultadoAccion[] = [
    {
      tipo: "accion",
      clave: "accion:inicio",
      accion: "inicio",
      titulo: "Ir a Inicio",
      detalle: "Subir un contrato nuevo o probar el ejemplo",
    },
    {
      tipo: "accion",
      clave: "accion:expedientes",
      accion: "expedientes",
      titulo: "Ver todos los expedientes",
      detalle: "Buscar, filtrar, exportar o importar archivos locales",
    },
    ...(opciones.tieneContratoActivo
      ? ([
          {
            tipo: "accion",
            clave: "accion:sparring",
            accion: "sparring",
            titulo: "Ir a Simulación · Sparring",
            detalle: "Defender cláusulas frente a la contraparte",
          },
          {
            tipo: "accion",
            clave: "accion:juicio",
            accion: "juicio",
            titulo: "Ir a Simulación · Juzgado",
            detalle: "Probar un escenario de conflicto ante el tribunal",
          },
        ] as ResultadoAccion[])
      : []),
  ];

  // Sin texto: muestra expedientes recientes, cláusulas de mayor riesgo y accesos rápidos.
  if (terminos.length === 0) {
    const resExp: ResultadoExpediente[] = expedientes.slice(0, 5).map((e, i) => ({
      tipo: "expediente",
      clave: `exp:${e.id}`,
      expedienteId: e.id,
      folio: e.folio,
      titulo: e.titulo,
      rol: e.rol,
      dictamen: e.dictamen,
      analizado: tieneDictamen(e),
      indice: e.indice,
      puntaje: 100 - i,
    }));

    const resCl: ResultadoClausula[] = [];
    for (const e of expedientes.slice(0, 3)) {
      const mapa = ataquePrincipalPorClausula(e.ataques);
      const ordenadas = [...e.contrato.clausulas].sort((a, b) => {
        const ra = mapa.get(a.n)?.riesgo;
        const rb = mapa.get(b.n)?.riesgo;
        return (rb ? PESO_RIESGO[rb] : 0) - (ra ? PESO_RIESGO[ra] : 0);
      });
      for (const cl of ordenadas) {
        if (resCl.length >= 4) break;
        const at = mapa.get(cl.n);
        if (!at && resCl.length >= 2) continue;
        resCl.push({
          tipo: "clausula",
          clave: `cl:${e.id}:${cl.n}`,
          expedienteId: e.id,
          folio: e.folio,
          tituloExpediente: e.titulo,
          n: cl.n,
          tituloClausula: cl.titulo,
          extracto: recortarExtracto(at ? at.ataque : cl.texto, ""),
          riesgo: at?.riesgo,
          puntaje: at ? PESO_RIESGO[at.riesgo] * 10 : 1,
        });
      }
      if (resCl.length >= 4) break;
    }

    return {
      expedientes: resExp,
      clausulas: resCl,
      acciones: accionesBase,
    };
  }

  // Con texto: puntuar expedientes, cláusulas y acciones.
  const resExp: ResultadoExpediente[] = [];
  const resCl: ResultadoClausula[] = [];

  for (const e of expedientes) {
    const analizado = tieneDictamen(e);
    const dictamenTexto = analizado ? ETIQUETA_DICTAMEN[e.dictamen] : "sin analizar";
    const bolsaExp = normalizar(`${e.folio} ${e.titulo} ${e.rol} ${dictamenTexto}`);

    if (terminos.every((t) => bolsaExp.includes(t))) {
      let puntaje = 10;
      const folioN = normalizar(e.folio);
      const tituloN = normalizar(e.titulo);
      if (folioN === qNorm || folioN.startsWith(qNorm)) puntaje += 40;
      if (tituloN.startsWith(qNorm)) puntaje += 25;
      else if (tituloN.includes(qNorm)) puntaje += 15;
      resExp.push({
        tipo: "expediente",
        clave: `exp:${e.id}`,
        expedienteId: e.id,
        folio: e.folio,
        titulo: e.titulo,
        rol: e.rol,
        dictamen: e.dictamen,
        analizado,
        indice: e.indice,
        puntaje,
      });
    }

    const mapaAtaques = ataquePrincipalPorClausula(e.ataques);
    for (const cl of e.contrato.clausulas) {
      const at = mapaAtaques.get(cl.n);
      const etiquetaN = `cl ${cl.n} cl. ${String(cl.n).padStart(2, "0")} clausula ${cl.n}`;
      const bolsaCl = normalizar(
        `${etiquetaN} ${cl.titulo} ${cl.texto} ${at?.ataque ?? ""} ${at?.costo_posible ?? ""} ${e.folio} ${e.titulo}`,
      );
      if (!terminos.every((t) => bolsaCl.includes(t))) continue;

      let puntaje = at ? PESO_RIESGO[at.riesgo] * 4 : 2;
      const tituloClN = normalizar(cl.titulo);
      if (tituloClN.includes(qNorm)) puntaje += 20;
      if (normalizar(etiquetaN).includes(qNorm)) puntaje += 18;

      const textoBase =
        at && normalizar(at.ataque).includes(terminos[0])
          ? at.ataque
          : cl.texto;

      resCl.push({
        tipo: "clausula",
        clave: `cl:${e.id}:${cl.n}`,
        expedienteId: e.id,
        folio: e.folio,
        tituloExpediente: e.titulo,
        n: cl.n,
        tituloClausula: cl.titulo,
        extracto: recortarExtracto(textoBase, terminos[0]),
        riesgo: at?.riesgo,
        puntaje,
      });
    }
  }

  resExp.sort((a, b) => b.puntaje - a.puntaje);
  resCl.sort((a, b) => b.puntaje - a.puntaje);

  const acciones = accionesBase.filter((ac) => {
    const bolsa = normalizar(`${ac.titulo} ${ac.detalle}`);
    return terminos.every((t) => bolsa.includes(t));
  });

  return {
    expedientes: resExp.slice(0, 6),
    clausulas: resCl.slice(0, 10),
    acciones,
  };
}
