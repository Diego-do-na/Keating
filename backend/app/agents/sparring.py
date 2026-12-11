"""Sparring: ataques de la contraparte y calificación de la defensa.

El LLM entra solo por app.llm.chat_json. El último ataque de cada
cláusula se guarda en memoria de este módulo para el árbitro.
"""
from __future__ import annotations

import asyncio
from typing import AsyncIterator

from pydantic import ValidationError

from .. import llm, sse, store
from ..schemas import Ataque, ContratoOut, DefensaOut
from . import fundamentos as fund
from . import prompts

# Último ataque emitido por (id de contrato, número de cláusula).
_ULTIMO_ATAQUE: dict[tuple[str, int], str] = {}

_MAX_ATAQUES = 6
_MAX_POR_CLAUSULA = 3
_K_ATAQUES = 3
_CONSULTA_CHARS = 280
_FRAGMENTOS_ATAQUES = 12

FALLBACK_DEFENSA: dict = {
    "replica": "No pude evaluar esa defensa. Sé más concreto: cita la cláusula y el riesgo que atacas.",
    "puntaje": 40,
    "redaccion_sugerida": "Las partes acuerdan un límite razonable, proporcional y por escrito.",
}


def recordar_ataque(contrato_id: str, n: int, ataque: str) -> None:
    _ULTIMO_ATAQUE[(contrato_id, n)] = ataque


def ultimo_ataque(contrato_id: str, n: int) -> str:
    return _ULTIMO_ATAQUE.get(
        (contrato_id, n),
        "No hay ataque previo registrado para esta cláusula.",
    )


def _preparar_item(item: dict) -> dict:
    """Qwen a veces manda riesgo en mayúsculas o el costo como número."""
    out = dict(item)
    out.pop("fundamentos", None)  # los pone el backend, no el modelo
    riesgo = out.get("riesgo")
    if isinstance(riesgo, str):
        out["riesgo"] = riesgo.strip().lower()
    costo = out.get("costo_posible")
    if costo is not None and not isinstance(costo, str):
        out["costo_posible"] = str(costo)
    ataque = out.get("ataque")
    if isinstance(ataque, str):
        out["ataque"] = ataque.strip()
    return out


def normalizar_ataques(data: dict, numeros: set[int]) -> list[Ataque]:
    """Descarta ataques que no pasan Ataque o cuyo n no está en el contrato.

    Tope: 6 ataques en total y 3 por cláusula, como pide el prompt de la contraparte.
    """
    crudos = data.get("ataques") if isinstance(data, dict) else None
    if not isinstance(crudos, list):
        return []
    validos: list[Ataque] = []
    por_clausula: dict[int, int] = {}
    for item in crudos:
        if not isinstance(item, dict):
            continue
        try:
            ataque = Ataque.model_validate(_preparar_item(item))
        except ValidationError:
            continue
        if ataque.n not in numeros or not ataque.ataque:
            continue
        if por_clausula.get(ataque.n, 0) >= _MAX_POR_CLAUSULA:
            continue
        por_clausula[ataque.n] = por_clausula.get(ataque.n, 0) + 1
        validos.append(ataque)
        if len(validos) >= _MAX_ATAQUES:
            break
    return validos


def _puntaje(valor: object, default: int = 40) -> int:
    try:
        n = int(round(float(valor)))  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return default
    return max(0, min(100, n))


def defensa_out(data: dict, clausula_texto: str) -> DefensaOut:
    """Arma DefensaOut. Puntaje acotado a 0–100; texto de respaldo si el JSON viene mal."""
    if not isinstance(data, dict):
        data = {}
    replica = data.get("replica")
    redaccion = data.get("redaccion_sugerida")
    if not isinstance(replica, str) or not replica.strip():
        replica = FALLBACK_DEFENSA["replica"]
    if not isinstance(redaccion, str) or not redaccion.strip():
        redaccion = clausula_texto.strip() or FALLBACK_DEFENSA["redaccion_sugerida"]
    if "puntaje" not in data or data.get("puntaje") is None:
        puntaje = int(FALLBACK_DEFENSA["puntaje"])
    else:
        puntaje = _puntaje(data.get("puntaje"), int(FALLBACK_DEFENSA["puntaje"]))
    return DefensaOut(
        replica=replica.strip(),
        puntaje=puntaje,
        redaccion_sugerida=redaccion.strip(),
    )


async def emitir_ataques(contrato: ContratoOut, rol_usuario: str) -> AsyncIterator[str]:
    """Una llamada a la contraparte y un evento SSE por ataque válido."""
    texto = store.texto_completo(contrato)
    numeros = {cl.n for cl in contrato.clausulas}
    # Fundamentos: k=2 por cláusula con consulta corta (título + inicio), unidos sin repetir.
    # Menos texto por consulta y menos fragmentos acortan el embedding y el prompt.
    listas = await asyncio.gather(
        *(fund.recuperar(f"{cl.titulo}\n{cl.texto[:_CONSULTA_CHARS]}", _K_ATAQUES) for cl in contrato.clausulas)
    )
    por_clausula = {cl.n: lista for cl, lista in zip(contrato.clausulas, listas)}
    todos = fund.unir(listas, _FRAGMENTOS_ATAQUES)
    data = await llm.chat_json(
        prompts.contraparte_system(rol_usuario),
        [{"role": "user", "content": prompts.contraparte_user(texto, fund.contexto(todos))}],
        fallback={"ataques": []},
    )
    for ataque in normalizar_ataques(data, numeros):
        permitidos = por_clausula.get(ataque.n, [])
        limpio, citados = fund.depurar(ataque.ataque, todos)
        if not limpio:
            continue
        ataque.ataque = limpio
        ataque.fundamentos = fund.fundamentos_de(citados, permitidos)
        recordar_ataque(contrato.id, ataque.n, ataque.ataque)
        yield sse.evento(ataque)


async def calificar(contrato: ContratoOut, n: int, defensa: str) -> DefensaOut:
    """Califica la defensa con el árbitro, usando el último ataque guardado de (id, n)."""
    clausula = next((cl for cl in contrato.clausulas if cl.n == n), None)
    if clausula is None:
        raise KeyError(n)
    texto = f"{clausula.titulo}\n{clausula.texto}".strip()
    ataque = ultimo_ataque(contrato.id, n)
    frags = await fund.recuperar(texto, 3)
    data = await llm.chat_json(
        prompts.arbitro_system(),
        [{"role": "user", "content": prompts.arbitro_user(texto, ataque, defensa, fund.contexto(frags))}],
        fallback=dict(FALLBACK_DEFENSA),
    )
    salida = defensa_out(data, texto)
    salida.replica, c1 = fund.depurar(salida.replica, frags)
    salida.redaccion_sugerida, c2 = fund.depurar(salida.redaccion_sugerida, frags)
    if not salida.replica:
        salida.replica = FALLBACK_DEFENSA["replica"]
    if not salida.redaccion_sugerida:
        salida.redaccion_sugerida = texto or FALLBACK_DEFENSA["redaccion_sugerida"]
    salida.fundamentos = fund.fundamentos_de(c1 + [f for f in c2 if f not in c1], frags)
    return salida
