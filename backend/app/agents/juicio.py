"""Orquestación del juicio simulado."""

from __future__ import annotations

from typing import AsyncIterator

import re

from .. import llm
from ..schemas import TokenEvento, TurnoValidado, Veredicto
from . import fundamentos as fund
from . import prompts


def _consulta(escenario: str, contrato_texto: str, perdidas: list[int] | None) -> str:
    """Escenario + texto de las cláusulas perdidas (formato «[Cláusula N] texto»)."""
    partes = [escenario]
    for n in perdidas or []:
        m = re.search(rf"\[Cláusula {n}\](.*?)(?=\n\n\[Cláusula \d+\]|\Z)", contrato_texto, re.S)
        if m:
            partes.append(m.group(1).strip())
    return "\n".join(partes)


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
) -> AsyncIterator[TokenEvento | TurnoValidado | Veredicto]:
    """Genera los turnos del juicio y, al final, el veredicto."""
    orden = (
        ("actor", prompts.actor_system()),
        ("demandado", prompts.demandado_system()),
        ("actor", prompts.actor_system()),
        ("demandado", prompts.demandado_system()),
        ("juez", prompts.juez_system()),
    )
    transcript = ""
    frags = await fund.recuperar(_consulta(escenario, contrato_texto, clausulas_perdidas), 8)
    ctx = fund.contexto(frags)
    citados: list = []

    for numero, (agente, system) in enumerate(orden, start=1):
        respuesta = ""
        user = prompts.turno_user(
            contrato_texto,
            escenario,
            transcript,
            clausulas_perdidas,
            ctx,
        )
        async for token in llm.stream(system, [{"role": "user", "content": user}]):
            respuesta += token
            yield TokenEvento(agente=agente, token=token)
        # El turno ya se emitió; se validan sus citas para el transcript y los fundamentos.
        respuesta, c = fund.depurar(respuesta, frags)
        citados += [f for f in c if f not in citados]
        transcript += f"{agente.capitalize()}: {respuesta}\n"
        yield TurnoValidado(
            agente=agente,
            n=numero,
            texto=respuesta,
            fundamentos=[fund.a_fundamento(f) for f in c],
        )

    fallback = {
        "prob_actor": 50,
        "prob_demandado": 50,
        "argumentos_debiles": [],
        "clausulas_decisivas": [],
        "resumen": "",
    }
    datos = await llm.chat_json(
        prompts.juez_system(),
        [{"role": "user", "content": prompts.veredicto_user(transcript, ctx)}],
        fallback,
    )

    prob_actor, prob_demandado = _probabilidades(
        datos.get("prob_actor"),
        datos.get("prob_demandado"),
    )
    argumentos = datos.get("argumentos_debiles", [])
    if not isinstance(argumentos, list):
        argumentos = []
    argumentos = [arg for arg in argumentos if isinstance(arg, str)]
    # Todo texto libre del veredicto se depura; los enteros de clausulas_decisivas no llevan citas.
    argumentos_limpios: list[str] = []
    citados_veredicto: list = []
    for arg in argumentos:
        arg, c_arg = fund.depurar(arg, frags)
        citados_veredicto += [f for f in c_arg if f not in citados_veredicto]
        if arg:
            argumentos_limpios.append(arg)
    argumentos = argumentos_limpios
    citados += [f for f in citados_veredicto if f not in citados]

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

    resumen, c = fund.depurar(resumen, frags)
    citados += [f for f in c if f not in citados]
    yield Veredicto(
        prob_actor=prob_actor,
        prob_demandado=prob_demandado,
        argumentos_debiles=argumentos,
        clausulas_decisivas=clausulas,
        resumen=resumen,
        fundamentos=fund.fundamentos_de(citados, frags),
    )


ejecutar_juicio = simular_juicio
generar_juicio = simular_juicio
