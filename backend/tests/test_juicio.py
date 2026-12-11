"""Tests del juicio simulado."""

import asyncio
import json

from app.agents import juicio
from app.routes import juicio as juicio_route
from app.schemas import Clausula, JuicioIn
from app import store


def _stream_response(response):
    async def leer():
        chunks = []
        async for chunk in response.body_iterator:
            chunks.append(chunk)
        return chunks

    return asyncio.run(leer())


def test_juicio_404_si_no_hay_contrato():
    async def llamar():
        await juicio_route.juicio(JuicioIn(
            id="no-existe",
            escenario="Incumplimiento",
            rol_usuario="actor",
        ))

    try:
        asyncio.run(llamar())
    except Exception as exc:
        assert getattr(exc, "status_code", None) == 404
    else:
        raise AssertionError("Debería regresar 404")


def test_orden_agentes_y_veredicto_final(monkeypatch):
    rol = [
        "actor",
        "demandado",
        "actor",
        "demandado",
        "juez",
    ]
    vistos = []

    async def stream(system, messages):
        vistos.append(system)
        yield "uno "
        yield "dos"

    async def chat_json(system, messages, fallback):
        return {
            "prob_actor": 65,
            "prob_demandado": 35,
            "argumentos_debiles": ["No acredita daño"],
            "clausulas_decisivas": [2],
            "resumen": "La demanda tiene sustento.",
        }

    monkeypatch.setattr("app.llm.stream", stream)
    monkeypatch.setattr("app.llm.chat_json", chat_json)

    async def ejecutar():
        eventos = []
        async for evento in juicio.simular_juicio(
            "Cláusula 1. Pago.",
            "Dejó de pagar",
            [1],
        ):
            eventos.append(evento)
        return eventos

    eventos = asyncio.run(ejecutar())
    agentes = [e.agente for e in eventos if hasattr(e, "agente")]
    # Dos tokens por cada turno producen el orden completo.
    assert agentes[::2] == rol
    assert eventos[-1].tipo == "veredicto"
    assert eventos[-1].resumen == "La demanda tiene sustento."


def test_probabilidades_suman_100_y_sse_tiene_fin(monkeypatch):
    contrato = store.guardar(
        "Contrato",
        "",
        [Clausula(n=1, titulo="Pago", texto="Debe pagar puntualmente.")],
    )

    async def stream(system, messages):
        yield "argumento"

    async def chat_json(system, messages, fallback):
        return {
            "prob_actor": 80,
            "prob_demandado": 20,
            "argumentos_debiles": [],
            "clausulas_decisivas": [1],
            "resumen": "Cierre",
        }

    monkeypatch.setattr("app.llm.stream", stream)
    monkeypatch.setattr("app.llm.chat_json", chat_json)

    async def llamar():
        return await juicio_route.juicio(JuicioIn(
            id=contrato.id,
            escenario="El arrendatario dejó de pagar",
            rol_usuario="actor",
            clausulas_perdidas=[1],
        ))

    response = asyncio.run(llamar())
    chunks = _stream_response(response)
    data = [
        json.loads(chunk.replace("data: ", "").strip())
        for chunk in chunks
        if chunk.startswith("data:")
    ]

    veredicto = next(item for item in data if item.get("tipo") == "veredicto")
    assert veredicto["prob_actor"] + veredicto["prob_demandado"] == 100
    assert data[-1] == {"tipo": "fin"}
