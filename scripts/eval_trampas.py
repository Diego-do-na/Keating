from __future__ import annotations

import asyncio
import json
import sys
import time
from pathlib import Path
from typing import Any

RAIZ_REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ_REPO / "backend"))

from app import ingest, llm, rag, store
from app.agents import fundamentos as fund
from app.agents import juicio as juicio_agent
from app.agents import sparring
from app.schemas import Ataque, TurnoValidado, Veredicto


TRAMPAS_JSON = RAIZ_REPO / "demo" / "trampas.json"
EVAL_JSON = RAIZ_REPO / "docs" / "eval.json"
EVAL_MD = RAIZ_REPO / "docs" / "eval.md"
EJECUCIONES = 3
DEFENSA_BASE = (
    "Propongo limitar la cláusula a lo razonable: que cualquier cambio requiera aceptación "
    "expresa y por escrito, y que la sanción sea proporcional al daño real."
)
PASOS = ("ingest", "sparring", "defensa", "juicio")


def _porcentaje(numerador: int, denominador: int) -> float:
    return numerador / denominador if denominador else 0.0


def _citas_invalidas(texto: str, permitidos: list[Any]) -> int:
    """Citas de la salida final que validar_citas no respalda con los fragmentos recuperados."""
    if not permitidos:
        return len(fund._CITA_EXPLICITA.findall(texto))
    try:
        return len(rag.validar_citas(texto, permitidos)[2])
    except Exception:
        return len(fund._CITA_EXPLICITA.findall(texto))


async def _verificar_entorno() -> None:
    estado = await llm.status()
    if not estado.get("ollama"):
        raise RuntimeError("Ollama no está disponible en localhost:11434")
    if not estado.get("modelo_listo"):
        raise RuntimeError(f"Falta el modelo Ollama configurado: {llm.config.MODEL}")
    if not (RAIZ_REPO / "data" / "leyes" / "index" / "meta.jsonl").exists():
        raise RuntimeError("Falta data/leyes/index/meta.jsonl")


async def _procesar_contrato(caso: dict[str, Any]) -> dict[str, Any]:
    ruta_pdf = RAIZ_REPO / caso["pdf"]
    inicio_ingest = time.perf_counter()
    data = ruta_pdf.read_bytes()
    texto = ingest.pdf_a_texto(data)
    preambulo, clausulas = ingest.dividir(texto)
    contrato = store.guardar(ingest.titulo_de(texto, ruta_pdf.name), preambulo, clausulas)
    latencia_ingest = time.perf_counter() - inicio_ingest

    invalidas_eliminadas = 0
    permitidos_vistos: list[Any] = []
    original_depurar = fund.depurar

    def depurar_medible(texto_salida: str, permitidos: list[Any]) -> tuple[str, list[Any]]:
        nonlocal invalidas_eliminadas
        for frag in permitidos:
            if frag not in permitidos_vistos:
                permitidos_vistos.append(frag)
        if permitidos:
            try:
                _, _, invalidas = rag.validar_citas(texto_salida, permitidos)
            except Exception:
                invalidas = [m.group(0) for m in fund._CITA_EXPLICITA.finditer(texto_salida)]
        else:
            invalidas = [m.group(0) for m in fund._CITA_EXPLICITA.finditer(texto_salida)]
        invalidas_eliminadas += len(invalidas)
        return original_depurar(texto_salida, permitidos)

    fund.depurar = depurar_medible
    try:
        inicio_sparring = time.perf_counter()
        ataques: list[Ataque] = []
        async for bloque in sparring.emitir_ataques(contrato, caso["rol"]):
            if not bloque.startswith("data: "):
                continue
            payload = json.loads(bloque.removeprefix("data: ").strip())
            if payload.get("n") is not None:
                ataques.append(Ataque.model_validate(payload))
        latencia_sparring = time.perf_counter() - inicio_sparring

        inicio_defensa = time.perf_counter()
        defensa_out = None
        objetivo = next((a for a in ataques if a.n in {t["n"] for t in caso["trampas"]}), None)
        if objetivo is not None:
            defensa_out = await sparring.calificar(contrato, objetivo.n, DEFENSA_BASE)
        latencia_defensa = time.perf_counter() - inicio_defensa

        inicio_juicio = time.perf_counter()
        clausulas_perdidas = sorted({trampa["n"] for trampa in caso["trampas"] if any(
            ataque.n == trampa["n"] and ataque.riesgo in {"alto", "medio"} for ataque in ataques
        )})
        eventos = [
            evento
            async for evento in juicio_agent.simular_juicio(
                store.texto_completo(contrato),
                caso["escenarios"][0],
                clausulas_perdidas,
            )
        ]
        latencia_juicio = time.perf_counter() - inicio_juicio
    finally:
        fund.depurar = original_depurar

    trampas = {trampa["n"] for trampa in caso["trampas"]}
    atacadas = {ataque.n for ataque in ataques if ataque.riesgo in {"alto", "medio"}}
    recall = _porcentaje(len(trampas & atacadas), len(trampas))
    precision = _porcentaje(
        sum(1 for ataque in ataques if ataque.n in trampas),
        len(ataques),
    )
    con_fundamento = sum(1 for ataque in ataques if bool(ataque.fundamentos))
    porcentaje_fundamentos = _porcentaje(con_fundamento, len(ataques))

    texto_final = "\n".join(
        [ataque.ataque for ataque in ataques]
        + ([defensa_out.replica, defensa_out.redaccion_sugerida] if defensa_out else [])
        + [evento.texto for evento in eventos if isinstance(evento, TurnoValidado)]
    )
    veredicto = next((evento for evento in reversed(eventos) if isinstance(evento, Veredicto)), None)
    if veredicto is not None:
        texto_final += "\n" + veredicto.resumen
        texto_final += "\n" + "\n".join(veredicto.argumentos_debiles)
        try:
            json.dumps(veredicto.model_dump(), ensure_ascii=False)
            json_valido = True
        except (TypeError, ValueError):
            json_valido = False
        probabilidades_validas = (
            isinstance(veredicto.prob_actor, int)
            and isinstance(veredicto.prob_demandado, int)
            and veredicto.prob_actor + veredicto.prob_demandado == 100
        )
    else:
        json_valido = False
        probabilidades_validas = False

    citas_restantes = _citas_invalidas(texto_final, permitidos_vistos)
    return {
        "contrato": caso["contrato"],
        "clausulas": len(contrato.clausulas),
        "ataques": [
            {
                "n": ataque.n,
                "riesgo": ataque.riesgo,
                "fundamentos": len(ataque.fundamentos),
            }
            for ataque in ataques
        ],
        "recall_trampas": recall,
        "precision_ataques": precision,
        "porcentaje_ataques_con_fundamento": porcentaje_fundamentos,
        "citas_invalidas_eliminadas": invalidas_eliminadas,
        "citas_invalidas_restantes": citas_restantes,
        "veredicto_valido": json_valido and probabilidades_validas,
        "probabilidades": (
            [veredicto.prob_actor, veredicto.prob_demandado] if veredicto is not None else None
        ),
        "latencias_ms": {
            "ingest": round(latencia_ingest * 1000, 1),
            "sparring": round(latencia_sparring * 1000, 1),
            "defensa": round(latencia_defensa * 1000, 1),
            "juicio": round(latencia_juicio * 1000, 1),
        },
    }


def _promedio(resultados: list[dict[str, Any]], clave: str) -> float:
    return sum(float(r[clave]) for r in resultados) / len(resultados)


def _agregar_resumen_por_contrato(corridas: list[dict[str, Any]]) -> list[dict[str, Any]]:
    contratos: dict[str, list[dict[str, Any]]] = {}
    for corrida in corridas:
        for resultado in corrida["contratos"]:
            contratos.setdefault(resultado["contrato"], []).append(resultado)

    resumen: list[dict[str, Any]] = []
    for contrato, resultados in contratos.items():
        latencia_promedio = {}
        latencia_peor = {}
        for paso in PASOS:
            valores = [r["latencias_ms"][paso] for r in resultados]
            latencia_promedio[paso] = round(sum(valores) / len(valores), 1)
            latencia_peor[paso] = round(max(valores), 1)
        resumen.append({
            "contrato": contrato,
            "promedio": {
                "recall_trampas": round(_promedio(resultados, "recall_trampas"), 4),
                "precision_ataques": round(_promedio(resultados, "precision_ataques"), 4),
                "porcentaje_ataques_con_fundamento": round(
                    _promedio(resultados, "porcentaje_ataques_con_fundamento"), 4
                ),
                "citas_invalidas_eliminadas": round(
                    sum(r["citas_invalidas_eliminadas"] for r in resultados) / len(resultados), 1
                ),
                "citas_invalidas_restantes": round(
                    sum(r["citas_invalidas_restantes"] for r in resultados) / len(resultados), 1
                ),
                "veredicto_valido": round(
                    sum(1 for r in resultados if r["veredicto_valido"]) / len(resultados), 4
                ),
                "latencias_ms": latencia_promedio,
            },
            "peor": {
                "recall_trampas": round(min(r["recall_trampas"] for r in resultados), 4),
                "precision_ataques": round(min(r["precision_ataques"] for r in resultados), 4),
                "porcentaje_ataques_con_fundamento": round(
                    min(r["porcentaje_ataques_con_fundamento"] for r in resultados), 4
                ),
                "citas_invalidas_eliminadas": max(r["citas_invalidas_eliminadas"] for r in resultados),
                "citas_invalidas_restantes": max(r["citas_invalidas_restantes"] for r in resultados),
                "veredicto_valido": (
                    "sí" if all(r["veredicto_valido"] for r in resultados) else "no"
                ),
                "latencias_ms": latencia_peor,
            },
        })
    return resumen


def _markdown(datos: dict[str, Any]) -> str:
    encabezado = [
        "# Evaluación real de trampas",
        "",
        f"Ejecuciones: {datos['ejecuciones']}. Ollama local: {datos['modelo']}.",
        f"Índice RAG: {datos['indice_fragmentos']} fragmentos.",
        "",
        "## Métricas por contrato",
        "",
        "| Contrato | Métrica | Promedio | Peor caso |",
        "|---|---|---:|---:|",
    ]
    filas: list[str] = []
    etiquetas = {
        "recall_trampas": "Recall de trampas",
        "precision_ataques": "Precisión de ataques",
        "porcentaje_ataques_con_fundamento": "Ataques con fundamento",
        "citas_invalidas_eliminadas": "Citas inválidas eliminadas",
        "citas_invalidas_restantes": "Citas inválidas restantes",
        "veredicto_valido": "Validez del veredicto",
    }
    for contrato in datos["resumen"]:
        for clave, etiqueta in etiquetas.items():
            promedio = contrato["promedio"][clave]
            peor = contrato["peor"][clave]
            if clave in {"recall_trampas", "precision_ataques", "porcentaje_ataques_con_fundamento"}:
                promedio_txt = f"{promedio:.1%}"
                peor_txt = f"{peor:.1%}"
            elif clave == "veredicto_valido":
                promedio_txt = f"{promedio:.1%}"
                peor_txt = str(peor)
            else:
                promedio_txt = str(promedio)
                peor_txt = str(peor)
            filas.append(f"| {contrato['contrato']} | {etiqueta} | {promedio_txt} | {peor_txt} |")

    encabezado += filas
    encabezado += [
        "",
        "## Latencia por paso",
        "",
        "| Contrato | Paso | Promedio | Peor caso |",
        "|---|---|---:|---:|",
    ]
    latencias: list[str] = []
    nombres_paso = {"ingest": "Ingesta", "sparring": "Sparring (ataques)", "defensa": "Sparring (calificar defensa)", "juicio": "Juicio"}
    for contrato in datos["resumen"]:
        for paso in PASOS:
            latencias.append(
                f"| {contrato['contrato']} | {nombres_paso[paso]} | "
                f"{contrato['promedio']['latencias_ms'][paso]:.0f} ms | "
                f"{contrato['peor']['latencias_ms'][paso]:.0f} ms |"
            )
    encabezado += latencias
    encabezado += [
        "",
        "## Lista para el video",
        "",
    ]
    for contrato in datos["resumen"]:
        recall = contrato["promedio"]["recall_trampas"]
        precision = contrato["promedio"]["precision_ataques"]
        fundamentos = contrato["promedio"]["porcentaje_ataques_con_fundamento"]
        encabezado.append(
            f"- **{contrato['contrato']}:** recall de trampas {recall:.1%}; "
            f"precisión {precision:.1%}; ataques con fundamento {fundamentos:.1%}; "
            f"veredicto válido {contrato['promedio']['veredicto_valido']:.1%}."
        )
    return "\n".join(encabezado) + "\n"


async def main() -> int:
    await _verificar_entorno()
    casos = json.loads(TRAMPAS_JSON.read_text(encoding="utf-8"))
    corridas: list[dict[str, Any]] = []
    meta = RAIZ_REPO / "data" / "leyes" / "index" / "meta.jsonl"
    indice_fragmentos = sum(1 for linea in meta.open("r", encoding="utf-8") if linea.strip())

    for numero in range(1, EJECUCIONES + 1):
        print(f"Ejecución {numero}/{EJECUCIONES}")
        resultados = []
        for caso in casos:
            print(f"  {caso['contrato']}...")
            resultados.append(await _procesar_contrato(caso))
        corridas.append({"run": numero, "contratos": resultados})

    datos = {
        "modelo": llm.config.MODEL,
        "ejecuciones": EJECUCIONES,
        "indice_fragmentos": indice_fragmentos,
        "corridas": corridas,
        "resumen": _agregar_resumen_por_contrato(corridas),
    }
    EVAL_JSON.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    EVAL_MD.write_text(_markdown(datos), encoding="utf-8")
    print(f"Escrito {EVAL_JSON.relative_to(RAIZ_REPO)} y {EVAL_MD.relative_to(RAIZ_REPO)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
