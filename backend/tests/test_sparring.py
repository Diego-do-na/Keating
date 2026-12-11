"""Sparring por SSE y calificación de defensa. No llama a Ollama."""
import json

import pytest
from fastapi.testclient import TestClient

from app import store
from app.agents import sparring
from app.main import app
from app.schemas import Clausula


@pytest.fixture
def client(monkeypatch):
    async def _warmup():
        return None

    monkeypatch.setattr("app.llm.warmup", _warmup)

    async def _prohibido(*_a, **_k):
        raise AssertionError("el test no debe llamar a Ollama")

    monkeypatch.setattr("app.llm.chat", _prohibido)
    monkeypatch.setattr("app.llm.stream", _prohibido)
    with TestClient(app) as c:
        yield c


def _contrato():
    return store.guardar(
        "Arrendamiento demo",
        "Preámbulo de prueba.",
        [
            Clausula(n=1, titulo="PRIMERA. Objeto", texto="El local en Zapopan."),
            Clausula(n=2, titulo="SEGUNDA. Pena", texto="Pena del 20% diario."),
        ],
    )


def _eventos(texto: str) -> list[dict]:
    out = []
    for bloque in texto.split("\n\n"):
        for linea in bloque.splitlines():
            if linea.startswith("data: "):
                out.append(json.loads(linea[6:]))
    return out


def test_ataques_404_si_no_hay_contrato(client):
    r = client.post("/api/sparring/ataques", json={"id": "no-existe", "rol_usuario": "arrendatario"})
    assert r.status_code == 404


def test_ataques_sse_descarta_invalidos_y_guarda_el_ultimo(client, monkeypatch):
    contrato = _contrato()
    vistos: dict = {}
    llamadas = {"n": 0}

    async def fake_chat_json(system, messages, fallback=None):
        llamadas["n"] += 1
        vistos["system"] = system
        vistos["messages"] = messages
        vistos["fallback"] = fallback
        return {
            "ataques": [
                {
                    "n": 2,
                    "ataque": "Esa pena del 20% diario te va a costar.",
                    "riesgo": "Alto",
                    "costo_posible": 50000,
                },
                {"n": 99, "ataque": "Cláusula fantasma.", "riesgo": "alto", "costo_posible": "nada"},
                {"n": 1, "ataque": "Riesgo inventado.", "riesgo": "terrible", "costo_posible": "x"},
                "basura",
                {"n": 1, "ataque": "   ", "riesgo": "bajo", "costo_posible": "vacío"},
                {
                    "n": 2,
                    "ataque": "Y encima la pena es desproporcionada.",
                    "riesgo": "medio",
                    "costo_posible": "varios meses de renta",
                },
                {
                    "n": 1,
                    "ataque": "El objeto está incompleto.",
                    "riesgo": "bajo",
                    "costo_posible": "disputa de uso",
                },
            ]
        }

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/ataques", json={"id": contrato.id, "rol_usuario": "arrendatario"})
    assert r.status_code == 200
    assert "text/event-stream" in r.headers["content-type"]
    eventos = _eventos(r.text)
    assert eventos[-1] == {"tipo": "fin"}
    ataques = eventos[:-1]
    assert [a["n"] for a in ataques] == [2, 2, 1]
    assert ataques[0]["riesgo"] == "alto"
    assert ataques[0]["costo_posible"] == "50000"
    assert llamadas["n"] == 1
    assert "arrendatario" in vistos["system"]
    assert vistos["messages"][0]["role"] == "user"
    assert "20%" in vistos["messages"][0]["content"]
    assert "Zapopan" in vistos["messages"][0]["content"]
    assert vistos["fallback"] == {"ataques": []}
    assert sparring.ultimo_ataque(contrato.id, 2) == "Y encima la pena es desproporcionada."
    assert sparring.ultimo_ataque(contrato.id, 1) == "El objeto está incompleto."


def test_ataques_vacio_solo_emite_fin(client, monkeypatch):
    contrato = _contrato()

    async def fake_chat_json(system, messages, fallback=None):
        return {"ataques": "no-es-lista"}

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/ataques", json={"id": contrato.id, "rol_usuario": "arrendador"})
    assert r.status_code == 200
    assert _eventos(r.text) == [{"tipo": "fin"}]


def test_ataques_respeta_tope_de_seis(client, monkeypatch):
    contrato = _contrato()

    async def fake_chat_json(system, messages, fallback=None):
        return {
            "ataques": [
                {"n": 1, "ataque": f"Ataque {i} a la uno.", "riesgo": "bajo", "costo_posible": "x"}
                for i in range(4)
            ]
            + [
                {"n": 2, "ataque": f"Ataque {i} a la dos.", "riesgo": "alto", "costo_posible": "y"}
                for i in range(4)
            ]
        }

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/ataques", json={"id": contrato.id, "rol_usuario": "arrendatario"})
    ataques = [e for e in _eventos(r.text) if e.get("tipo") != "fin"]
    assert len(ataques) == 6
    assert sum(1 for a in ataques if a["n"] == 1) == 3
    assert sum(1 for a in ataques if a["n"] == 2) == 3


def test_defensa_usa_el_ataque_guardado_y_acota_el_puntaje(client, monkeypatch):
    contrato = _contrato()
    sparring.recordar_ataque(contrato.id, 2, "Esa pena te va a costar.")

    async def fake_chat_json(system, messages, fallback=None):
        assert "árbitro" in system.lower()
        contenido = messages[0]["content"]
        assert "Esa pena te va a costar." in contenido
        assert "mi defensa" in contenido
        assert "20%" in contenido
        return {
            "replica": "Sigue siendo excesiva.",
            "puntaje": 140,
            "redaccion_sugerida": "Pena máxima del 10% mensual.",
        }

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/defensa", json={"id": contrato.id, "n": 2, "defensa": "mi defensa"})
    assert r.status_code == 200
    body = r.json()
    assert body["puntaje"] == 100
    assert body["replica"] == "Sigue siendo excesiva."
    assert body["redaccion_sugerida"] == "Pena máxima del 10% mensual."


def test_defensa_acota_puntaje_negativo_y_acepta_texto_numerico(client, monkeypatch):
    contrato = _contrato()

    async def fake_chat_json(system, messages, fallback=None):
        return {"replica": "Floja.", "puntaje": "-5", "redaccion_sugerida": "Mejor así."}

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/defensa", json={"id": contrato.id, "n": 1, "defensa": "nada"})
    assert r.status_code == 200
    assert r.json()["puntaje"] == 0


def test_defensa_fallback_si_el_json_viene_mal(client, monkeypatch):
    contrato = _contrato()

    async def fake_chat_json(system, messages, fallback=None):
        assert fallback["puntaje"] == 40
        return {"puntaje": "no-es-numero", "replica": "  ", "extra": True}

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/defensa", json={"id": contrato.id, "n": 1, "defensa": "algo"})
    assert r.status_code == 200
    body = r.json()
    assert body["puntaje"] == 40
    assert "No pude evaluar" in body["replica"]
    assert "Zapopan" in body["redaccion_sugerida"]


def test_defensa_404_sin_contrato_o_sin_clausula(client, monkeypatch):
    async def fake_chat_json(system, messages, fallback=None):
        raise AssertionError("no debe llamar al árbitro si no hay cláusula")

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/defensa", json={"id": "nope", "n": 1, "defensa": "x"})
    assert r.status_code == 404
    contrato = _contrato()
    r = client.post("/api/sparring/defensa", json={"id": contrato.id, "n": 9, "defensa": "x"})
    assert r.status_code == 404
