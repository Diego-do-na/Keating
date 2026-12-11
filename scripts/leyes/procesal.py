#!/usr/bin/env python3
"""Genera data/leyes/cpcj.jsonl y data/leyes/cnpcf.jsonl a partir de los PDF oficiales.

Uso (desde la raíz del repo):
    python3 scripts/leyes/procesal.py            # descarga si falta y parsea
    python3 scripts/leyes/procesal.py --refresh  # vuelve a descargar las fuentes

El texto legal sale SOLO de los PDF oficiales descargados en data/leyes/_fuentes/procesal/.
Reutiliza los helpers de texto de scripts/leyes/civil.py (unir párrafos, partir fragmentos).
"""
import argparse
import importlib.util
import json
import re
import sys
import urllib.request
from pathlib import Path

import pymupdf

RAIZ = Path(__file__).resolve().parents[2]
FUENTES = RAIZ / "data" / "leyes" / "_fuentes" / "procesal"
SALIDA = RAIZ / "data" / "leyes"

_spec = importlib.util.spec_from_file_location("civil", RAIZ / "scripts" / "leyes" / "civil.py")
civil = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(civil)
limpiar, unir_parrafos, partir, previo_continua = civil.limpiar, civil.unir_parrafos, civil.partir, civil.previo_continua
# El CPCJ trae sufijos en minúscula ("686 ter"), "Artículos 119.-" (typo de la fuente) y "Artículo 303 Una vez..." sin punto.
RE_ART = re.compile(
    civil.RE_ART.pattern.replace(r"Art[ií]culo\s+", r"Art[ií]culos?\s+").replace(
        r"(?:\.\s*-|\.-|-|\.)", r"(?:\.\s*-|\.-|-|\.|(?=\s+(?-i:[A-ZÁÉÍÓÚ])))"
    ),
    re.I,
)
RE_DEROGA = re.compile(r"^\(?\s*(Se\s+deroga|Derogado|Se\s+suprime)\s*\)?\s*\.?\s*$", re.I)

LEYES = {
    "CPCJ": {
        "pdf": "cpcj.pdf",
        "url": "https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/C%C3%B3digos/"
        "Documentos_PDF-C%C3%B3digos/C%C3%B3digo%20de%20Procedimientos%20Civiles%20del%20Estado%20de%20Jalisco-250424.pdf",
        "nombre": "Código de Procedimientos Civiles del Estado de Jalisco",
        "jurisdiccion": "jalisco",
        # Última nota de la tabla de reformas del propio PDF.
        "ultima_reforma": "Declaratoria General de Inconstitucionalidad 9/2022 de la SCJN (art. 66), "
        "con efectos desde el 5 de septiembre de 2023; último decreto de reforma listado: 28327/LXII/21 "
        "declarado inválido a partir del 8 de agosto de 2023",
        "fin": re.compile(r"^TRANSITORIOS\s*$"),
    },
    "CNPCF": {
        "pdf": "cnpcf.pdf",
        "url": "https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPCF.pdf",
        "nombre": "Código Nacional de Procedimientos Civiles y Familiares",
        "jurisdiccion": "federal",
        "ultima_reforma": None,  # se lee del encabezado
        "fin": re.compile(r"^Art[ií]culos Transitorios\s*$"),
    },
}

# Encabezado de página del CNPCF y notas de reforma (se excluyen siempre las líneas "Artículo N").
RE_BASURA = [
    re.compile(r"^CÓDIGO NACIONAL DE PROCEDIMIENTOS CIVILES Y FAMILIARES\s*$"),
    re.compile(r"^CÁMARA DE DIPUTADOS DEL H\. CONGRESO DE LA UNIÓN\s*$"),
    re.compile(r"^Secretaría General\s*$"),
    re.compile(r"^Secretaría de Servicios Parlamentarios\s*$"),
    re.compile(r"^Última [Rr]eforma DOF"),
    re.compile(r"^\d+ de \d+\s*$"),
]
RE_NOTA_REFORMA = re.compile(
    r"^(Art[ií]culos?|P[aá]rrafos?|Fracci[oó]n(es)?|Incisos?|Denominaci[oó]n|Cap[ií]tulo|T[ií]tulo|Secci[oó]n|Libro|"
    r"Ep[ií]grafe|Fe de erratas)\b.*\b(DOF|reformad|adicionad|derogad|erratas)\b.*\d{4}\s*$",
    re.I,
)

ORD = r"(?:prim|segund|terc|cuart|quint|sext|s[eé]ptim|octav|noven|d[eé]cim|vig[eé]sim|[uú]nic|trig[eé]sim)\w*"
RE_ENC = re.compile(
    r"^(LIBRO|T[ÍI]TULO|CAP[ÍI]TULO|SECCI[ÓO]N)\s+"
    r"((?:[IVXLC]+|" + ORD + r")(?:[\s\-]+(?:" + ORD + r"|bis|ter))*)\s*$",
    re.I,
)
NIVEL = {"LIBRO": 0, "TITULO": 1, "CAPITULO": 2, "SECCION": 3}
ETIQ = {0: "Libro", 1: "Título", 2: "Capítulo", 3: "Sección"}


def quitar_acentos(s):
    return s.upper().translate(str.maketrans("ÁÉÍÓÚ", "AEIOU"))


def descargar(clave, refresh):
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


def lineas_pdf(ruta):
    doc = pymupdf.open(ruta)
    out = []
    for p in doc:
        out.append(None)
        out.extend(l.rstrip() for l in p.get_text().split("\n"))
    return out


def filtrar(clave, crudas):
    if clave != "CNPCF":
        return list(crudas)
    out = []
    for l in crudas:
        if l is None:
            out.append(None)
            continue
        s = l.strip()
        if RE_ART.match(l):
            out.append(l)
        elif any(r.search(s) for r in RE_BASURA) or RE_NOTA_REFORMA.match(s):
            continue
        else:
            out.append(l)
    return out


def formato_etiqueta(nivel, num):
    t = limpiar(num).replace("-", " ")
    if re.fullmatch(r"[IVXLC]+( (?i:bis|ter))?", t):
        partes = t.split()
        t = " ".join([partes[0]] + [p.capitalize() for p in partes[1:]])
    else:
        t = t.title()
    return f"{ETIQ[nivel]} {t}"


def parsear(clave, pdf):
    cfg = LEYES[clave]
    crudas = lineas_pdf(pdf)
    if cfg["ultima_reforma"] is None:
        for l in crudas:
            m = l and re.search(r"Última [Rr]eforma (?:publicada )?(DOF \d\d-\d\d-\d{4})", l)
            if m:
                cfg["ultima_reforma"] = m.group(1)
                break
    lineas = []
    for l in filtrar(clave, crudas):
        if l is not None and cfg["fin"].match(l.strip()) and any(x and RE_ART.match(x) for x in lineas):
            break
        lineas.append(l)

    ubic = {}
    arts = []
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
            m = None
        if m:
            num = m.group("num")
            suf = m.group("suf")
            if suf:
                suf = suf.capitalize() if len(suf) > 1 else suf
                if suf == "Quater":
                    suf = "Quáter"
                num = f"{num} {suf}" + (f" {m.group('n2')}" if m.group("n2") else "")
            ub = " > ".join(ubic[k] for k in sorted(ubic)) or "Disposiciones generales"
            actual = [num, [m.group("resto")], ub]
            arts.append(actual)
            i += 1
            continue
        h = RE_ENC.match(s)
        # El encabezado va solo en su línea y la anterior termina oración (no es referencia en el texto).
        if h and not previo_continua(lineas, i):
            nivel = NIVEL[quitar_acentos(h.group(1))]
            nombre = []
            j = i + 1
            while j < len(lineas) and len(nombre) < 3:
                t = lineas[j]
                if t is None:
                    j += 1
                    continue
                if not t.strip() and not nombre:
                    k = j + 1
                    while k < len(lineas) and (lineas[k] is None or not lineas[k].strip()):
                        k += 1
                    if k < len(lineas) and not RE_ART.match(lineas[k]) and not RE_ENC.match(lineas[k].strip()):
                        j = k  # el nombre del encabezado viene tras una línea en blanco
                        continue
                    break
                if not t.strip():
                    # nombre partido en dos bloques: "Del Procedimiento ...\n\nde los Jueces de Paz"
                    k = j + 1
                    while k < len(lineas) and (lineas[k] is None or not lineas[k].strip()):
                        k += 1
                    if nombre and k < len(lineas) and lineas[k][:1].islower() and not nombre[-1].endswith("."):
                        j = k
                        continue
                    break
                if RE_ART.match(t) or RE_ENC.match(t.strip()):
                    break
                nombre.append(limpiar(t))
                j += 1
            ubic = {k: v for k, v in ubic.items() if k < nivel}
            ubic[nivel] = formato_etiqueta(nivel, h.group(2)) + (f". {' '.join(nombre)}" if nombre else "")
            actual = None
            i = j
            continue
        if actual:
            actual[1].append(l)
        i += 1

    registros = []
    for num, ls, ub in arts:
        texto = "\n".join(unir_parrafos(ls)).strip()
        if not texto or RE_DEROGA.match(texto):
            continue
        for k, f in enumerate(partir(texto), 1):
            registros.append(
                {
                    "id": f"{clave}:{num}" + (f"#{k}" if k > 1 else ""),
                    "ley": clave,
                    "ley_nombre": cfg["nombre"],
                    "jurisdiccion": cfg["jurisdiccion"],
                    "materia": "procesal",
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
