"""Tests del juicio simulado."""

import asyncio
import json

from app.agents import juicio
from app.routes import juicio as juicio_route
from app.schemas import Clausula, JuicioIn
from app import store


import pytest


@pytest.fixture(autouse=True)
def _sin_rag(monkeypatch):
    monkeypatch.setattr("app.rag.buscar", lambda *a, **k: [])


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
    agentes = [e.agente for e in eventos if hasattr(e, "token")]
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


def _frag(ley="CCJ", art="1987", texto="Las partes pueden pactar una pena convencional."):
    from app.rag import Fragmento

    return Fragmento(id=f"{ley}-{art}", ley=ley, ley_nombre=ley, articulo=art, texto=texto,
                     fuente_url="https://example.test/ley", tipo="ley")


def test_juicio_con_rag_recupera_k8_y_veredicto_lleva_fundamentos(monkeypatch):
    llamadas = []

    def buscar(consulta, k=5, **_k):
        llamadas.append((consulta, k))
        return [_frag(), _frag(art="2000", texto="Otro artículo.")]

    monkeypatch.setattr("app.rag.buscar", buscar)
    prompts_vistos = []

    async def stream(system, messages):
        prompts_vistos.append(messages[0]["content"])
        yield "Aplica el art. 1987 del CCJ y el art. 7777 del CCJ."

    async def chat_json(system, messages, fallback):
        return {"prob_actor": 60, "prob_demandado": 40, "argumentos_debiles": [],
                "clausulas_decisivas": [1], "resumen": "Conforme al art. 2000 del CCJ."}

    monkeypatch.setattr("app.llm.stream", stream)
    monkeypatch.setattr("app.llm.chat_json", chat_json)

    async def ejecutar():
        return [e async for e in juicio.simular_juicio(
            "[Cláusula 1] Pena del 20% diario.\n\n[Cláusula 2] Otra.", "Dejó de pagar", [1])]

    eventos = asyncio.run(ejecutar())
    assert len(llamadas) == 1 and llamadas[0][1] == 8
    assert "Dejó de pagar" in llamadas[0][0] and "Pena del 20%" in llamadas[0][0]
    assert all("FUNDAMENTOS DISPONIBLES" in p for p in prompts_vistos)
    # El transcript que ven los turnos siguientes ya no trae la cita inválida.
    assert "7777" not in prompts_vistos[-1]
    veredicto = eventos[-1]
    assert {f.articulo for f in veredicto.fundamentos} == {"1987", "2000"}


def test_turno_validado_quita_la_cita_inventada(monkeypatch):
    monkeypatch.setattr("app.rag.buscar", lambda *a, **k: [_frag()])

    async def stream(system, messages):
        yield "Rige el art. 1987 del CCJ "
        yield "y el art. 7777 del CCJ."

    async def chat_json(system, messages, fallback):
        return {"prob_actor": 50, "prob_demandado": 50}

    monkeypatch.setattr("app.llm.stream", stream)
    monkeypatch.setattr("app.llm.chat_json", chat_json)

    async def ejecutar():
        return [e async for e in juicio.simular_juicio("[Cláusula 1] Pena.", "Escenario", [1])]

    eventos = asyncio.run(ejecutar())
    en_vivo = "".join(e.token for e in eventos if hasattr(e, "token"))
    assert "7777" in en_vivo  # el stream ya lo mostró
    turnos = [e for e in eventos if getattr(e, "tipo", "") == "turno_validado"]
    assert [t.n for t in turnos] == [1, 2, 3, 4, 5]
    assert [t.agente for t in turnos] == ["actor", "demandado", "actor", "demandado", "juez"]
    for t in turnos:
        assert "7777" not in t.texto and "1987" in t.texto
        assert [f.articulo for f in t.fundamentos] == ["1987"]
    # Cada turno_validado llega justo después de los tokens de su turno.
    for t in turnos:
        previo = eventos[eventos.index(t) - 1]
        assert hasattr(previo, "token") and previo.agente == t.agente


def test_veredicto_depura_argumentos_debiles(monkeypatch):
    monkeypatch.setattr("app.rag.buscar", lambda *a, **k: [_frag()])

    async def stream(system, messages):
        yield "ok"

    async def chat_json(system, messages, fallback):
        return {"prob_actor": 50, "prob_demandado": 50, "clausulas_decisivas": [1],
                "argumentos_debiles": ["Falla por el art. 8888 del CCJ.", "Pena excesiva (art. 1987 del CCJ)."],
                "resumen": ""}

    monkeypatch.setattr("app.llm.stream", stream)
    monkeypatch.setattr("app.llm.chat_json", chat_json)

    async def ejecutar():
        return [e async for e in juicio.simular_juicio("[Cláusula 1] Pena.", "Esc", [1])]

    v = asyncio.run(ejecutar())[-1]
    assert all("8888" not in a for a in v.argumentos_debiles)
    assert any("1987" in a for a in v.argumentos_debiles)
    assert v.clausulas_decisivas == [1]


def test_ruta_serializa_turno_validado_en_el_stream(monkeypatch):
    contrato = store.guardar("C", "", [Clausula(n=1, titulo="Pago", texto="Pagar.")])
    monkeypatch.setattr("app.rag.buscar", lambda *a, **k: [_frag()])

    async def stream(system, messages):
        yield "Según el art. 1987 del CCJ y el art. 7777 del CCJ."

    async def chat_json(system, messages, fallback):
        return {"prob_actor": 70, "prob_demandado": 30, "resumen": "r"}

    monkeypatch.setattr("app.llm.stream", stream)
    monkeypatch.setattr("app.llm.chat_json", chat_json)

    async def llamar():
        return await juicio_route.juicio(JuicioIn(id=contrato.id, escenario="e", rol_usuario="actor"))

    chunks = _stream_response(asyncio.run(llamar()))
    data = [json.loads(c.removeprefix("data: ").strip()) for c in chunks if c.startswith("data:")]
    turnos = [d for d in data if d.get("tipo") == "turno_validado"]
    assert [t["n"] for t in turnos] == [1, 2, 3, 4, 5]
    assert set(turnos[0]) == {"tipo", "agente", "n", "texto", "fundamentos"}
    assert "7777" not in turnos[0]["texto"] and "1987" in turnos[0]["texto"]
    assert turnos[0]["fundamentos"][0]["articulo"] == "1987"
    assert data[-2]["tipo"] == "veredicto" and data[-1] == {"tipo": "fin"}
