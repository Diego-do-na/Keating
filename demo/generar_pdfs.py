"""Convierte los contratos ficticios de demo a PDF con PyMuPDF."""

from pathlib import Path
import textwrap

import fitz


DEMO = Path(__file__).resolve().parent
CONTRATOS = (
    ("arrendamiento_local.txt", "arrendamiento_local.pdf"),
    ("prestacion_servicios.txt", "prestacion_servicios.pdf"),
)


def envolverse(texto: str, ancho: int = 92) -> list[str]:
    resultado: list[str] = []
    for linea in texto.splitlines():
        if not linea:
            resultado.append("")
        elif linea.startswith(("PRIMERA.", "SEGUNDA.", "TERCERA.", "CUARTA.", "QUINTA.",
                               "SEXTA.", "SÉPTIMA.", "OCTAVA.", "NOVENA.", "DÉCIMA",
                               "UNDÉCIMA.", "DUODÉCIMA.", "DÉCIMA TERCERA.",
                               "DÉCIMA CUARTA.", "VIGÉSIMA")):
            resultado.append(linea)
        else:
            resultado.extend(textwrap.wrap(linea, width=ancho,
                                           break_long_words=False,
                                           break_on_hyphens=False) or [""])
    return resultado


def agregar_pagina(doc: fitz.Document, titulo: str) -> tuple[fitz.Page, float]:
    pagina = doc.new_page(width=612, height=792)
    pagina.insert_text((48, 42), titulo, fontsize=16,
                       fontname="helv", color=(0.08, 0.08, 0.08))
    return pagina, 70


def generar(txt_nombre: str, pdf_nombre: str) -> Path:
    origen = DEMO / txt_nombre
    destino = DEMO / pdf_nombre
    texto = origen.read_text(encoding="utf-8")

    doc = fitz.open()
    titulo = texto.splitlines()[0].strip()
    pagina, y = agregar_pagina(doc, titulo)
    lineas = envolverse(texto)

    for linea in lineas:
        if y > 742:
            pagina, y = agregar_pagina(doc, titulo)

        if linea.startswith(("PRIMERA.", "SEGUNDA.", "TERCERA.", "CUARTA.", "QUINTA.",
                             "SEXTA.", "SÉPTIMA.", "OCTAVA.", "NOVENA.", "DÉCIMA",
                             "UNDÉCIMA.", "DUODÉCIMA.", "DÉCIMA TERCERA.",
                             "DÉCIMA CUARTA.", "VIGÉSIMA")):
            y += 7
            pagina.insert_text((48, y), linea, fontsize=11.5,
                               fontname="hebo", color=(0.12, 0.12, 0.12))
            y += 16
        elif linea == "":
            y += 8
        else:
            pagina.insert_text((48, y), linea, fontsize=10.5,
                               fontname="helv", color=(0.12, 0.12, 0.12))
            y += 14

    doc.set_metadata({
        "title": titulo,
        "author": "Keating - documentos ficticios de demostración",
        "subject": "Contrato mexicano ficticio para evaluación mediante IA",
        "keywords": "demo, ficticio, México, contrato",
    })
    doc.save(destino, garbage=4, deflate=True)
    doc.close()
    return destino


def main() -> None:
    for txt_nombre, pdf_nombre in CONTRATOS:
        destino = generar(txt_nombre, pdf_nombre)
        print(destino)


if __name__ == "__main__":
    main()
