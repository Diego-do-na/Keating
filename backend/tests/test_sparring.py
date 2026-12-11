"""Sparring por SSE y calificación de defensa. No llama a Ollama."""
import json

import pytest
from fastapi.testclient import TestClient

from app import store
from app.agents import sparring
from app.main import app
from app.schemas import Clausula


@pytest.fixture(autouse=True)
def _sin_rag(monkeypatch):
    monkeypatch.setattr("app.rag.buscar", lambda *a, **k: [])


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


def _frag(ley="CCJ", art="1987", texto="Las partes pueden pactar una pena convencional."):
    from app.rag import Fragmento

    return Fragmento(id=f"{ley}-{art}", ley=ley, ley_nombre=ley, articulo=art, texto=texto,
                     fuente_url="https://example.test/ley", tipo="ley")


def test_ataques_con_rag_depura_citas_y_pone_fundamentos(client, monkeypatch):
    contrato = _contrato()
    frag = _frag()
    consultas = []

    def buscar(consulta, k=5, **_k):
        consultas.append((consulta, k))
        return [frag]

    monkeypatch.setattr("app.rag.buscar", buscar)
    vistos = {}

    async def fake_chat_json(system, messages, fallback=None):
        vistos["user"] = messages[0]["content"]
        return {"ataques": [
            {"n": 2, "ataque": "Según el art. 1987 del CCJ la pena te cuesta.", "riesgo": "alto", "costo_posible": "x"},
            {"n": 2, "ataque": "Aplica el art. 9999 del CCJ.", "riesgo": "medio", "costo_posible": "y"},
            {"n": 1, "ataque": "Sin cita alguna.", "riesgo": "bajo", "costo_posible": "z"},
        ]}

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/ataques", json={"id": contrato.id, "rol_usuario": "arrendatario"})
    ataques = [e for e in _eventos(r.text) if e.get("tipo") != "fin"]
    assert len(consultas) == 2 and all(k == 3 for _, k in consultas)
    assert "FUNDAMENTOS DISPONIBLES" in vistos["user"] and "CCJ art. 1987" in vistos["user"]
    assert ataques[0]["fundamentos"][0]["articulo"] == "1987"
    assert "9999" not in ataques[1]["ataque"]
    assert ataques[1]["fundamentos"][0]["articulo"] == "1987"  # respaldo
    assert ataques[2]["fundamentos"][0]["ley"] == "CCJ"
    assert len(ataques[0]["fundamentos"][0]["extracto"]) <= 280


def test_defensa_con_rag_depura_y_da_fundamentos(client, monkeypatch):
    contrato = _contrato()
    monkeypatch.setattr("app.rag.buscar", lambda *a, **k: [_frag()])

    async def fake_chat_json(system, messages, fallback=None):
        assert "CCJ art. 1987" in messages[0]["content"]
        return {"replica": "Ver art. 1987 del CCJ y art. 5000 del CCJ.", "puntaje": 70,
                "redaccion_sugerida": "Pena máxima del 10%."}

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/defensa", json={"id": contrato.id, "n": 2, "defensa": "x"})
    body = r.json()
    assert "5000" not in body["replica"] and "1987" in body["replica"]
    assert [f["articulo"] for f in body["fundamentos"]] == ["1987"]


def test_sin_indice_no_hay_fundamentos(client, monkeypatch):
    contrato = _contrato()

    async def fake_chat_json(system, messages, fallback=None):
        return {"replica": "ok", "puntaje": 50, "redaccion_sugerida": "r"}

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/defensa", json={"id": contrato.id, "n": 2, "defensa": "x"})
    assert r.json()["fundamentos"] == []


def test_depurar_sin_permitidos_quita_toda_cita_explicita():
    from app.agents import fundamentos as fund

    texto, citados = fund.depurar(
        "Aplica el art. 1987 del CCJ, el artículo 5, CCJ art. 12 y CCF 40; la ley es el Código Civil Federal.", [])
    assert citados == []
    for n in ("1987", "12", "40"):
        assert n not in texto
    assert "artículo 5" not in texto and "Código Civil Federal" in texto


def test_ataque_sin_indice_no_deja_pasar_citas(client, monkeypatch):
    contrato = _contrato()

    async def fake_chat_json(system, messages, fallback=None):
        return {"ataques": [{"n": 2, "ataque": "La pena viola el art. 1987 del CCJ.", "riesgo": "alto", "costo_posible": "x"}]}

    monkeypatch.setattr("app.llm.chat_json", fake_chat_json)
    r = client.post("/api/sparring/ataques", json={"id": contrato.id, "rol_usuario": "arrendatario"})
    a = _eventos(r.text)[0]
    assert "1987" not in a["ataque"] and a["fundamentos"] == []
