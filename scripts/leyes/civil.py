#!/usr/bin/env python3
"""Genera data/leyes/ccf.jsonl y data/leyes/ccj.jsonl a partir de los PDF oficiales.

Uso (desde la raíz del repo):
    python scripts/leyes/civil.py            # descarga si falta y parsea
    python scripts/leyes/civil.py --refresh  # vuelve a descargar las fuentes

El texto legal sale SOLO de los PDF oficiales descargados en data/leyes/_fuentes/civil/.
"""
import argparse
import json
import re
import sys
import urllib.request
from pathlib import Path

import pymupdf

RAIZ = Path(__file__).resolve().parents[2]
FUENTES = RAIZ / "data" / "leyes" / "_fuentes" / "civil"
SALIDA = RAIZ / "data" / "leyes"
MAX_CHARS = 2500

LEYES = {
    "CCF": {
        "pdf": "ccf.pdf",
        "url": "https://www.diputados.gob.mx/LeyesBiblio/pdf/CCF.pdf",
        "nombre": "Código Civil Federal",
        "jurisdiccion": "federal",
        "ultima_reforma": None,  # se lee del encabezado del PDF
        "fin": re.compile(r"^ARTICULOS TRANSITORIOS\s*$"),
    },
    "CCJ": {
        "pdf": "ccj.pdf",
        "url": "https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/C%C3%B3digos/"
        "Documentos_PDF-C%C3%B3digos/C%C3%B3digo%20Civil%20del%20Estado%20de%20Jalisco-110725.pdf",
        "nombre": "Código Civil del Estado de Jalisco",
        "jurisdiccion": "jalisco",
        # El PDF no trae leyenda de "última reforma"; se toma el último decreto de su tabla de reformas.
        "ultima_reforma": "Decreto 29574/LXIII/24, Periódico Oficial El Estado de Jalisco, 12 de octubre de 2024",
        "fin": re.compile(r"^TRANSITORIOS\s*$"),
    },
}

# --- Basura del CCF: encabezado de cada página y notas de reforma -----------------
RE_BASURA_CCF = [
    re.compile(r"^CÓDIGO CIVIL FEDERAL\s*$"),
    re.compile(r"^CÁMARA DE DIPUTADOS DEL H\. CONGRESO DE LA UNIÓN\s*$"),
    re.compile(r"^Secretaría General\s*$"),
    re.compile(r"^Secretaría de Servicios Parlamentarios\s*$"),
    re.compile(r"^Última [Rr]eforma DOF"),
    re.compile(r"^\d+ de \d+\s*$"),
    # notas al pie de reforma: "Artículo reformado DOF ...", "Párrafo adicionado DOF ..."
    re.compile(
        r"^(Art[ií]culos?|P[aá]rrafos?|Fracci[oó]n(es)?|Incisos?|Denominaci[oó]n|Cap[ií]tulo|T[ií]tulo|"
        r"Secci[oó]n|Libro|Ep[ií]grafe|Numerales?|Apartado|Base|Subinciso|Primer|Segundo|Tercer|"
        r"[ÚU]ltimo|Penúltimo|Fe de erratas|Reforma|Suspensi[oó]n)\b.*\b(DOF|reformad|adicionad|derogad|erratas)",
        re.I,
    ),
    re.compile(r"^(Reformad[oa]s?|Adicionad[oa]s?|Derogad[oa]s?)\b.*\bDOF\b", re.I),
]

NUM_ART = r"(?P<num>\d+)\s*(?:[ºo°]\.?)?"
SUF = r"(?:[\s\-]*(?P<suf>Bis|Ter|Qu[aá]ter|Quinquies|Sexies|Septies|Octies|Nonies|Decies|[A-Z])(?:\s+(?P<n2>\d+))?)?"
RE_ART = re.compile(r"^\s*Art[ií]culo\s+" + NUM_ART + SUF + r"\s*(?:\.\s*-|\.-|-|\.)\s*(?P<resto>.*)$")
RE_ENC = re.compile(
    r"^(LIBRO|PARTE|T[ÍI]TULO|CAP[ÍI]TULO|SECCI[ÓO]N)\s+([A-ZÁÉÍÓÚÑ]+(?:\s+(?:BIS|TER))?)\s*$"
)
NIVEL = {"LIBRO": 0, "PARTE": 1, "TITULO": 2, "TÍTULO": 2, "CAPITULO": 3, "CAPÍTULO": 3, "SECCION": 4, "SECCIÓN": 4}
ETIQ = {0: "Libro", 1: "Parte", 2: "Título", 3: "Capítulo", 4: "Sección"}
RE_DEROGA = re.compile(r"^\(?\s*(Se\s+deroga|Derogado)\s*\)?\s*\.?\s*$", re.I)


def descargar(clave: str, refresh: bool) -> Path:
    cfg = LEYES[clave]
    destino = FUENTES / cfg["pdf"]
    if destino.exists() and not refresh:
        return destino
    FUENTES.mkdir(parents=True, exist_ok=True)
    print(f"Descargando {cfg['url']}")
    req = urllib.request.Request(cfg["url"], headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=180) as r:
        destino.write_bytes(r.read())
    return destino


def lineas_pdf(ruta: Path):
    """Lista de (linea, es_salto_de_pagina_previo)."""
    doc = pymupdf.open(ruta)
    out = []
    for p in doc:
        out.append(None)  # marcador de página
        out.extend(l.rstrip() for l in p.get_text().split("\n"))
    return out


RE_FECHA_FIN = re.compile(r"\d{4}\s*$")


def filtrar_basura(clave: str, crudas):
    """Quita encabezados de página y notas editoriales (solo CCF); conserva marcadores de página (None)."""
    if clave != "CCF":
        return list(crudas)
    out = []
    en_nota = False  # dentro de un bloque "Nota:" (hasta línea en blanco)
    nota_sigue = False  # el bloque termina en ":" -> también se omite el siguiente párrafo
    continua = False  # nota de reforma partida en varias líneas
    for l in crudas:
        if l is None:
            out.append(None)
            continue
        s = l.strip()
        if en_nota:
            if not s:
                if nota_sigue:
                    nota_sigue = False  # se omite también el siguiente bloque
                    en_nota = True
                    prev_colon = False
                    continue
                en_nota = False
                out.append(l)
                continue
            nota_sigue = s.endswith(":")
            continue
        if continua:
            if s:
                continua = not RE_FECHA_FIN.search(s)
                continue
            continua = False
        if s.startswith("Nota:"):
            en_nota = True
            nota_sigue = s.endswith(":")
            continue
        if not RE_ART.match(l) and any(r.search(s) for r in RE_BASURA_CCF):
            if re.search(r"\bDOF\b", s) and not RE_FECHA_FIN.search(s):
                continua = True
            continue
        out.append(l)
    return out


def limpiar(s: str) -> str:
    s = s.replace(" ", " ")
    return re.sub(r"[ \t]+", " ", s).strip()


def unir_parrafos(lineas):
    """Une líneas cortadas por el PDF en párrafos; los saltos de página no cortan párrafos."""
    parrafos, actual = [], []
    for l in lineas:
        if l is None:  # salto de página
            continue
        if not l.strip() or not re.search(r"\w", l):  # vacía o solo símbolos (p. ej. "|")
            if actual:
                parrafos.append(" ".join(actual))
                actual = []
            continue
        actual.append(limpiar(l))
    if actual:
        parrafos.append(" ".join(actual))
    # Un párrafo que termina sin puntuación y sigue con minúscula es continuación (salto de página).
    res = []
    for p in parrafos:
        if res and not re.search(r"[.:;!?)\"”»]$", res[-1]) and p[:1].islower():
            res[-1] += " " + p
        else:
            res.append(p)
    return res


def partir(texto: str):
    """Fragmentos de <= MAX_CHARS, cortando en saltos de párrafo (o en oraciones si hace falta)."""
    if len(texto) <= MAX_CHARS:
        return [texto]
    trozos = []
    for p in texto.split("\n"):
        if len(p) <= MAX_CHARS:
            trozos.append(p)
            continue
        oraciones = re.split(r"(?<=[.;:])\s+", p)
        cur = ""
        for o in oraciones:
            while len(o) > MAX_CHARS:  # último recurso: corte duro en un espacio
                k = o.rfind(" ", 0, MAX_CHARS)
                k = k if k > 0 else MAX_CHARS
                if cur:
                    trozos.append(cur)
                    cur = ""
                trozos.append(o[:k])
                o = o[k:].lstrip()
            if cur and len(cur) + 1 + len(o) > MAX_CHARS:
                trozos.append(cur)
                cur = o
            else:
                cur = f"{cur} {o}".strip()
        if cur:
            trozos.append(cur)
    frags, cur = [], ""
    for t in trozos:
        if cur and len(cur) + 1 + len(t) > MAX_CHARS:
            frags.append(cur)
            cur = t
        else:
            cur = f"{cur}\n{t}" if cur else t
    if cur:
        frags.append(cur)
    return frags


def previo_continua(lineas, i):
    """True si la línea anterior (no vacía) queda a media oración: la actual es continuación."""
    j = i - 1
    while j >= 0 and (lineas[j] is None or (lineas[j].strip() and not re.search(r"\w", lineas[j]))):
        j -= 1  # salta marcadores de página y líneas sin letras (p. ej. "|")
    if j < 0 or not lineas[j].strip():
        return False
    return not re.search(r"[.;:)\"”»]\s*$", lineas[j]) and not RE_ART.match(lineas[j])


def etiqueta_num(txt):
    t = limpiar(txt)
    return t if re.fullmatch(r"[IVXLC]+", t) else t.title()


def parsear(clave: str, pdf: Path):
    cfg = LEYES[clave]
    crudas = lineas_pdf(pdf)
    if clave == "CCF" and cfg["ultima_reforma"] is None:
        for l in crudas:
            m = l and re.search(r"Última [Rr]eforma (DOF \d\d-\d\d-\d{4})", l)
            if m:
                cfg["ultima_reforma"] = m.group(1)
                break
    lineas = []
    for l in filtrar_basura(clave, crudas):
        if l is not None and cfg["fin"].match(l.strip()) and any(x and RE_ART.match(x) for x in lineas):
            break  # primer encabezado de transitorios tras el articulado: fin del cuerpo
        lineas.append(l)

    ubic = {}
    arts = []  # (numero_texto, [lineas], ubicacion)
    actual = None
    i = 0
    while i < len(lineas):
        l = lineas[i]
        if l is None:
            if actual:
                actual[1].append(None)
            i += 1
            continue
        s = l.strip()
        m = RE_ART.match(l)
        if m and previo_continua(lineas, i):
            m = None  # referencia "Artículo N." partida por el salto de línea, no un artículo nuevo
        if m:
            num = m.group("num")
            suf = m.group("suf")
            if suf:
                suf = suf.capitalize() if len(suf) > 1 else suf
                if suf == "Quater":
                    suf = "Quáter"
                num = f"{num} {suf}" + (f" {m.group('n2')}" if m.group("n2") else "")
            ub = " > ".join(ubic[k] for k in sorted(ubic)) or "Disposiciones preliminares"
            actual = [num, [m.group("resto")], ub]
            arts.append(actual)
            i += 1
            continue
        h = RE_ENC.match(s) if s == s.upper() else None
        if h:
            nivel = NIVEL[h.group(1)]
            nombre = []
            j = i + 1
            while j < len(lineas) and len(nombre) < 3:
                t = lineas[j]
                if t is None:
                    j += 1
                    continue
                if not t.strip() or RE_ART.match(t) or (t.strip() == t.strip().upper() and RE_ENC.match(t.strip())):
                    break
                nombre.append(limpiar(t))
                j += 1
            etiqueta = f"{ETIQ[nivel]} {etiqueta_num(h.group(2))}"
            ubic = {k: v for k, v in ubic.items() if k < nivel}
            ubic[nivel] = etiqueta + (f". {' '.join(nombre)}" if nombre else "")
            actual = None  # el encabezado no forma parte del texto del artículo
            i = j
            continue
        if actual:
            actual[1].append(l)
        i += 1

    registros = []
    for num, ls, ub in arts:
        parrafos = unir_parrafos(ls)
        texto = "\n".join(parrafos).strip()
        if not texto or RE_DEROGA.match(texto):
            continue
        ident = num.replace(" ", "")  # "40 Bis 1" -> "40Bis1"? se conserva legible abajo
        ident = num
        frags = partir(texto)
        for k, f in enumerate(frags, 1):
            registros.append(
                {
                    "id": f"{clave}:{ident}" + (f"#{k}" if k > 1 else ""),
                    "ley": clave,
                    "ley_nombre": cfg["nombre"],
                    "jurisdiccion": cfg["jurisdiccion"],
                    "materia": "civil",
                    "articulo": num,
                    "texto": f,
                    "ubicacion": ub,
                    "fuente_url": cfg["url"],
                    "ultima_reforma": cfg["ultima_reforma"],
                }
            )
    return registros


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true")
    args = ap.parse_args()
    for clave in LEYES:
        pdf = descargar(clave, args.refresh)
        regs = parsear(clave, pdf)
        out = SALIDA / f"{clave.lower()}.jsonl"
        with out.open("w", encoding="utf-8") as f:
            for r in regs:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        n_art = len({r["articulo"] for r in regs})
        print(f"{clave}: {len(regs)} registros, {n_art} artículos -> {out.relative_to(RAIZ)}")


if __name__ == "__main__":
    sys.exit(main())
