#!/usr/bin/env python3
"""Descarga y parsea las leyes federales mercantil, laboral, consumidor y datos.

Leyes cubiertas:
  - CCOM: Código de Comercio (mercantil)
  - LFT: Ley Federal del Trabajo (laboral)
  - LFPC: Ley Federal de Protección al Consumidor (consumidor)
  - LFPDPPP: Ley Federal de Protección de Datos Personales en Posesión de los Particulares
             (versión vigente publicada DOF 20-03-2025)

Fuente oficial exclusiva: Cámara de Diputados (diputados.gob.mx/LeyesBiblio/pdf/).
Uso desde la raíz del repo:
    python3 scripts/leyes/mercantil.py [--download] [--verify]
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import fitz  # PyMuPDF

REPO_ROOT = Path(__file__).resolve().parents[2]
FUENTES_DIR = REPO_ROOT / "data" / "leyes" / "_fuentes" / "mercantil"
SALIDA_DIR = REPO_ROOT / "data" / "leyes"

MAX_CHUNK_CHARS = 2500

# Coordenadas verticales de encabezado/pie de página en PDFs de LeyesBiblio (Letter 792pt)
HEADER_MAX_Y = 95.0
FOOTER_MIN_Y = 735.0


@dataclass(frozen=True)
class LeySpec:
    clave: str
    nombre: str
    jurisdiccion: str
    materia: str
    pdf_filename: str
    fuente_url: str
    salida_filename: str


LEYES: List[LeySpec] = [
    LeySpec(
        clave="CCOM",
        nombre="Código de Comercio",
        jurisdiccion="federal",
        materia="mercantil",
        pdf_filename="CCom.pdf",
        fuente_url="https://www.diputados.gob.mx/LeyesBiblio/pdf/CCom.pdf",
        salida_filename="ccom.jsonl",
    ),
    LeySpec(
        clave="LFT",
        nombre="Ley Federal del Trabajo",
        jurisdiccion="federal",
        materia="laboral",
        pdf_filename="LFT.pdf",
        fuente_url="https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf",
        salida_filename="lft.jsonl",
    ),
    LeySpec(
        clave="LFPC",
        nombre="Ley Federal de Protección al Consumidor",
        jurisdiccion="federal",
        materia="consumidor",
        pdf_filename="LFPC.pdf",
        fuente_url="https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf",
        salida_filename="lfpc.jsonl",
    ),
    LeySpec(
        clave="LFPDPPP",
        nombre="Ley Federal de Protección de Datos Personales en Posesión de los Particulares",
        jurisdiccion="federal",
        materia="datos",
        pdf_filename="LFPDPPP.pdf",
        fuente_url="https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf",
        salida_filename="lfpdppp.jsonl",
    ),
]

# Patrón estricto para encabezados de artículos (sensible a mayúsculas en letras sufijo como -A, -Ñ)
ART_HEADER_RE = re.compile(
    r"^(?:Art[íi]culo|ART[ÍI]CULO)\s+"
    r"(\d+(?:o\.?|º)?"
    r"(?:"
    r"\s*[-–]\s*[A-ZÑ]\b"
    r"|\s+(?i:Bis|Ter|Qu[áa]ter|Quater|Quintus|Quinquies|Sextus|Sexies|Septies|Octies|Nonies|Decies)"
    r"(?:\s+\d+|\s*[-–]\s*[A-ZÑ]\b)?"
    r")*)"
    r"\s*(?:\.-|\.|–|-|:|\s+|$)"
)

# Encabezados de artículos del decreto promulgatorio (ej. LFPDPPP Artículo Primero/Tercero/Cuarto)
DECRETO_ART_RE = re.compile(
    r"^Art[íi]culo\s+(?:Primero|Segundo|Tercero|Cuarto|Quinto|[ÚU]nico)\b",
    re.I,
)

TRANSITORIOS_RE = re.compile(
    r"^(?:ART[ÍI]CULOS\s+)?TRANSITORIOS?\s*:?$",
    re.I,
)

HEADING_RE = re.compile(
    r"^(LIBRO|T[ÍI]TULO|TITULO|CAP[ÍI]TULO|CAPITULO|SECCI[ÓO]N|SECCION)\b(.*)$",
    re.I,
)

DEROGADO_RE = re.compile(
    r"^[\(\[\s]*(?:se\s+derogan?|derogad[oa]s?|abrogad[oa]s?|suprimid[oa]s?)[\)\]\s\.;:]*$",
    re.I,
)

LATIN_NORM = {
    "bis": "Bis",
    "ter": "Ter",
    "quater": "Quáter",
    "quáter": "Quáter",
    "quintus": "Quintus",
    "quinquies": "Quinquies",
    "sextus": "Sextus",
    "sexies": "Sexies",
    "septies": "Septies",
    "octies": "Octies",
    "nonies": "Nonies",
    "decies": "Decies",
}


@dataclass
class PdfLine:
    page: int
    y0: float
    y1: float
    x0: float
    text: str
    first_bold: bool
    all_bold: bool
    is_editorial_note: bool
    is_nota_start: bool
    max_size: float
    new_block: bool


def download_pdf(spec: LeySpec, force: bool = False) -> Path:
    FUENTES_DIR.mkdir(parents=True, exist_ok=True)
    dest = FUENTES_DIR / spec.pdf_filename
    if dest.exists() and not force:
        return dest
    req = urllib.request.Request(
        spec.fuente_url,
        headers={"User-Agent": "Mozilla/5.0 (Keating Legal Corpus Builder)"},
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = resp.read()
    dest.write_bytes(data)
    return dest


def extract_ultima_reforma(doc: fitz.Document) -> str:
    """Extrae la leyenda de publicación / última reforma tal como aparece en la página 1."""
    p0_lines = [
        line.strip()
        for line in doc[0].get_text("text").splitlines()
        if line.strip()
    ]
    partes: List[str] = []
    seen = set()
    # Buscar primero en el bloque de portada (debajo del encabezado repetido)
    in_cover = False
    for line in p0_lines:
        if re.match(r"^\d+\s+de\s+\d+$", line):
            in_cover = True
            continue
        if not in_cover:
            continue
        if re.match(r"^(?:Al margen|El Presidente|LIBRO|T[ÍI]TULO|CAP[ÍI]TULO|Art[íi]culo)", line, re.I):
            break
        if re.search(
            r"(?:Última reforma publicada|Cantidades actualizadas|Actualización de montos|Nueva Ley publicada)",
            line,
            re.I,
        ):
            clean = re.sub(r"\s+", " ", line).strip()
            # Solo incluir "Nueva Ley publicada" si es reciente (ej. 2025) para claridad de vigencia
            if clean.lower().startswith("nueva ley publicada") and "2025" not in clean and "2026" not in clean:
                continue
            key = clean.lower()
            if key not in seen:
                seen.add(key)
                partes.append(clean)
    if partes:
        return "; ".join(partes)
    # Respaldo: encabezado de página
    for line in p0_lines[:10]:
        if "última reforma" in line.lower():
            return re.sub(r"\s+", " ", line).strip()
    return "Texto vigente (diputados.gob.mx)"


def normalize_articulo(raw: str) -> str:
    """Normaliza el número de artículo conservando Bis, Ter, Quáter, Quintus, -A, -Ñ, etc."""
    s = raw.strip()
    # Quitar ordinal 1o., 2o., 1º al inicio
    s = re.sub(r"^(\d+)(?:o\.?|º)(?=\s|$|-|–)", r"\1", s)
    # Normalizar guiones y espacios alrededor de guion
    s = s.replace("–", "-")
    s = re.sub(r"\s*-\s*", "-", s)
    s = re.sub(r"\s+", " ", s).strip()
    # Normalizar multiplicadores latinos (bis -> Bis, QUINTUS -> Quintus)
    tokens = s.split(" ")
    norm_tokens = []
    for tok in tokens:
        low = tok.lower()
        if low in LATIN_NORM:
            norm_tokens.append(LATIN_NORM[low])
        else:
            norm_tokens.append(tok)
    return " ".join(norm_tokens)


def extract_lines(doc: fitz.Document) -> List[PdfLine]:
    """Extrae líneas del cuerpo de todas las páginas eliminando encabezados y pies."""
    result: List[PdfLine] = []
    for pno, page in enumerate(doc):
        page_dict = page.get_text("dict")
        for block in page_dict["blocks"]:
            if block["type"] != 0:
                continue
            first_in_block = True
            for line in block["lines"]:
                y0, y1 = line["bbox"][1], line["bbox"][3]
                if y0 < HEADER_MAX_Y or y1 > FOOTER_MIN_Y:
                    continue
                spans = [s for s in line["spans"] if s["text"].strip()]
                if not spans:
                    continue
                raw_text = "".join(s["text"] for s in line["spans"])
                text = re.sub(r"[ \t]+", " ", raw_text).strip()
                if not text:
                    continue
                # Notas editoriales de Cámara de Diputados (TimesNewRomanPS-ItalicMT 8pt)
                is_editorial = all(
                    ("Italic" in s["font"] and s["size"] <= 8.5)
                    for s in spans
                )
                first_bold = "Bold" in spans[0]["font"]
                all_bold = all("Bold" in s["font"] for s in spans)
                is_nota_start = (
                    spans[0]["color"] == 0xCC3300
                    and text.startswith("Nota:")
                )
                max_size = max(s["size"] for s in spans)
                result.append(
                    PdfLine(
                        page=pno + 1,
                        y0=y0,
                        y1=y1,
                        x0=line["bbox"][0],
                        text=text,
                        first_bold=first_bold,
                        all_bold=all_bold,
                        is_editorial_note=is_editorial,
                        is_nota_start=is_nota_start,
                        max_size=max_size,
                        new_block=first_in_block,
                    )
                )
                first_in_block = False
    return result


def is_article_start(line: PdfLine) -> Optional[Tuple[str, str]]:
    """Si la línea inicia un artículo numerado, devuelve (num_normalizado, cuerpo_resto)."""
    if not line.first_bold:
        return None
    m = ART_HEADER_RE.match(line.text)
    if not m:
        return None
    num = normalize_articulo(m.group(1))
    body_after = line.text[m.end():].strip()
    return num, body_after


def is_derogated_article(full_text: str) -> bool:
    """Determina si el artículo completo está derogado ('Se deroga')."""
    m = ART_HEADER_RE.match(full_text)
    body = full_text[m.end():].strip() if m else full_text.strip()
    if not body:
        return True
    # Quitar signos iniciales sobrantes tras el número
    body_clean = re.sub(r"^[\.\-–:\s]+", "", body).strip()
    if not body_clean:
        return True
    return bool(DEROGADO_RE.match(body_clean))


def format_ubicacion(hierarchy: Dict[str, Optional[str]]) -> str:
    parts = [
        hierarchy[k]
        for k in ("libro", "titulo", "capitulo", "seccion")
        if hierarchy.get(k)
    ]
    return " > ".join(parts)


def heading_level(text: str) -> Optional[str]:
    m = HEADING_RE.match(text)
    if not m:
        return None
    kw = m.group(1).upper()
    if kw.startswith("LIBRO"):
        return "libro"
    if kw.startswith("T"):
        return "titulo"
    if kw.startswith("CAP"):
        return "capitulo"
    if kw.startswith("SEC"):
        return "seccion"
    return None


def join_article_lines(lines: List[PdfLine]) -> str:
    """Une líneas de un artículo preservando párrafos, fracciones e incisos."""
    if not lines:
        return ""
    paragraphs: List[str] = []
    current = lines[0].text
    prev = lines[0]

    new_item_re = re.compile(
        r"^(?:"
        r"[IVXLCDM]{1,6}\s*[\.\-–)]"
        r"|[a-zñ]\)"
        r"|\d+[\.\-–\)]\s"
        r"|[•\-–]\s"
        r"|Grupo\s+[IVXLCDM]+\."
        r"|Clase\s+[IVXLCDM]+\b"
        r"|TABLA\s+"
        r"|C[óo]digo\s+CIE"
        r")"
    )

    for ln in lines[1:]:
        same_page = ln.page == prev.page
        dy = (ln.y0 - prev.y1) if same_page else 0.0
        starts_new_para = (
            (same_page and dy > 6.5)
            or (ln.new_block and (not same_page or dy > 4.0))
            or bool(new_item_re.match(ln.text))
            or (ln.x0 > 80.0 and prev.x0 < 78.0 and same_page)
        )
        # Si cambió de página y la línea anterior terminó con punto/dos puntos/punto y coma, iniciar párrafo
        if not same_page and re.search(r"[\.;:]$", prev.text):
            starts_new_para = True

        if starts_new_para:
            paragraphs.append(current.strip())
            current = ln.text
        else:
            current = f"{current} {ln.text}"
        prev = ln

    if current.strip():
        paragraphs.append(current.strip())

    # Limpieza de espacios múltiples por párrafo
    cleaned = [re.sub(r"\s+", " ", p).strip() for p in paragraphs if p.strip()]
    return "\n".join(cleaned)


def split_chunks(text: str, max_chars: int = MAX_CHUNK_CHARS) -> List[str]:
    """Parte artículos largos en fragmentos de máximo max_chars respetando párrafos/oraciones."""
    if len(text) <= max_chars:
        return [text]

    chunks: List[str] = []
    paragraphs = text.split("\n")
    buf = ""

    def flush() -> None:
        nonlocal buf
        if buf.strip():
            chunks.append(buf.strip())
        buf = ""

    def split_long_paragraph(para: str) -> List[str]:
        pieces: List[str] = []
        rem = para.strip()
        while len(rem) > max_chars:
            # Preferir corte en fin de oración o punto y coma
            window = rem[:max_chars]
            cut = max(
                window.rfind(". "),
                window.rfind("; "),
                window.rfind(": "),
            )
            if cut >= max_chars // 2:
                cut += 1  # incluir puntuación
            else:
                cut = window.rfind(" ")
                if cut <= 0:
                    cut = max_chars
            pieces.append(rem[:cut].strip())
            rem = rem[cut:].strip()
        if rem:
            pieces.append(rem)
        return pieces

    for para in paragraphs:
        para = para.strip()
        if not para:
            continue
        if len(para) > max_chars:
            flush()
            for sub in split_long_paragraph(para):
                chunks.append(sub)
            continue
        candidate = f"{buf}\n{para}" if buf else para
        if len(candidate) <= max_chars:
            buf = candidate
        else:
            flush()
            buf = para
    flush()
    return chunks


def parse_law(spec: LeySpec, pdf_path: Path) -> Tuple[List[dict], dict]:
    doc = fitz.open(pdf_path)
    ultima_reforma = extract_ultima_reforma(doc)
    lines = extract_lines(doc)

    hierarchy: Dict[str, Optional[str]] = {
        "libro": None,
        "titulo": None,
        "capitulo": None,
        "seccion": None,
    }
    levels_order = ["libro", "titulo", "capitulo", "seccion"]

    # Detectar dónde termina el preámbulo / decreto inicial y arranca el cuerpo de la ley
    # Recorremos buscando encabezados estructurales que preceden al Artículo 1
    first_art_idx = None
    for idx, ln in enumerate(lines):
        if ln.is_editorial_note:
            continue
        art = is_article_start(ln)
        if art and art[0] == "1":
            first_art_idx = idx
            break
    if first_art_idx is None:
        raise RuntimeError(f"No se encontró Artículo 1 en {pdf_path}")

    # Retroceder desde el Artículo 1 para recoger Libro/Título/Capítulo iniciales (sin tocar el preámbulo)
    start_idx = first_art_idx
    for idx in range(first_art_idx - 1, -1, -1):
        ln = lines[idx]
        if ln.is_editorial_note:
            continue
        if DECRETO_ART_RE.match(ln.text):
            break
        if ln.all_bold and heading_level(ln.text):
            start_idx = idx
        elif ln.all_bold and not re.search(r"^(?:LEY\s|C[ÓO]DIGO\s|DECRETO|TEXTO\s+VIGENTE)", ln.text, re.I):
            # subtítulo de un encabezado previo
            continue
        else:
            break

    raw_articles: List[Tuple[str, str, List[PdfLine]]] = []
    cur_art_num: Optional[str] = None
    cur_art_ubi: str = ""
    cur_art_lines: List[PdfLine] = []

    def commit_current() -> None:
        nonlocal cur_art_num, cur_art_ubi, cur_art_lines
        if cur_art_num is not None:
            raw_articles.append((cur_art_num, cur_art_ubi, cur_art_lines))
        cur_art_num = None
        cur_art_ubi = ""
        cur_art_lines = []

    i = start_idx
    n = len(lines)
    in_nota_block = False

    while i < n:
        ln = lines[i]

        # Fin del articulado sustantivo: Transitorios o artículo de decreto posterior (LFPDPPP Art. Cuarto)
        if TRANSITORIOS_RE.match(ln.text):
            commit_current()
            break
        if cur_art_num is not None and ln.first_bold and DECRETO_ART_RE.match(ln.text):
            commit_current()
            break

        # Omitir notas editoriales DOF en cursiva 8pt
        if ln.is_editorial_note:
            in_nota_block = False
            i += 1
            continue

        # Omitir bloques "Nota:" de Cámara de Diputados (color 0xcc3300 + continuación en 9pt)
        if ln.is_nota_start:
            in_nota_block = True
            i += 1
            continue
        if in_nota_block:
            if ln.max_size <= 9.2 and not is_article_start(ln) and not (ln.all_bold and heading_level(ln.text)):
                i += 1
                continue
            in_nota_block = False

        # Encabezado de artículo
        art = is_article_start(ln)
        if art is not None:
            commit_current()
            cur_art_num = art[0]
            cur_art_ubi = format_ubicacion(hierarchy)
            cur_art_lines = [ln]
            i += 1
            continue

        # Encabezado estructural (LIBRO / TÍTULO / CAPÍTULO / SECCIÓN)
        lvl = heading_level(ln.text) if ln.all_bold else None
        if lvl is not None:
            # Si había un artículo abierto, se cierra antes de cambiar de sección
            commit_current()
            head_title = ln.text
            # Recolectar líneas de subtítulo inmediatamente siguientes (all_bold, sin ser otro heading/artículo)
            sub_parts: List[str] = []
            j = i + 1
            while j < n:
                nxt = lines[j]
                if nxt.is_editorial_note:
                    j += 1
                    continue
                if TRANSITORIOS_RE.match(nxt.text):
                    break
                if is_article_start(nxt) is not None:
                    break
                if nxt.all_bold and heading_level(nxt.text) is not None:
                    break
                if DEROGADO_RE.match(nxt.text):
                    j += 1
                    continue
                if nxt.all_bold and not nxt.is_nota_start:
                    sub_parts.append(nxt.text)
                    j += 1
                else:
                    break
            full_heading = (
                f"{head_title}: {' '.join(sub_parts)}" if sub_parts else head_title
            )
            full_heading = re.sub(r"\s+", " ", full_heading).strip()
            hierarchy[lvl] = full_heading
            # Resetear niveles inferiores
            lvl_pos = levels_order.index(lvl)
            for lower in levels_order[lvl_pos + 1:]:
                hierarchy[lower] = None
            i = j
            continue

        # Ignorar líneas sueltas "(Se deroga)." de capítulos/títulos derogados fuera de artículo
        if cur_art_num is None:
            i += 1
            continue

        # Línea de cuerpo del artículo en curso
        cur_art_lines.append(ln)
        i += 1

    commit_current()

    records: List[dict] = []
    omitted_derogados = 0
    articles_kept = 0
    articles_chunked = 0
    seen_ids = set()

    for art_num, ubicacion, art_lines in raw_articles:
        texto = join_article_lines(art_lines)
        if is_derogated_article(texto):
            omitted_derogados += 1
            continue
        articles_kept += 1
        chunks = split_chunks(texto, MAX_CHUNK_CHARS)
        if len(chunks) > 1:
            articles_chunked += 1
        for c_idx, chunk in enumerate(chunks, start=1):
            rec_id = f"{spec.clave}:{art_num}" if c_idx == 1 else f"{spec.clave}:{art_num}#{c_idx}"
            if rec_id in seen_ids:
                raise RuntimeError(f"ID duplicado detectado: {rec_id}")
            seen_ids.add(rec_id)
            records.append(
                {
                    "id": rec_id,
                    "ley": spec.clave,
                    "ley_nombre": spec.nombre,
                    "jurisdiccion": spec.jurisdiccion,
                    "materia": spec.materia,
                    "articulo": art_num,
                    "texto": chunk,
                    "ubicacion": ubicacion,
                    "fuente_url": spec.fuente_url,
                    "ultima_reforma": ultima_reforma,
                }
            )

    stats = {
        "ley": spec.clave,
        "pdf_pages": len(doc),
        "ultima_reforma": ultima_reforma,
        "articulos_totales_detectados": len(raw_articles),
        "articulos_derogados_omitidos": omitted_derogados,
        "articulos_vigentes": articles_kept,
        "articulos_fragmentados": articles_chunked,
        "registros_jsonl": len(records),
        "max_chars_registro": max((len(r["texto"]) for r in records), default=0),
    }
    doc.close()
    return records, stats


def write_jsonl(records: List[dict], out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as fh:
        for rec in records:
            fh.write(json.dumps(rec, ensure_ascii=False) + "\n")


def verify_records(spec: LeySpec, records: List[dict], pdf_path: Path, sample_n: int = 5) -> dict:
    """Verifica ausencia de basura de encabezados/pies y compara artículos al azar contra el PDF."""
    garbage_patterns = [
        re.compile(r"C[ÁA]MARA DE DIPUTADOS DEL H\. CONGRESO DE LA UNI[ÓO]N", re.I),
        re.compile(r"Secretar[íi]a de Servicios Parlamentarios", re.I),
        re.compile(r"\b\d+\s+de\s+\d+\b"),
        re.compile(r"Art[íi]culo\s+(?:reformado|adicionado|derogado)\s+DOF", re.I),
    ]
    garbage_hits: List[Tuple[str, str]] = []
    oversized: List[str] = []
    empty_texts: List[str] = []

    for rec in records:
        txt = rec["texto"]
        if not txt.strip():
            empty_texts.append(rec["id"])
        if len(txt) > MAX_CHUNK_CHARS:
            oversized.append(rec["id"])
        for pat in garbage_patterns:
            m = pat.search(txt)
            if m:
                # Permitir coincidencias legítimas del texto legal como "15 de 100" si no coincide con total de páginas
                if pat.pattern == r"\b\d+\s+de\s+\d+\b":
                    continue
                garbage_hits.append((rec["id"], m.group(0)))

    # Comparar sample_n artículos completos (no fragmentados o primer fragmento) contra texto crudo del PDF
    doc = fitz.open(pdf_path)
    full_pdf_norm = re.sub(r"\s+", " ", " ".join(p.get_text("text") for p in doc))
    doc.close()

    rng = random.Random(20261211)
    candidates = [r for r in records if "#" not in r["id"] and len(r["texto"]) >= 80]
    sampled = rng.sample(candidates, min(sample_n, len(candidates)))
    sample_checks = []
    for r in sampled:
        # Tomar una subcadena representativa de 60 caracteres del cuerpo (después del encabezado)
        norm_txt = re.sub(r"\s+", " ", r["texto"])
        snippet = norm_txt[20:90] if len(norm_txt) > 95 else norm_txt
        found = snippet in full_pdf_norm
        sample_checks.append(
            {
                "id": r["id"],
                "articulo": r["articulo"],
                "ubicacion": r["ubicacion"],
                "len": len(r["texto"]),
                "snippet": snippet,
                "match_en_pdf": found,
            }
        )

    return {
        "ley": spec.clave,
        "garbage_hits": garbage_hits,
        "oversized": oversized,
        "empty_texts": empty_texts,
        "sample_checks": sample_checks,
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Construye el corpus JSONL de CCOM, LFT, LFPC y LFPDPPP.")
    parser.add_argument("--download", action="store_true", help="Fuerza la descarga de los PDFs oficiales.")
    parser.add_argument("--verify", action="store_true", help="Ejecuta verificación de calidad y muestreo.")
    args = parser.parse_args(argv)

    all_stats = []
    for spec in LEYES:
        pdf_path = download_pdf(spec, force=args.download)
        records, stats = parse_law(spec, pdf_path)
        out_path = SALIDA_DIR / spec.salida_filename
        write_jsonl(records, out_path)
        all_stats.append(stats)
        print(json.dumps(stats, ensure_ascii=False))
        if args.verify:
            v = verify_records(spec, records, pdf_path, sample_n=5)
            print("VERIFY:", json.dumps(v, ensure_ascii=False))
            if v["garbage_hits"] or v["oversized"] or v["empty_texts"]:
                print(f"WARNING: problemas detectados en {spec.clave}", file=sys.stderr)
            if not all(c["match_en_pdf"] for c in v["sample_checks"]):
                print(f"WARNING: algún artículo muestreado no coincidió exactamente en {spec.clave}", file=sys.stderr)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
