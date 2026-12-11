from pathlib import Path

import numpy as np

from app import rag


FIXTURE = Path(__file__).parent / "fixtures" / "rag_leyes.jsonl"


def _crear_indice(tmp_path: str, monkeypatch):
    import json

    registros = []
    with FIXTURE.open("r", encoding="utf-8") as archivo:
        for linea in archivo:
            if linea.strip():
                registros.append(json.loads(linea))

    indice = tmp_path / "index"
    indice.mkdir()
    with (indice / "meta.jsonl").open("w", encoding="utf-8") as archivo:
        for registro in registros:
            archivo.write(json.dumps(registro, ensure_ascii=False) + "\n")

    embeddings = np.eye(10, dtype=np.float16)
    np.save(indice / "embeddings.npy", embeddings)
    monkeypatch.setenv("KEATING_RAG_INDEX_DIR", str(indice))
    rag.recargar()


def test_busqueda_hibrida_y_filtro(tmp_path, monkeypatch):
    _crear_indice(tmp_path, monkeypatch)

    resultados = rag.buscar("contrato Jalisco consentimiento", k=3)

    assert len(resultados) == 3
    assert any(frag.ley == "CCJ" for frag in resultados)


def test_filtros_ley_materia_y_jurisdiccion(tmp_path, monkeypatch):
    _crear_indice(tmp_path, monkeypatch)

    civil = rag.buscar("contrato", k=5, leyes=["CCJ"], materias=["civil"])
    federal = rag.buscar("contrato", k=5, jurisdiccion="Federal")

    assert civil
    assert all(frag.ley == "CCJ" for frag in civil)
    assert federal
    assert all(frag.ley in {"CCF", "SCJN", "LFT"} for frag in federal)


def test_articulo_y_contexto(tmp_path, monkeypatch):
    _crear_indice(tmp_path, monkeypatch)

    fragmento = rag.articulo("CCJ", "1987")

    assert fragmento is not None
    assert fragmento.articulo == "1987"
    texto = rag.contexto([fragmento], max_chars=600)
    assert texto.startswith("[CCJ art. 1987]")


def test_validar_citas(tmp_path, monkeypatch):
    _crear_indice(tmp_path, monkeypatch)
    permitidos = [rag.articulo("CCJ", "1987")]
    texto = "Según el art. 1987 del CCJ, existe obligación; el art. 999 no está permitido."

    limpio, validas, invalidas = rag.validar_citas(texto, permitidos)

    assert limpio == texto
    assert any("1987" in cita for cita in validas)
    assert any("999" in cita for cita in invalidas)


def test_sin_indice(monkeypatch, tmp_path):
    monkeypatch.setenv("KEATING_RAG_INDEX_DIR", str(tmp_path / "ausente"))
    rag.recargar()
    assert rag.buscar("contrato") == []
