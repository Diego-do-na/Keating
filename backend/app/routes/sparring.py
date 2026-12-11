"""Endpoints del sparring. STUB: lo implementa la tarea de Cauce correspondiente."""
from fastapi import APIRouter, HTTPException

from ..schemas import AtaquesIn, DefensaIn, DefensaOut

router = APIRouter(prefix="/api/sparring", tags=["sparring"])


@router.post("/ataques")
async def ataques(body: AtaquesIn):
    """SSE: un evento Ataque por cada ataque, luego {"tipo": "fin"}."""
    raise HTTPException(501, "sparring pendiente")


@router.post("/defensa", response_model=DefensaOut)
async def defensa(body: DefensaIn):
    raise HTTPException(501, "sparring pendiente")
