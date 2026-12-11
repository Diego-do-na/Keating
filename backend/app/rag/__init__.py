"""Motor RAG híbrido para leyes y tesis mexicanas."""

from __future__ import annotations

from dataclasses import dataclass
import json
import math
import os
import re
import unicodedata
from pathlib import Path
from typing import Iterable, Sequence

import numpy as np
import httpx


RAIZ_REPO = Path(__file__).resolve().parents[3]
DATA_DIR = RAIZ_REPO / "data"
INDEX_DIR = DATA_DIR / "leyes" / "index"

_STOPWORDS = {
    "a", "al", "algo", "ante", "antes", "como", "con", "contra", "cual",
    "cuales", "cuando", "de", "del", "desde", "donde", "dos", "el", "ella",
    "ellas", "ellos", "en", "entre", "esa", "ese", "eso", "esta", "estas",
    "este", "estos", "la", "las", "lo", "los", "mas", "mi", "mis", "muy",
    "no", "nos", "nuestra", "nuestro", "o", "otra", "otro", "para", "pero",
    "por", "que", "se", "sin", "sobre", "su", "sus", "tambien", "tiene",
    "tras", "tu", "un", "una", "unas", "unos", "y", "ya", "yo",
}


@dataclass(frozen=True)
class Fragmento:
    id: str
    ley: str
    ley_nombre: str
    articulo: str
    texto: str
    ubicacion: str = ""
    fuente_url: str = ""
    tipo: str = "ley"


_meta: list[dict] | None = None
_embeddings: np.ndarray | None = None
_bm25: dict[str, object] | None = None


def _indice() -> tuple[list[dict], np.ndarray | None]:
    global _meta, _embeddings, _bm25
    if _meta is not None:
        return _meta, _embeddings

    base = os.environ.get("KEATING_RAG_INDEX_DIR")
    ruta = Path(base) if base else INDEX_DIR
    meta_path = ruta / "meta.jsonl"
    embedding_path = ruta / "embeddings.npy"
    _meta = []
    _embeddings = None

    if not meta_path.exists():
        return _meta, _embeddings

    try:
        with meta_path.open("r", encoding="utf-8") as archivo:
            for linea in archivo:
                if linea.strip():
                    _meta.append(json.loads(linea))
    except (OSError, json.JSONDecodeError):
        _meta = []
        return _meta, _embeddings

    if embedding_path.exists():
        try:
            matriz = np.load(embedding_path, mmap_mode="r")
            if len(matriz) == len(_meta):
                _embeddings = matriz
        except (OSError, ValueError):
            _embeddings = None

    _bm25 = _crear_bm25(_meta)
    return _meta, _embeddings


def recargar():
    """Vacía la caché perezosa; útil en pruebas y después de reconstruir."""
    global _meta, _embeddings, _bm25
    _meta = None
    _embeddings = None
    _bm25 = None


def _embed_query(consulta: str) -> np.ndarray | None:
    """Obtiene el embedding de una consulta; falla silenciosamente sin Ollama."""
    try:
        respuesta = httpx.post(
            "http://localhost:11434/api/embed",
            json={"model": "nomic-embed-text", "input": ["search_query: " + consulta]},
            timeout=10.0,
        )
        respuesta.raise_for_status()
        datos = respuesta.json()
        embeddings = datos.get("embeddings")
        if embeddings:
            return np.asarray(embeddings[0], dtype=np.float32)
        embedding = datos.get("embedding")
        if embedding is not None:
            return np.asarray(embedding, dtype=np.float32)
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        return None
    return None


def _sin_acento(texto: str) -> str:
    return "".join(
        caracter for caracter in unicodedata.normalize("NFD", texto)
        if unicodedata.category(caracter) != "Mn"
    )


def tokenizar(texto: str) -> list[str]:
    texto = _sin_acento(texto.lower())
    tokens = re.findall(r"[a-z0-9]+(?:[°º][a-z0-9]*)?", texto)
    return [token for token in tokens if token not in _STOPWORDS and len(token) > 1]


def _crear_bm25(documentos: Sequence[dict]) -> dict[str, object]:
    postings: dict[str, list[tuple[int, int]]] = {}
    longitud: list[int] = []
    for i, documento in enumerate(documentos):
        texto = " ".join(str(documento.get(campo, "")) for campo in (
            "ley", "ley_nombre", "articulo", "texto", "materia", "jurisdiccion",
        ))
        frecuencias: dict[str, int] = {}
        for token in tokenizar(texto):
            frecuencias[token] = frecuencias.get(token, 0) + 1
        longitud.append(sum(frecuencias.values()))
        for token, frecuencia in frecuencias.items():
            postings.setdefault(token, []).append((i, frecuencia))
    promedio = sum(longitud) / len(longitud) if longitud else 0.0
    return {"postings": postings, "longitud": longitud, "promedio": promedio}


def _puntaje_bm25(consulta: str, bm25: dict[str, object]) -> list[float]:
    postings = bm25["postings"]
    longitud = bm25["longitud"]
    promedio = float(bm25["promedio"])
    puntajes = [0.0] * len(longitud)
    k1 = 1.5
    b = 0.75
    n = len(longitud)
    consulta_tokens = set(tokenizar(consulta))
    for token in consulta_tokens:
        pares = postings.get(token, [])
        if not pares:
            continue
        df = len(pares)
        idf = math.log(1.0 + (n - df + 0.5) / (df + 0.5))
        for i, frecuencia in pares:
            denominador = frecuencia + k1 * (1.0 - b + b * longitud[i] / (promedio or 1.0))
            puntajes[i] += idf * frecuencia * (k1 + 1.0) / denominador
    return puntajes


def _fragmento(registro: dict) -> Fragmento:
    tipo = str(registro.get("tipo", "ley")).lower()
    if tipo not in {"ley", "tesis"}:
        tipo = "ley"
    return Fragmento(
        id=str(registro.get("id", "")),
        ley=str(registro.get("ley", "")),
        ley_nombre=str(registro.get("ley_nombre", registro.get("ley", ""))),
        articulo=str(registro.get("articulo", "")),
        texto=str(registro.get("texto", "")),
        ubicacion=str(registro.get("ubicacion", "")),
        fuente_url=str(registro.get("fuente_url", "")),
        tipo=tipo,
    )


def _coincide_filtro(valor: object, filtros: Sequence[str] | None) -> bool:
    if not filtros:
        return True
    if not valor:
        return False
    if isinstance(valor, list):
        valores = {str(v).lower() for v in valor}
    else:
        valores = {v.strip().lower() for v in str(valor).split(",")}
    return any(str(filtro).lower() in valores for filtro in filtros)


def buscar(
    consulta: str,
    k: int = 5,
    leyes: list[str] | tuple[str, ...] | None = None,
    materias: list[str] | tuple[str, ...] | None = None,
    jurisdiccion: str | None = None,
) -> list[Fragmento]:
    """Busca por rango híbrido (coseno + BM25); devuelve [] si no hay índice."""
    if k <= 0:
        return []
    meta, embeddings = _indice()
    if not meta:
        return []

    candidatos = []
    consulta_normalizada = consulta.lower()
    busca_contrato_jalisco = "contrato" in consulta_normalizada and "jalisco" in consulta_normalizada

    for i, registro in enumerate(meta):
        if leyes and not _coincide_filtro(registro.get("ley"), leyes):
            continue
        if materias and not _coincide_filtro(registro.get("materia"), materias):
            continue
        if jurisdiccion and not _coincide_filtro(registro.get("jurisdiccion"), [jurisdiccion]):
            continue
        candidatos.append(i)

    if not candidatos:
        return []

    puntajes = {i: 0.0 for i in candidatos}
    rrf_k = 60

    if embeddings is not None:
        embed_query = globals().get("_embed_query")
        if callable(embed_query):
            vector = embed_query(consulta)
            if vector is not None:
                matriz = np.asarray(embeddings)
                matriz = matriz.astype(np.float32, copy=False)
                vector = np.asarray(vector, dtype=np.float32).reshape(-1)
                if matriz.shape[1] == vector.shape[0]:
                    normas = np.linalg.norm(matriz, axis=1)
                    matriz_norm = matriz / np.maximum(normas[:, None], 1e-12)
                    vector_norm = vector / max(float(np.linalg.norm(vector)), 1e-12)
                    cosenos = matriz_norm @ vector_norm
                    ordenados = sorted(candidatos, key=lambda i: float(cosenos[i]), reverse=True)
                    for rango, i in enumerate(ordenados):
                        puntajes[i] += 1.0 / (rrf_k + rango + 1)

    global _bm25
    if _bm25 is None:
        _bm25 = _crear_bm25(meta)
    bm25 = _puntaje_bm25(consulta, _bm25)
    orden_bm25 = sorted(candidatos, key=lambda i: bm25[i], reverse=True)
    for rango, i in enumerate(orden_bm25):
        puntajes[i] += 1.0 / (rrf_k + rango + 1)

    if busca_contrato_jalisco:
        for i in candidatos:
            registro = meta[i]
            texto = " ".join(str(registro.get(c, "")) for c in (
                "ley", "ley_nombre", "jurisdiccion", "materia",
            ))
            texto = _sin_acento(texto.lower())
            if "jalisco" in texto:
                puntajes[i] += 0.08
            if "civil" in texto:
                puntajes[i] += 0.08

    resultado = sorted(candidatos, key=lambda i: puntajes[i], reverse=True)[:k]
    return [_fragmento(meta[i]) for i in resultado]


def articulo(ley: str, numero: str) -> Fragmento | None:
    meta, _ = _indice()
    ley_busqueda = ley.lower()
    numero_busqueda = str(numero).strip()
    for registro in meta:
        ley_registro = str(registro.get("ley", "")).lower()
        nombre_registro = str(registro.get("ley_nombre", "")).lower()
        if ley_busqueda in {ley_registro, nombre_registro} or ley_busqueda in ley_registro:
            if str(registro.get("articulo", "")).strip() == numero_busqueda:
                return _fragmento(registro)
    return None


def contexto(frags: Iterable[Fragmento], max_chars: int = 6000) -> str:
    bloques: list[str] = []
    usados = 0
    for frag in frags:
        etiqueta = frag.ley or frag.ley_nombre or "Ley"
        if frag.articulo:
            bloque = f"[{etiqueta} art. {frag.articulo}] {frag.texto}"
        else:
            bloque = f"[{etiqueta}] {frag.texto}"
        if usados + len(bloque) > max_chars:
            espacio = max_chars - usados
            if espacio <= 0:
                break
            bloques.append(bloque[:espacio].rstrip())
            break
        bloques.append(bloque)
        usados += len(bloque) + 2
    return "\n\n".join(bloques)


def _permitidos_adaptados(permitidos: Iterable[object]) -> tuple[set[str], set[str]]:
    numeros: set[str] = set()
    leyes: set[str] = set()
    for permitido in permitidos:
        if isinstance(permitido, Fragmento):
            if permitido.articulo:
                numeros.add(str(permitido.articulo).strip())
            if permitido.ley:
                leyes.update(_claves_ley(permitido.ley))
            if permitido.ley_nombre:
                leyes.update(_claves_ley(permitido.ley_nombre))
        elif isinstance(permitido, dict):
            articulo_valor = permitido.get("articulo")
            if articulo_valor:
                numeros.add(str(articulo_valor).strip())
            ley_valor = permitido.get("ley") or permitido.get("ley_nombre")
            if ley_valor:
                leyes.update(_claves_ley(str(ley_valor)))
        else:
            texto = str(permitido).strip()
            if texto:
                leyes.update(_claves_ley(texto))
            coincidencias = re.findall(r"\d+(?:-\w+)?", texto)
            numeros.update(coincidencias)
    return numeros, leyes


def _claves_ley(texto: str) -> set[str]:
    normalizado = _sin_acento(texto.lower())
    claves = {normalizado}
    compactado = re.sub(r"[^a-z0-9]+", "", normalizado)
    if compactado:
        claves.add(compactado)
    if "jalisco" in normalizado or "ccj" in compactado:
        claves.update({"ccj", "codigo civil de jalisco", "civil de jalisco"})
    if "federal" in normalizado or "ccf" in compactado:
        claves.update({"ccf", "codigo civil federal"})
    return claves


def validar_citas(texto: str, permitidos: Iterable[object]) -> tuple[str, list[str], list[str]]:
    """Marca como válidas las citas cuyo artículo/ley aparece entre los permitidos."""
    numeros, leyes = _permitidos_adaptados(permitidos)
    patrones = [
        r"\b(?:art(?:ículo)?\.?|articulo)\s*(?:n(?:ú|u)mero\s*)?(\d+(?:-[a-zA-Z0-9]+)?)(?:\s+del?\s+(CCJ|CCF|[A-ZÁÉÍÓÚÑ][^\d,.;]{3,40}?Ley|Código(?:\s+[A-Za-zÁÉÍÓÚÑ]+){1,4}))?",
        r"\b(CCJ|CCF)\s*(?:art(?:ículo)?\.?|articulo)?\s*(\d+(?:-[a-zA-Z0-9]+)?)",
    ]
    validas: list[str] = []
    invalidas: list[str] = []
    for coincidencia in re.finditer(patrones[0], texto, flags=re.IGNORECASE):
        cita = coincidencia.group(0).strip()
        numero = coincidencia.group(1)
        ley = coincidencia.group(2) if coincidencia.lastindex and coincidencia.lastindex >= 2 else None
        permitida = numero in numeros
        if ley:
            permitida = permitida and bool(_claves_ley(ley) & leyes)
        (validas if permitida else invalidas).append(cita)
    for coincidencia in re.finditer(patrones[1], texto, flags=re.IGNORECASE):
        cita = coincidencia.group(0).strip()
        ley = coincidencia.group(1)
        numero = coincidencia.group(2)
        if cita in validas or cita in invalidas:
            continue
        permitida = numero in numeros and bool(_claves_ley(ley) & leyes)
        (validas if permitida else invalidas).append(cita)
    return texto, validas, invalidas
