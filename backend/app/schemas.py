"""Modelos de la API. Fuente de verdad para backend y frontend (ver frontend/src/api/types.ts)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Riesgo = Literal["alto", "medio", "bajo"]
Agente = Literal["actor", "demandado", "juez"]


class Clausula(BaseModel):
    n: int
    titulo: str
    texto: str


class ContratoOut(BaseModel):
    id: str
    titulo: str
    preambulo: str = ""
    clausulas: list[Clausula]


class AtaquesIn(BaseModel):
    id: str
    rol_usuario: str = Field(description="A quién representa el usuario, p. ej. 'arrendatario'")


class Ataque(BaseModel):
    """Evento SSE de /api/sparring/ataques."""
    n: int
    ataque: str
    riesgo: Riesgo
    costo_posible: str = ""


class DefensaIn(BaseModel):
    id: str
    n: int
    defensa: str


class DefensaOut(BaseModel):
    replica: str
    puntaje: int = Field(ge=0, le=100)
    redaccion_sugerida: str


class JuicioIn(BaseModel):
    id: str
    escenario: str
    rol_usuario: str
    clausulas_perdidas: list[int] = []


class TokenEvento(BaseModel):
    """Evento SSE de /api/juicio mientras habla un agente."""
    agente: Agente
    token: str


class Veredicto(BaseModel):
    """Último evento SSE de /api/juicio, con tipo='veredicto'."""
    tipo: Literal["veredicto"] = "veredicto"
    prob_actor: int = Field(ge=0, le=100)
    prob_demandado: int = Field(ge=0, le=100)
    argumentos_debiles: list[str] = []
    clausulas_decisivas: list[int] = []
    resumen: str = ""
