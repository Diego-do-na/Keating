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


class Fundamento(BaseModel):
    """Artículo o tesis recuperado del índice legal que respalda un texto."""
    ley: str
    articulo: str = ""
    extracto: str = Field(default="", max_length=280)
    fuente_url: str = ""
    tipo: Literal["ley", "tesis"] = "ley"


class Ataque(BaseModel):
    """Evento SSE de /api/sparring/ataques."""
    n: int
    ataque: str
    riesgo: Riesgo
    costo_posible: str = ""
    fundamentos: list[Fundamento] = []


class DefensaIn(BaseModel):
    id: str
    n: int
    defensa: str


class DefensaOut(BaseModel):
    replica: str
    puntaje: int = Field(ge=0, le=100)
    redaccion_sugerida: str
    fundamentos: list[Fundamento] = []


class JuicioIn(BaseModel):
    id: str
    escenario: str
    rol_usuario: str
    clausulas_perdidas: list[int] = []


class TokenEvento(BaseModel):
    """Evento SSE de /api/juicio mientras habla un agente."""
    agente: Agente
    token: str


class TurnoValidado(BaseModel):
    """Evento SSE de /api/juicio al cerrar cada turno: texto sin citas inválidas.

    La UI reemplaza lo mostrado en streaming por `texto`. `n` es el turno (1-5).
    """
    tipo: Literal["turno_validado"] = "turno_validado"
    agente: Agente
    n: int
    texto: str
    fundamentos: list[Fundamento] = []


class Veredicto(BaseModel):
    """Último evento SSE de /api/juicio, con tipo='veredicto'."""
    tipo: Literal["veredicto"] = "veredicto"
    prob_actor: int = Field(ge=0, le=100)
    prob_demandado: int = Field(ge=0, le=100)
    argumentos_debiles: list[str] = []
    clausulas_decisivas: list[int] = []
    resumen: str = ""
    fundamentos: list[Fundamento] = []


class DefensaInforme(BaseModel):
    """Defensa del usuario a una cláusula, con la calificación que recibió."""
    n: int
    defensa: str
    resultado: DefensaOut


class InformeIn(BaseModel):
    """Entrada de POST /api/informe: lo que ya generó el sparring y, si hubo, el juicio."""
    id: str
    rol_usuario: str
    ataques: list[Ataque] = []
    defensas: list[DefensaInforme] = []
    escenario: str = ""
    veredicto: Veredicto | None = None


class InformeOut(BaseModel):
    """html: documento autocontenido para imprimir a PDF; resumen: resumen ejecutivo en texto."""
    html: str
    resumen: str
