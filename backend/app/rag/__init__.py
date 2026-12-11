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

import httpx

from .expansion import TABLA_EXPANSION, expandir_consulta, obtener_terminos_expansion

try:
    import numpy as np
except ImportError:
    np = None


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
_embeddings: object | None = None
_bm25: dict[str, object] | None = None
_ultimo_modo = "solo BM25"


def _indice() -> tuple[list[dict], object | None]:
    global _meta, _embeddings, _bm25
    base = os.environ.get("KEATING_RAG_INDEX_DIR")
    ruta = Path(base) if base else INDEX_DIR
    meta_path = ruta / "meta.jsonl"
    embedding_path = ruta / "embeddings.npy"

    if _meta is not None and meta_path.exists():
        return _meta, _embeddings

    if not meta_path.exists():
        _meta = None
        _embeddings = None
        _bm25 = None
        return [], None

    try:
        meta: list[dict] = []
        with meta_path.open("r", encoding="utf-8") as archivo:
            for linea in archivo:
                if linea.strip():
                    meta.append(json.loads(linea))
    except (OSError, json.JSONDecodeError):
        _meta = None
        _embeddings = None
        _bm25 = None
        return [], None

    embeddings = None
    if embedding_path.exists() and np is not None:
        try:
            matriz = np.load(embedding_path, mmap_mode="r")
            if len(matriz) == len(meta):
                embeddings = matriz
        except (OSError, ValueError):
            embeddings = None

    _meta = meta
    _embeddings = embeddings
    _bm25 = _crear_bm25(meta)
    return _meta, _embeddings


def recargar():
    """Vacía la caché perezosa; útil en pruebas y después de reconstruir."""
    global _meta, _embeddings, _bm25
    _meta = None
    _embeddings = None
    _bm25 = None


def _embed_query(consulta: str) -> object | None:
    """Obtiene el embedding de una consulta; falla silenciosamente sin Ollama."""
    if np is None:
        return None
    try:
        respuesta = httpx.post(
            "http://localhost:11434/api/embed",
            json={"model": "nomic-embed-text", "input": ["search_query: " + consulta]},
            timeout=10.0,
        )
        respuesta.raise_for_status()
        datos = respuesta.json()
        if not isinstance(datos, dict):
            return None
        embeddings = datos.get("embeddings")
        if embeddings:
            return np.asarray(embeddings[0], dtype=np.float32)
        embedding = datos.get("embedding")
        if embedding is not None:
            return np.asarray(embedding, dtype=np.float32)
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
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


def _cosenos_python(embeddings: Sequence[Sequence[float]], vector: Sequence[float]) -> list[float]:
    norma_vector = math.sqrt(sum(float(valor) ** 2 for valor in vector))
    puntajes = []
    for fila in embeddings:
        norma_fila = math.sqrt(sum(float(valor) ** 2 for valor in fila))
        producto = sum(float(a) * float(b) for a, b in zip(fila, vector))
        puntajes.append(producto / (norma_fila * norma_vector) if norma_fila and norma_vector else 0.0)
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
    global _ultimo_modo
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
    consulta_expandida = expandir_consulta(consulta)
    _ultimo_modo = "solo BM25"

    if embeddings is not None:
        embed_query = globals().get("_embed_query")
        if callable(embed_query):
            vector = embed_query(consulta_expandida)
            if vector is not None:
                if np is not None:
                    matriz = np.asarray(embeddings)
                    matriz = matriz.astype(np.float32, copy=False)
                    vector = np.asarray(vector, dtype=np.float32).reshape(-1)
                    cosenos = None
                    if matriz.shape[1] == vector.shape[0]:
                        normas = np.linalg.norm(matriz, axis=1)
                        matriz_norm = matriz / np.maximum(normas[:, None], 1e-12)
                        vector_norm = vector / max(float(np.linalg.norm(vector)), 1e-12)
                        cosenos = matriz_norm @ vector_norm
                else:
                    cosenos = _cosenos_python(embeddings, vector)
                if cosenos is not None:
                    ordenados = sorted(candidatos, key=lambda i: float(cosenos[i]), reverse=True)
                    for rango, i in enumerate(ordenados):
                        puntajes[i] += 1.0 / (rrf_k + rango + 1)
                    _ultimo_modo = "híbrido"

    global _bm25
    if _bm25 is None:
        _bm25 = _crear_bm25(meta)
    bm25 = _puntaje_bm25(consulta, _bm25)
    bm25_expandido = _puntaje_bm25(consulta_expandida, _bm25)
    orden_bm25 = sorted(candidatos, key=lambda i: bm25[i], reverse=True)
    for rango, i in enumerate(orden_bm25):
        puntajes[i] += 1.0 / (rrf_k + rango + 1)
    orden_expandido = sorted(candidatos, key=lambda i: bm25_expandido[i], reverse=True)
    for rango, i in enumerate(orden_expandido):
        puntajes[i] += 1.0 / (rrf_k + rango + 1)

    consulta_normalizada = _sin_acento(consulta.lower())
    frases_legal = tuple(
        _sin_acento(frase.lower())
        for frase in obtener_terminos_expansion(consulta)
        if len(frase) >= 5
    )
    tokens_consulta = tokenizar(consulta)
    frases_originales = []
    for longitud in (3, 2):
        frases_originales.extend(
            " ".join(tokens_consulta[i:i + longitud])
            for i in range(len(tokens_consulta) - longitud + 1)
        )
    for i in candidatos:
        texto_normalizado = _sin_acento(str(meta[i].get("texto", "")).lower())
        rubro_normalizado = _sin_acento(
            " ".join(
                str(meta[i].get(campo, "")).lower()
                for campo in ("ley_nombre", "ubicacion")
            )
        )
        corpus_normalizado = texto_normalizado + " " + rubro_normalizado
        coincidencias = sum(
            1 for frase in frases_legal
            if frase in corpus_normalizado
        )
        coincidencias += sum(
            1 for frase in frases_originales
            if frase in corpus_normalizado
        )
        if coincidencias:
            puntajes[i] += 0.12 * coincidencias

    if busca_contrato_jalisco:
        for i in candidatos:
            registro = meta[i]
            jurisdiccion = _sin_acento(
                str(registro.get("jurisdiccion", "")).lower()
            )
            materias = _sin_acento(
                " ".join(str(registro.get("materia", "")).lower().split(","))
            )
            if "jalisco" in jurisdiccion:
                puntajes[i] *= 1.15
            if any("civil" in materia.strip() for materia in materias.split()):
                puntajes[i] *= 1.10

    resultado = sorted(candidatos, key=lambda i: puntajes[i], reverse=True)[:k]
    return [_fragmento(meta[i]) for i in resultado]


def modo_busqueda() -> str:
    """Indica si la última consulta pudo usar embeddings además de BM25."""
    return f"modo: {_ultimo_modo}"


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


def _identificador_ley(texto: str) -> str:
    normalizado = _sin_acento(texto.lower())
    compactado = re.sub(r"[^a-z0-9]+", "", normalizado)
    if "ccj" in compactado or "jalisco" in normalizado:
        return "ccj"
    if "ccf" in compactado or "federal" in normalizado:
        return "ccf"
    return compactado


def _permitidos_adaptados(permitidos: Iterable[object]) -> dict[str, set[str]]:
    articulos: dict[str, set[str]] = {}

    def agregar(numero: object, ley: object):
        if numero and ley:
            articulos.setdefault(str(numero).strip(), set()).add(
                _identificador_ley(str(ley))
            )

    for permitido in permitidos:
        if isinstance(permitido, Fragmento):
            agregar(permitido.articulo, permitido.ley or permitido.ley_nombre)
        elif isinstance(permitido, dict):
            agregar(
                permitido.get("articulo"),
                permitido.get("ley") or permitido.get("ley_nombre"),
            )
        else:
            texto = str(permitido).strip()
            coincidencia = re.search(
                r"\b(CCJ|CCF|Código(?:\s+(?:Civil|Federal|de\s+Jalisco)){1,4})"
                r"\s*(?:art(?:ículo)?\.?\s*)?(\d+(?:-\w+)?)",
                texto,
                flags=re.IGNORECASE,
            )
            if coincidencia:
                agregar(coincidencia.group(2), coincidencia.group(1))
    return articulos


def validar_citas(texto: str, permitidos: Iterable[object]) -> tuple[str, list[str], list[str]]:
    """Valida citas contra los artículos y leyes expresamente permitidos."""
    articulos = _permitidos_adaptados(permitidos)
    ley_patron = r"(?:CCJ|CCF|Código(?:\s+(?:Civil|Federal|de\s+Jalisco)){1,4})"
    patrones_explicitos = (
        re.compile(
            rf"\b(?P<ley>{ley_patron})\s*(?:art(?:í?culo)?\.?\s*)?"
            r"(?P<numero>\d+(?:-[a-zA-Z0-9]+)?)",
            flags=re.IGNORECASE,
        ),
        re.compile(
            rf"\b(?:art(?:í?culo)?\.?)\s*(?P<numero>\d+(?:-[a-zA-Z0-9]+)?)"
            rf"\s+(?:del?|de la)\s+(?P<ley>{ley_patron})",
            flags=re.IGNORECASE,
        ),
    )
    patron_sin_ley = re.compile(
        r"\b(?:art(?:í?culo)?\.?)\s*(?P<numero>\d+(?:-[a-zA-Z0-9]+)?)",
        flags=re.IGNORECASE,
    )
    validas: list[str] = []
    invalidas: list[str] = []
    consumidos: list[tuple[int, int]] = []
    for patron in patrones_explicitos:
        for coincidencia in patron.finditer(texto):
            if any(
                coincidencia.start() < fin and coincidencia.end() > inicio
                for inicio, fin in consumidos
            ):
                continue
            cita = coincidencia.group(0).strip()
            numero = coincidencia.group("numero")
            ley = _identificador_ley(coincidencia.group("ley"))
            permitida = ley in articulos.get(numero, set())
            (validas if permitida else invalidas).append(cita)
            consumidos.append(coincidencia.span())

    for coincidencia in patron_sin_ley.finditer(texto):
        if any(
            coincidencia.start() < fin and coincidencia.end() > inicio
            for inicio, fin in consumidos
        ):
            continue
        cita = coincidencia.group(0).strip()
        leyes_posibles = articulos.get(coincidencia.group("numero"), set())
        (validas if len(leyes_posibles) == 1 else invalidas).append(cita)
    return texto, validas, invalidas
