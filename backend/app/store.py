"""Contratos en memoria. Se pierden al reiniciar, a propósito: nada se guarda en disco."""
from __future__ import annotations

import uuid

from .schemas import Clausula, ContratoOut

_CONTRATOS: dict[str, ContratoOut] = {}


def guardar(titulo: str, preambulo: str, clausulas: list[Clausula]) -> ContratoOut:
    c = ContratoOut(id=uuid.uuid4().hex[:10], titulo=titulo, preambulo=preambulo, clausulas=clausulas)
    _CONTRATOS[c.id] = c
    return c


def obtener(contrato_id: str) -> ContratoOut | None:
    return _CONTRATOS.get(contrato_id)


def texto_completo(c: ContratoOut) -> str:
    partes = [c.preambulo] if c.preambulo else []
    partes += [f"[Cláusula {cl.n}] {cl.texto}" for cl in c.clausulas]
    return "\n\n".join(partes)
