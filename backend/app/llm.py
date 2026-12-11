"""Único cliente de Ollama. Los agentes usan chat, chat_json y stream."""
from __future__ import annotations

import json
from typing import AsyncIterator

import httpx

from . import config


def _payload(system: str, messages: list[dict], stream: bool, json_mode: bool) -> dict:
    payload: dict = {
        "model": config.MODEL,
        "messages": [{"role": "system", "content": system}, *messages],
        "stream": stream,
        "options": {"num_ctx": config.NUM_CTX, "temperature": config.TEMPERATURE},
    }
    if json_mode:
        payload["format"] = "json"
    if config.THINK in ("false", "true"):
        payload["think"] = config.THINK == "true"
    return payload


async def chat(system: str, messages: list[dict], json_mode: bool = False) -> str:
    """Respuesta completa. Con json_mode reintenta una vez si no parsea y si no, regresa "{}"."""
    async with httpx.AsyncClient(timeout=config.TIMEOUT_S) as client:
        for _ in range(2):
            r = await client.post(f"{config.OLLAMA_URL}/api/chat", json=_payload(system, messages, False, json_mode))
            r.raise_for_status()
            text = r.json().get("message", {}).get("content", "")
            if not json_mode:
                return text
            try:
                json.loads(text)
                return text
            except json.JSONDecodeError:
                continue
    return "{}"


async def chat_json(system: str, messages: list[dict], fallback: dict | None = None) -> dict:
    """Como chat con json_mode, pero ya parseado. Si falla regresa fallback (o {})."""
    try:
        data = json.loads(await chat(system, messages, json_mode=True))
        return data if isinstance(data, dict) else (fallback or {})
    except (httpx.HTTPError, json.JSONDecodeError):
        return fallback or {}


async def stream(system: str, messages: list[dict]) -> AsyncIterator[str]:
    """Generador asíncrono de tokens."""
    async with httpx.AsyncClient(timeout=config.TIMEOUT_S) as client:
        async with client.stream("POST", f"{config.OLLAMA_URL}/api/chat", json=_payload(system, messages, True, False)) as r:
            r.raise_for_status()
            async for line in r.aiter_lines():
                if not line:
                    continue
                data = json.loads(line)
                token = data.get("message", {}).get("content", "")
                if token:
                    yield token
                if data.get("done"):
                    break


async def status() -> dict:
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            r = await client.get(f"{config.OLLAMA_URL}/api/tags")
            r.raise_for_status()
            models = [m.get("name", "") for m in r.json().get("models", [])]
        return {"ollama": True, "modelo": config.MODEL, "modelo_listo": config.MODEL in models, "modelos": models}
    except httpx.HTTPError:
        return {"ollama": False, "modelo": config.MODEL, "modelo_listo": False, "modelos": []}


async def warmup() -> None:
    """Carga el modelo en memoria para que la primera respuesta de la demo no tarde."""
    try:
        await chat("Responde solo: listo", [{"role": "user", "content": "ping"}])
    except httpx.HTTPError:
        pass
