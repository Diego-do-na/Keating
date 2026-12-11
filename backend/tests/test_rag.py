from pathlib import Path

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


def test_cita_explicita_solo_valida_con_la_ley_correcta():
    permitidos = [
        rag.Fragmento("federal-1987", "CCF", "Código Civil Federal", "1987", "...")
    ]

    _, validas, invalidas = rag.validar_citas("CCJ art. 1987", permitidos)

    assert validas == []
    assert invalidas == ["CCJ art. 1987"]


def test_cita_sin_ley_es_valida_solo_si_el_numero_no_es_ambiguo():
    ccj = rag.Fragmento("ccj-1987", "CCJ", "Código Civil de Jalisco", "1987", "...")
    ccf = rag.Fragmento("ccf-1987", "CCF", "Código Civil Federal", "1987", "...")

    _, validas_unica, invalidas_unica = rag.validar_citas("artículo 1987", [ccj])
    _, validas_ambigua, invalidas_ambigua = rag.validar_citas(
        "artículo 1987", [ccj, ccf]
    )

    assert validas_unica == ["artículo 1987"]
    assert invalidas_unica == []
    assert validas_ambigua == []
    assert invalidas_ambigua == ["artículo 1987"]


def test_empujon_jalisco_no_supera_un_resultado_relevante(tmp_path, monkeypatch):
    import json

    registros = [
        {
            "id": "federal-relevante",
            "ley": "CCF",
            "ley_nombre": "Código Civil Federal",
            "articulo": "1",
            "texto": "Contrato Jalisco con cláusula aplicable al caso consultado.",
            "tipo": "ley",
            "jurisdiccion": "Federal",
            "materia": "civil",
        }
    ]
    registros.extend(
        {
            "id": f"federal-{i}",
            "ley": "CCF",
            "ley_nombre": "Código Civil Federal",
            "articulo": str(i + 1),
            "texto": f"Disposición sin relación número {i}.",
            "tipo": "ley",
            "jurisdiccion": "Federal",
            "materia": "civil",
        }
        for i in range(1, 99)
    )
    registros.append(
        {
            "id": "jalisco-irrelevante",
            "ley": "CCJ",
            "ley_nombre": "Código Civil de Jalisco",
            "articulo": "999",
            "texto": "Regla sobre una materia sin relación.",
            "tipo": "ley",
            "jurisdiccion": "Jalisco",
            "materia": "civil",
        }
    )
    indice = tmp_path / "boost-index"
    indice.mkdir()
    with (indice / "meta.jsonl").open("w", encoding="utf-8") as archivo:
        for registro in registros:
            archivo.write(json.dumps(registro, ensure_ascii=False) + "\n")
    monkeypatch.setenv("KEATING_RAG_INDEX_DIR", str(indice))
    monkeypatch.setattr(rag, "_indice", lambda: (registros, [
        [1.0 if i == j else 0.0 for j in range(len(registros))]
        for i in range(len(registros))
    ]))
    monkeypatch.setattr(
        rag, "_embed_query",
        lambda consulta: [1.0] + [0.0] * (len(registros) - 1),
    )
    rag.recargar()

    resultados = rag.buscar("contrato Jalisco", k=1)

    assert resultados[0].id == "federal-relevante"


def test_sin_indice(monkeypatch, tmp_path):
    monkeypatch.setenv("KEATING_RAG_INDEX_DIR", str(tmp_path / "ausente"))
    rag.recargar()
    assert rag.buscar("contrato") == []


def test_indice_reintenta_si_esta_disponible_despues(tmp_path, monkeypatch):
    import json

    directorio = tmp_path / "indice-tardio"
    monkeypatch.setenv("KEATING_RAG_INDEX_DIR", str(directorio))
    rag.recargar()

    assert rag._indice() == ([], None)

    directorio.mkdir()
    registro = {"id": "ccj-1", "ley": "CCJ", "articulo": "1", "texto": "Contrato"}
    (directorio / "meta.jsonl").write_text(
        json.dumps(registro, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    meta, embeddings = rag._indice()

    assert meta == [registro]
    assert embeddings is None


def test_embed_query_regresa_none_en_respuestas_malformadas(monkeypatch):
    from types import SimpleNamespace

    monkeypatch.setattr(rag, "np", SimpleNamespace(float32=object(), asarray=lambda valor, dtype: valor))
    monkeypatch.setattr(
        rag.httpx,
        "post",
        lambda *args, **kwargs: SimpleNamespace(
            raise_for_status=lambda: None,
            json=lambda: ["respuesta", "no", "dict"],
        ),
    )
    assert rag._embed_query("consulta") is None

    def falla_con_atributo(*args, **kwargs):
        raise AttributeError("respuesta incompleta")

    monkeypatch.setattr(rag.httpx, "post", falla_con_atributo)
    assert rag._embed_query("consulta") is None


def test_expansion_consulta_conserva_original():
    de = rag.expandir_consulta("¿Qué dice la pena convencional?")

    assert de.startswith("¿Qué dice la pena convencional?")
    assert "cláusula penal" in de
    assert "pena" in rag.obtener_terminos_expansion("pena convencional")


def test_reordenamiento_frase_clausula_penal(tmp_path, monkeypatch):
    import json

    registros = [
        {
            "id": "ccf-clausula",
            "ley": "CCF",
            "ley_nombre": "Código Civil Federal",
            "articulo": "1843",
            "texto": "La cláusula penal no puede exceder ni en valor ni en cuantía a la obligación principal.",
            "tipo": "ley",
            "jurisdiccion": "Federal",
            "materia": "civil",
        },
        {
            "id": "ccj-clausula",
            "ley": "CCJ",
            "ley_nombre": "Código Civil de Jalisco",
            "articulo": "1313",
            "texto": "La cláusula penal no puede exceder ni en valor ni en cuantía a la obligación principal.",
            "tipo": "ley",
            "jurisdiccion": "Jalisco",
            "materia": "civil",
        },
        {
            "id": "irrelevante",
            "ley": "CCF",
            "ley_nombre": "Código Civil Federal",
            "articulo": "1",
            "texto": "Disposición general sobre convenciones.",
            "tipo": "ley",
            "jurisdiccion": "Federal",
            "materia": "civil",
        },
    ]
    indice = tmp_path / "penal-index"
    indice.mkdir()
    with (indice / "meta.jsonl").open("w", encoding="utf-8") as archivo:
        for registro in registros:
            archivo.write(json.dumps(registro, ensure_ascii=False) + "\n")
    monkeypatch.setenv("KEATING_RAG_INDEX_DIR", str(indice))
    rag.recargar()

    resultados = rag.buscar("pena convencional", k=3)

    assert [(frag.ley, frag.articulo) for frag in resultados[:3]] == [
        ("CCF", "1843"),
        ("CCJ", "1313"),
        ("CCF", "1"),
    ]
