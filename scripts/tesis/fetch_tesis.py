#!/usr/bin/env python3
"""Recolecta tesis del Semanario Judicial de la Federación (sjf2.scjn.gob.mx).

Uso (desde la raíz del repo):
    python scripts/tesis/fetch_tesis.py                  # usa registros semilla
    python scripts/tesis/fetch_tesis.py --registros 2027554,194955
    python scripts/tesis/fetch_tesis.py --registros-file mis_ids.txt

Fuente del texto: SOLO https://sjf2.scjn.gob.mx/detalle/tesis/<registro>.
Nunca inventa tesis ni texto: si el sitio bloquea la consulta (Incapsula),
no escribe registros y sale con código 2.

Salida: data/tesis/tesis.jsonl con líneas:
    {"id": "SCJN:<registro>", "registro_digital": ..., "rubro": ...,
     "texto": ..., "epoca": ..., "instancia": ...,
     "tipo": "jurisprudencia"|"aislada", "fuente_url": ..., "tema": ...}
"""

import argparse
import json
import re
import sys
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SALIDA = RAIZ / "data" / "tesis" / "tesis.jsonl"

BASE = "https://sjf2.scjn.gob.mx/detalle/tesis"
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
      "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36")

# Registros citados por fuentes secundarias (firmas, artículos) como
# EXISTENTES en sjf2, pero cuyo texto aún NO se verificó contra el sitio.
# El script solo los descarga de sjf2; si el sitio bloquea, no escribe nada.
REGISTROS_SEMILLA = [
    # (registro, tema)
    ("2027554", "arrendamiento"),
    ("194955", "arrendamiento"),
    ("2024650", "datos personales"),
    ("2016650", "rescisión administrativa"),
    ("189995", "contratos administrativos"),
    ("2025184", "relación laboral"),
]

RE_BLOQUEO = re.compile(r"incapsula|_Incapsula_Resource|incident_id", re.I)


def descargar_html(registro: str, timeout: int = 30) -> str:
    """Baja el HTML de la ficha de la tesis. Lanza RuntimeError si hay bloqueo."""
    url = f"{BASE}/{registro}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        html = r.read().decode("utf-8", "replace")
    if RE_BLOQUEO.search(html) or len(html) < 5000:
        raise RuntimeError(
            f"sjf2 bloqueó la consulta del registro {registro} "
            "(página de Incapsula o contenido vacío: el sitio exige "
            "navegador con JavaScript; ábrelo manual o reintenta)."
        )
    return html


def extraer(html: str, registro: str) -> dict:
    """Extrae los campos desde el HTML/JSON embebido de la ficha sjf2."""
    def busca(patrones):
        for pat in patrones:
            m = re.search(pat, html, re.S)
            if m:
                return re.sub(r"\s+", " ", m.group(1)).strip()
        return ""

    rubro = busca([r'"rubro"\s*:\s*"((?:[^"\\]|\\.)+)"',
                   r"<h[12][^>]*>(.*?)</h[12]>"])
    texto = busca([r'"texto"\s*:\s*"((?:[^"\\]|\\.)+)"',
                   r'"contenido"\s*:\s*"((?:[^"\\]|\\.)+)"'])
    epoca = busca([r'"epoca"\s*:\s*"((?:[^"\\]|\\.)+)"',
                   r"([A-Z][a-zé]+\s+[ÉÉ]poca)"])
    instancia = busca([r'"instancia"\s*:\s*"((?:[^"\\]|\\.)+)"'])
    tipo = busca([r'"tipo[A-Za-z]*"\s*:\s*"(Jurisprudencia|Aislada)"'])
    if not rubro or not texto:
        raise ValueError(f"registro {registro}: no se halló rubro/texto en la ficha")
    tipo_norm = "jurisprudencia" if tipo.lower().startswith("juris") else "aislada"
    return {
        "id": f"SCJN:{registro}",
        "registro_digital": registro,
        "rubro": rubro,
        "texto": texto,
        "epoca": epoca,
        "instancia": instancia,
        "tipo": tipo_norm,
        "fuente_url": f"{BASE}/{registro}",
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--registros", default="",
                    help="lista separada por comas: 'TEMA:REG' o solo 'REG'")
    ap.add_argument("--registros-file", default="",
                    help="archivo con un registro por línea ('TEMA:REG' o 'REG')")
    ap.add_argument("--tema-default", default="",
                    help="tema para registros sin tema explícito")
    args = ap.parse_args()

    trabajos: list[tuple[str, str]] = list(REGISTROS_SEMILLA)

    def agrega(token: str):
        token = token.strip()
        if not token or token.startswith("#"):
            return
        if ":" in token:
            tema, reg = token.split(":", 1)
            trabajos.append((reg.strip(), tema.strip()))
        else:
            trabajos.append((token, args.tema_default))

    if args.registros:
        trabajos = []
        for tok in args.registros.split(","):
            agrega(tok)
    if args.registros_file:
        trabajos = []
        for linea in Path(args.registros_file).read_text(encoding="utf-8").splitlines():
            agrega(linea)

    vistos, regs = set(), []
    for reg, tema in trabajos:
        if not re.fullmatch(r"\d+", reg) or reg in vistos:
            continue
        vistos.add(reg)
        try:
            html = descargar_html(reg)
            rec = extraer(html, reg)
        except RuntimeError as e:
            print(f"ERROR: {e}", file=sys.stderr)
            return 2
        except ValueError as e:
            print(f"AVISO: se omite. {e}", file=sys.stderr)
            continue
        rec["tema"] = tema
        regs.append(rec)
        print(f"OK {rec['id']} [{rec['tipo']}] {rec['rubro'][:80]}")

    if not regs:
        print("No se verificó ninguna tesis contra sjf2; no se escribió nada.")
        return 2
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    with SALIDA.open("w", encoding="utf-8") as f:
        for rec in regs:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(f"{len(regs)} tesis -> {SALIDA.relative_to(RAIZ)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
