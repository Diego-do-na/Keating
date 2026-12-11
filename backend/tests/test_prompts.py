"""Tests de prompts: que las funciones regresen texto con las llaves JSON esperadas."""

from app.agents import prompts


def test_base_menciona_derecho_mexicano_y_no_inventar():
    t = prompts.base()
    assert "Código Civil" in t
    assert "inventar" in t.lower() or "números de artículo" in t


def test_contraparte_pide_json_ataques():
    system = prompts.contraparte_system("arrendatario")
    user = prompts.contraparte_user("CLÁUSULA 1. Objeto.")
    assert "arrendatario" in system
    assert "ataques" in user
    for key in ("n", "ataque", "riesgo", "costo_posible"):
        assert key in user
    assert "alto" in user and "medio" in user and "bajo" in user
    assert "CLÁUSULA 1" in user


def test_arbitro_pide_json_defensa():
    system = prompts.arbitro_system()
    user = prompts.arbitro_user("texto cláusula", "ataque X", "defensa Y")
    assert "ÁRBITRO" in system or "árbitro" in system.lower()
    for key in ("replica", "puntaje", "redaccion_sugerida"):
        assert key in user
    assert "ataque X" in user
    assert "defensa Y" in user


def test_actores_juicio_system():
    assert "ACTOR" in prompts.actor_system()
    assert "DEMANDADO" in prompts.demandado_system()
    assert "JUEZ" in prompts.juez_system()
    for fn in (prompts.actor_system, prompts.demandado_system, prompts.juez_system):
        assert "120" in fn()
        assert "Código Civil" in fn()


def test_turno_user_incluye_escenario_y_transcript():
    t = prompts.turno_user(
        contrato_texto="Contrato demo",
        escenario="Dejó de pagar 3 meses",
        transcript="Actor: demanda incumplimiento.",
        clausulas_perdidas=[3, 7],
    )
    assert "120" in t
    assert "Dejó de pagar 3 meses" in t
    assert "Actor: demanda incumplimiento." in t
    assert "3" in t and "7" in t
    assert "Contrato demo" in t


def test_veredicto_user_pide_json_completo():
    t = prompts.veredicto_user("Actor habló. Demandado respondió. Juez cierra.")
    for key in (
        "prob_actor",
        "prob_demandado",
        "argumentos_debiles",
        "clausulas_decisivas",
        "resumen",
    ):
        assert key in t
    assert "100" in t  # suman 100
    assert "Actor habló" in t


def test_base_trae_glosario_materia_y_fundamentos():
    t = prompts.base()
    assert "NO es derecho penal" in t
    for termino in ("Rescisión", "Caso fortuito", "Contrato de adhesión", "Subordinación laboral"):
        assert termino in t
    assert "civil o mercantil" in t
    assert "FUNDAMENTOS DISPONIBLES" in t


def test_prompts_de_usuario_incluyen_bloque_de_fundamentos():
    ctx = "[CCJ art. 1987] Texto."
    assert "CCJ art. 1987" in prompts.contraparte_user("c", ctx)
    assert "CCJ art. 1987" in prompts.arbitro_user("c", "a", "d", ctx)
    assert "CCJ art. 1987" in prompts.turno_user("c", "e", "t", [1], ctx)
    assert "CCJ art. 1987" in prompts.veredicto_user("t", ctx)
    assert "FUNDAMENTOS DISPONIBLES" not in prompts.veredicto_user("t")
