"""Orquestación del juicio simulado."""

from __future__ import annotations

from typing import AsyncIterator

from .. import llm
from ..schemas import TokenEvento, Veredicto
from . import prompts


def _probabilidades(valor_actor: object, valor_demandado: object) -> tuple[int, int]:
    """Convierte dos probabilidades a enteros que suman exactamente 100."""
    try:
        actor = max(0.0, float(valor_actor))
    except (TypeError, ValueError):
        actor = 50.0
    try:
        demandado = max(0.0, float(valor_demandado))
    except (TypeError, ValueError):
        demandado = 50.0

    total = actor + demandado
    if total <= 0:
        return 50, 50

    prob_actor = round(actor * 100 / total)
    prob_actor = max(0, min(100, prob_actor))
    return prob_actor, 100 - prob_actor


async def simular_juicio(
    contrato_texto: str,
    escenario: str,
    clausulas_perdidas: list[int] | None = None,
) -> AsyncIterator[TokenEvento | Veredicto]:
    """Genera los turnos del juicio y, al final, el veredicto."""
    orden = (
        ("actor", prompts.actor_system()),
        ("demandado", prompts.demandado_system()),
        ("actor", prompts.actor_system()),
        ("demandado", prompts.demandado_system()),
        ("juez", prompts.juez_system()),
    )
    transcript = ""

    for agente, system in orden:
        respuesta = ""
        user = prompts.turno_user(
            contrato_texto,
            escenario,
            transcript,
            clausulas_perdidas,
        )
        async for token in llm.stream(system, [{"role": "user", "content": user}]):
            respuesta += token
            yield TokenEvento(agente=agente, token=token)
        transcript += f"{agente.capitalize()}: {respuesta}\n"

    fallback = {
        "prob_actor": 50,
        "prob_demandado": 50,
        "argumentos_debiles": [],
        "clausulas_decisivas": [],
        "resumen": "",
    }
    datos = await llm.chat_json(
        prompts.juez_system(),
        [{"role": "user", "content": prompts.veredicto_user(transcript)}],
        fallback,
    )

    prob_actor, prob_demandado = _probabilidades(
        datos.get("prob_actor"),
        datos.get("prob_demandado"),
    )
    argumentos = datos.get("argumentos_debiles", [])
    if not isinstance(argumentos, list):
        argumentos = []
    argumentos = [str(arg) for arg in argumentos if isinstance(arg, str)]

    clausulas = datos.get("clausulas_decisivas", [])
    if not isinstance(clausulas, list):
        clausulas = []
    clausulas = [
        int(clausula)
        for clausula in clausulas
        if isinstance(clausula, (int, float)) and not isinstance(clausula, bool)
    ]

    resumen = datos.get("resumen", "")
    if not isinstance(resumen, str):
        resumen = ""

    yield Veredicto(
        prob_actor=prob_actor,
        prob_demandado=prob_demandado,
        argumentos_debiles=argumentos,
        clausulas_decisivas=clausulas,
        resumen=resumen,
    )


ejecutar_juicio = simular_juicio
generar_juicio = simular_juicio
