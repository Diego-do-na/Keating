"""Informe de auditoría. No llama a Ollama."""
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas import Ataque, DefensaInforme, DefensaOut, Fundamento, Veredicto

FUND = Fundamento(ley="CCJ", articulo="1987", extracto="Extracto <b>x</b>", fuente_url="https://ejemplo.mx/ccj")


@pytest.fixture
def client(monkeypatch):
    async def _warmup():
        return None

    async def _chat(system, messages, json_mode=False):
        return "Resumen del riesgo. Ver CCJ art. 1987 y CCJ art. 9999."

    monkeypatch.setattr("app.llm.warmup", _warmup)
    monkeypatch.setattr("app.llm.chat", _chat)
    with TestClient(app) as c:
        yield c


def _cuerpo(veredicto=True):
    d = {
        "id": "inexistente",
        "rol_usuario": "arrendatario",
        "ataques": [
            Ataque(n=2, ataque="<script>alert(1)</script> pena", riesgo="alto", costo_posible="$50,000", fundamentos=[FUND]).model_dump(),
            Ataque(n=5, ataque="Vigencia", riesgo="bajo").model_dump(),
        ],
        "defensas": [DefensaInforme(n=2, defensa="Me defiendo & punto", resultado=DefensaOut(replica="r", puntaje=70, redaccion_sugerida="Nueva <i>redacción</i>")).model_dump()],
        "escenario": "No pagó",
    }
    if veredicto:
        d["veredicto"] = Veredicto(prob_actor=60, prob_demandado=40, argumentos_debiles=["Argumento <débil>"], clausulas_decisivas=[2], resumen="Gana actor").model_dump()
    return d


def test_secciones_y_escapado(client):
    r = client.post("/api/informe", json=_cuerpo())
    assert r.status_code == 200
    html = r.json()["html"]
    for s in ["KEATING", "Informe de preparación", "Generado localmente: este contrato no salió de esta computadora.",
              "Resumen ejecutivo", "Semáforo de riesgos", "CL. 02", "Veredicto del juicio simulado",
              "Argumentos débiles", "Anexo: fundamentos", "https://ejemplo.mx/ccj", "@page", "A4",
              "Simulación con fines de preparación. No constituye asesoría legal."]:
        assert s in html, s
    assert "<script>" not in html and "&lt;script&gt;" in html
    assert "<b>x</b>" not in html and "&lt;i&gt;redacción" in html
    assert "http://" not in html.replace("https://ejemplo.mx", "") and "<link" not in html


def test_resumen_quita_citas_invalidas(client):
    resumen = client.post("/api/informe", json=_cuerpo()).json()["resumen"]
    assert "1987" in resumen and "9999" not in resumen


def test_sin_veredicto(client):
    html = client.post("/api/informe", json=_cuerpo(veredicto=False)).json()["html"]
    assert "Veredicto del juicio simulado" not in html
    assert "Cláusulas atacadas" in html


def test_ollama_caido_usa_resumen_de_respaldo(client, monkeypatch):
    async def _falla(*a, **k):
        raise RuntimeError("sin ollama")

    monkeypatch.setattr("app.llm.chat", _falla)
    r = client.post("/api/informe", json=_cuerpo(veredicto=False))
    assert r.status_code == 200 and "1 de riesgo alto" in r.json()["resumen"]
