from __future__ import annotations

import json
import sys
from pathlib import Path


RAIZ_REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ_REPO / "backend"))

from app import rag


EVAL_JSON = RAIZ_REPO / "docs" / "eval_rag.json"
EVAL_MD = RAIZ_REPO / "docs" / "eval_rag.md"


def _baseline_bm25(consulta: str, k: int = 5) -> list[rag.Fragmento]:
    meta, _ = rag._indice()
    if not meta:
        return []
    if rag._bm25 is None:
        rag._bm25 = rag._crear_bm25(meta)
    puntajes = rag._puntaje_bm25(consulta, rag._bm25)
    orden = sorted(range(len(meta)), key=lambda i: puntajes[i], reverse=True)[:k]
    return [rag._fragmento(meta[i]) for i in orden]


def _recuperado(resultado: rag.Fragmento, esperado: dict[str, str]) -> bool:
    return resultado.ley == esperado["ley"] and resultado.articulo == str(esperado["articulo"])


def evaluar(casos: list[dict]) -> tuple[dict[str, float], dict[str, float], dict[str, float]]:
    medibles = [caso for caso in casos if caso.get("esperados")]
    contador_recall = {"antes": 0, "después": 0}
    rr = {"antes": 0.0, "después": 0.0}

    for caso in medibles:
        antes = _baseline_bm25(caso["consulta"], k=5)
        después = rag.buscar(caso["consulta"], k=5)

        for nombre, resultados in (("antes", antes), ("después", después)):
            aciertos = [
                i + 1
                for i, resultado in enumerate(resultados)
                if any(_recuperado(resultado, esperado) for esperado in caso["esperados"])
            ]
            if aciertos:
                contador_recall[nombre] += 1
                rr[nombre] += 1.0 / aciertos[0]

    total = len(medibles)
    return (
        {
            "antes": contador_recall["antes"] / total if total else 0.0,
            "después": contador_recall["después"] / total if total else 0.0,
        },
        {
            "antes": rr["antes"] / total if total else 0.0,
            "después": rr["después"] / total if total else 0.0,
        },
        {},
    )


def main() -> int:
    casos = json.loads(EVAL_JSON.read_text(encoding="utf-8"))
    recall, mrr, _ = evaluar(casos)

    rag.recargar()
    rag.buscar("modo de recuperación", k=1)
    modo = rag.modo_busqueda()
    print(modo)
    print(f"Consultas medibles: {sum(bool(caso.get('esperados')) for caso in casos)}")
    print(f"Recall@5 antes={recall['antes']:.3f} después={recall['después']:.3f}")
    print(f"MRR antes={mrr['antes']:.3f} después={mrr['después']:.3f}")

    sin_norma = sum(bool(caso.get("sin_norma_especifica")) for caso in casos)
    fallos = []
    for caso in casos:
        if not caso.get("esperados"):
            continue
        después = rag.buscar(caso["consulta"], k=5)
        recuperados = [
            resultado
            for resultado in después
            if any(_recuperado(resultado, esperado) for esperado in caso["esperados"])
        ]
        if not recuperados:
            términos = rag.obtener_terminos_expansion(caso["consulta"])
            expansión = (
                f"aplicó expansión a: {', '.join(términos)}"
                if términos
                else "no encontró sinónimos aplicables en la tabla"
            )
            motivos = "; ".join(
                f"{esperado['ley']} {esperado['articulo']}: {esperado['por_que']}"
                for esperado in caso["esperados"]
            )
            fallos.append(
                f"- **{caso['consulta']}** — ningún artículo esperado apareció en el top 5 "
                f"({expansión}). {motivos}"
            )

    markdown = (
        "# Evaluación RAG\n\n"
        f"- Consultas reales evaluadas: {len(casos)}\n"
        f"- Consultas medibles: {sum(bool(caso.get('esperados')) for caso in casos)}\n"
        f"- Consultas sin norma específica: {sin_norma}\n"
        f"- Modo de ejecución: {modo}\n\n"
        "| Métrica | Antes | Después |\n"
        "|---|---:|---:|\n"
        f"| Recall@5 | {recall['antes']:.3f} | {recall['después']:.3f} |\n"
        f"| MRR | {mrr['antes']:.3f} | {mrr['después']:.3f} |\n"
    )
    if recall["después"] < 0.8:
        markdown += "\n## Consultas que fallan después\n\n"
        markdown += "\n".join(fallos) + "\n" if fallos else "\n"
    else:
        markdown += "\nNo hubo consultas fallidas después en la evaluación; recall@5 fue al menos 0.8.\n"
    EVAL_MD.write_text(markdown, encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
