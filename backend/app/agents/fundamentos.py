"""Apoyo de RAG para los agentes: recuperar, limpiar citas y armar Fundamento.

Si el índice no existe (o rag falla) todo regresa vacío y los agentes siguen sin fundamentos.
"""
from __future__ import annotations

import asyncio
import re
from typing import Iterable

from .. import rag
from ..schemas import Fundamento

MAX_FRAGMENTOS = 20

_LEY = r"(?:CCJ|CCF|Código(?:\s+(?:Civil|Federal|de\s+Jalisco)){1,4})"
_NUM = r"\d+(?:-[A-Za-z0-9]+)?"
# Cita explícita a un artículo: «CCJ art. 1987», «art. 1987 del CCJ», «artículo 5», «CCJ 1987».
_CITA_EXPLICITA = re.compile(
    rf"(?:{_LEY}\s*(?:art(?:í?culos?)?\.?\s*)?{_NUM}"
    rf"|\bart(?:í?culos?)?\.?\s*{_NUM}(?:\s+(?:del?|de la)\s+{_LEY})?)",
    re.IGNORECASE,
)


async def recuperar(consulta: str, k: int) -> list[rag.Fragmento]:
    """rag.buscar fuera del loop (puede llamar a Ollama); [] ante cualquier fallo."""
    if not consulta or not consulta.strip():
        return []
    try:
        return list(await asyncio.to_thread(rag.buscar, consulta, k))
    except Exception:
        return []


def unir(listas: Iterable[Iterable[rag.Fragmento]], maximo: int = MAX_FRAGMENTOS) -> list[rag.Fragmento]:
    """Une sin repetir (por id, o ley+artículo) conservando el orden."""
    vistos: set[object] = set()
    out: list[rag.Fragmento] = []
    for lista in listas:
        for frag in lista:
            clave = frag.id or (frag.ley, frag.articulo)
            if clave in vistos:
                continue
            vistos.add(clave)
            out.append(frag)
            if len(out) >= maximo:
                return out
    return out


def contexto(frags: Iterable[rag.Fragmento]) -> str:
    try:
        return rag.contexto(list(frags))
    except Exception:
        return ""


def a_fundamento(frag: rag.Fragmento) -> Fundamento:
    extracto = " ".join(frag.texto.split())
    if len(extracto) > 280:
        extracto = extracto[:279].rstrip() + "…"
    return Fundamento(
        ley=frag.ley or frag.ley_nombre,
        articulo=frag.articulo or "",
        extracto=extracto,
        fuente_url=frag.fuente_url or "",
        tipo="tesis" if frag.tipo == "tesis" else "ley",
    )


def depurar(texto: str, permitidos: list[rag.Fragmento]) -> tuple[str, list[rag.Fragmento]]:
    """Quita del texto las citas inválidas; regresa (texto, fragmentos de las citas válidas).

    Sin fragmentos permitidos (sin índice o sin resultados) nada se puede verificar:
    se quita TODA cita explícita a un artículo y todas cuentan como inválidas.
    """
    if not texto:
        return texto, []
    if not permitidos:
        validas, invalidas = [], [m.group(0) for m in _CITA_EXPLICITA.finditer(texto)]
    else:
        try:
            _, validas, invalidas = rag.validar_citas(texto, permitidos)
        except Exception:
            validas, invalidas = [], [m.group(0) for m in _CITA_EXPLICITA.finditer(texto)]
    for cita in sorted(set(invalidas), key=len, reverse=True):
        texto = texto.replace(cita, "")
    texto = re.sub(r"\(\s*\)|\[\s*\]", "", texto)
    texto = re.sub(r"[ \t]{2,}", " ", texto)
    texto = re.sub(r"\s+([,.;:])", r"\1", texto).strip()
    citados: list[rag.Fragmento] = []
    for cita in validas:
        for frag in permitidos:
            try:
                if rag.validar_citas(cita, [frag])[1] and frag not in citados:
                    citados.append(frag)
            except Exception:
                continue
    return texto, citados


def fundamentos_de(citados: list[rag.Fragmento], respaldo: list[rag.Fragmento], n_respaldo: int = 2) -> list[Fundamento]:
    """Citas válidas; si no citó nada, los primeros n_respaldo recuperados."""
    return [a_fundamento(f) for f in (citados or respaldo[:n_respaldo])]
