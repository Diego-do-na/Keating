"""PDF a texto y división en cláusulas."""
from __future__ import annotations

import re

from .schemas import Clausula

_ORD = (
    r"PRIMERA|SEGUNDA|TERCERA|CUARTA|QUINTA|SEXTA|S[ÉE]PTIMA|OCTAVA|NOVENA|"
    r"D[ÉE]CIMA(?:\s+(?:PRIMERA|SEGUNDA|TERCERA|CUARTA|QUINTA|SEXTA|S[ÉE]PTIMA|OCTAVA|NOVENA))?|"
    r"UND[ÉE]CIMA|DUOD[ÉE]CIMA|VIG[ÉE]SIMA(?:\s+(?:PRIMERA|SEGUNDA|TERCERA|CUARTA|QUINTA))?"
)
# "PRIMERA.", "PRIMERA. OBJETO", "CLÁUSULA 3.", "Cláusula Tercera:", "3. Objeto"
_HEAD = re.compile(
    rf"^\s*(?:(?:CL[ÁA]USULA|Cl[áa]usula)\s+(?:\d{{1,2}}|{_ORD}|[A-ZÁÉÍÓÚ][a-záéíóú]+)|{_ORD}|\d{{1,2}})\s*[\.\:\)–—-]",
)


def pdf_a_texto(data: bytes) -> str:
    import fitz  # PyMuPDF

    with fitz.open(stream=data, filetype="pdf") as doc:
        return "\n".join(page.get_text() for page in doc)


def dividir(texto: str) -> tuple[str, list[Clausula]]:
    """Regresa (preámbulo, cláusulas). Si no encuentra al menos 3 encabezados, divide por párrafos."""
    lineas = texto.replace("\r", "").splitlines()
    marcas = [i for i, l in enumerate(lineas) if _HEAD.match(l)]
    if len(marcas) >= 3:
        preambulo = "\n".join(lineas[: marcas[0]]).strip()
        clausulas = []
        for k, ini in enumerate(marcas):
            fin = marcas[k + 1] if k + 1 < len(marcas) else len(lineas)
            bloque = "\n".join(lineas[ini:fin]).strip()
            clausulas.append(Clausula(n=k + 1, titulo=lineas[ini].strip()[:90], texto=bloque))
        return preambulo, clausulas
    parrafos = [p.strip() for p in re.split(r"\n\s*\n", texto) if len(p.strip()) > 40]
    return "", [Clausula(n=i + 1, titulo=p.splitlines()[0][:90], texto=p) for i, p in enumerate(parrafos)]


def titulo_de(texto: str, nombre_archivo: str) -> str:
    for l in texto.splitlines():
        l = l.strip()
        if len(l) > 12 and "CONTRATO" in l.upper():
            return l[:120]
    return nombre_archivo.rsplit(".", 1)[0]
