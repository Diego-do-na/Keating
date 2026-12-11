#!/usr/bin/env python3
"""Construye el índice RAG a partir de JSONL locales."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Iterable

import httpx
import numpy as np


RAIZ_REPO = Path(__file__).resolve().parents[1]
DATA_DIR = RAIZ_REPO / "data"
LEY_DIR = DATA_DIR / "leyes"
TESIS_PATH = DATA_DIR / "tesis" / "tesis.jsonl"
INDEX_DIR = LEY_DIR / "index"
OLLAMA_URL = "http://localhost:11434/api/embed"
MODELO = "nomic-embed-text"


def _archivos_jsonl() -> list[Path]:
    archivos = sorted(LEY_DIR.glob("*.jsonl")) if LEY_DIR.exists() else []
    if TESIS_PATH.exists():
        archivos.append(TESIS_PATH)
    return archivos


def _normalizar(registro: dict, origen: Path, posicion: int) -> dict:
    tipo = "tesis" if "tesis" in origen.parts else "ley"
    ley = str(registro.get("ley", registro.get("codigo", origen.stem)))
    ley_nombre = str(registro.get("ley_nombre", registro.get("nombre", ley)))
    articulo = str(registro.get("articulo", registro.get("article", "")))
    texto = str(registro.get("texto", registro.get("text", "")))
    identificador = str(registro.get("id", f"{tipo}-{origen.stem}-{posicion}"))
    return {
        "id": identificador,
        "ley": ley,
        "ley_nombre": ley_nombre,
        "articulo": articulo,
        "texto": texto,
        "ubicacion": str(registro.get("ubicacion", registro.get("location", ""))),
        "fuente_url": str(registro.get("fuente_url", registro.get("url", ""))),
        "tipo": tipo,
        "materia": registro.get("materia", registro.get("materias", "")),
        "jurisdiccion": str(registro.get("jurisdiccion", registro.get("jurisdiction", ""))),
    }


def leer_documentos() -> list[dict]:
    documentos: list[dict] = []
    for origen in _archivos_jsonl():
        with origen.open("r", encoding="utf-8") as archivo:
            for posicion, linea in enumerate(archivo, start=1):
                if not linea.strip():
                    continue
                registro = json.loads(linea)
                documentos.append(_normalizar(registro, origen, posicion))
    return documentos


def _leer_existente() -> tuple[dict[str, dict], np.ndarray | None]:
    meta_path = INDEX_DIR / "meta.jsonl"
    embeddings_path = INDEX_DIR / "embeddings.npy"
    if not meta_path.exists():
        return {}, None
    existentes: dict[str, dict] = {}
    with meta_path.open("r", encoding="utf-8") as archivo:
        for linea in archivo:
            if linea.strip():
                registro = json.loads(linea)
                existentes[str(registro.get("id", ""))] = registro
    matriz = np.load(embeddings_path, mmap_mode="r") if embeddings_path.exists() else None
    return existentes, matriz


def solicitar_embeddings(textos: list[str], batch_size: int = 32) -> list[np.ndarray]:
    resultados: list[np.ndarray] = []
    with httpx.Client(timeout=300.0) as cliente:
        for inicio in range(0, len(textos), batch_size):
            lote = ["search_document: " + texto for texto in textos[inicio:inicio + batch_size]]
            respuesta = cliente.post(OLLAMA_URL, json={"model": MODELO, "input": lote})
            respuesta.raise_for_status()
            datos = respuesta.json()
            embeddings = datos.get("embeddings")
            if embeddings is None:
                embedding = datos.get("embedding")
                embeddings = [embedding] if embedding is not None else []
            if len(embeddings) != len(lote):
                raise RuntimeError("Ollama devolvió una cantidad distinta de embeddings")
            resultados.extend(np.asarray(embedding, dtype=np.float16) for embedding in embeddings)
    return resultados


def construir(batch_size: int = 32) -> Path:
    documentos = leer_documentos()
    INDEX_DIR.mkdir(parents=True, exist_ok=True)
    existentes, matriz_existente = _leer_existente()

    viejos_por_id: dict[str, int] = {}
    meta_path = INDEX_DIR / "meta.jsonl"
    if meta_path.exists():
        with meta_path.open("r", encoding="utf-8") as archivo:
            fila = 0
            for linea in archivo:
                if linea.strip():
                    registro = json.loads(linea)
                    viejos_por_id[str(registro.get("id", ""))] = fila
                    fila += 1

    nuevos_indices: list[int] = []
    nuevos_textos: list[str] = []
    for i, documento in enumerate(documentos):
        previo = existentes.get(documento["id"])
        if previo is None or previo.get("texto") != documento["texto"]:
            nuevos_indices.append(i)
            nuevos_textos.append(documento["texto"])

    matriz = None
    if matriz_existente is not None:
        dimensiones = len(matriz_existente)
        if dimensiones:
            matriz = np.zeros(
                (len(documentos), len(matriz_existente[0])), dtype=np.float16
            )
            for i, documento in enumerate(documentos):
                fila_anterior = viejos_por_id.get(documento["id"])
                previo = existentes.get(documento["id"])
                if (
                    fila_anterior is not None
                    and previo is not None
                    and previo.get("texto") == documento["texto"]
                ):
                    matriz[i] = matriz_existente[fila_anterior]
        else:
            matriz = np.zeros((len(documentos), 0), dtype=np.float16)

    for posicion, inicio in enumerate(range(0, len(nuevos_textos), batch_size), start=1):
        lote = nuevos_textos[inicio:inicio + batch_size]
        lote_indices = nuevos_indices[inicio:inicio + batch_size]
        embeddings = solicitar_embeddings(lote, batch_size=batch_size)
        if matriz is None:
            matriz = np.zeros((len(documentos), len(embeddings[0])), dtype=np.float16)
            for i in range(len(documentos)):
                matriz[i] = np.nan
        for fila, embedding in zip(lote_indices, embeddings):
            matriz[fila] = embedding
        print(
            f"\rConstruyendo embeddings: lote {posicion} "
            f"({min(inicio + batch_size, len(nuevos_textos))}/{len(nuevos_textos)})",
            file=sys.stderr,
            flush=True,
        )

    if matriz is None:
        matriz = np.zeros((len(documentos), 0), dtype=np.float16)
    matriz = np.where(np.isnan(matriz), 0.0, matriz).astype(np.float16)

    np.save(INDEX_DIR / "embeddings.npy", matriz, allow_pickle=False)
    with (INDEX_DIR / "meta.jsonl").open("w", encoding="utf-8") as archivo:
        for documento in documentos:
            archivo.write(json.dumps(documento, ensure_ascii=False) + "\n")
    print(f"\nÍndice creado: {len(documentos)} documentos en {INDEX_DIR}", file=sys.stderr)
    return INDEX_DIR


def main() -> int:
    parser = argparse.ArgumentParser(description="Construir índice RAG híbrido")
    parser.add_argument("--batch-size", type=int, default=32)
    args = parser.parse_args()
    try:
        construir(args.batch_size)
    except Exception as exc:
        print(f"Error construyendo índice: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
