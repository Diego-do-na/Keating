"""Endpoint del juicio simulado. STUB: lo implementa la tarea de Cauce correspondiente."""
from fastapi import APIRouter, HTTPException

from ..schemas import JuicioIn

router = APIRouter(prefix="/api", tags=["juicio"])


@router.post("/juicio")
async def juicio(body: JuicioIn):
    """SSE: eventos TokenEvento mientras hablan actor, demandado y juez; luego un Veredicto; luego {"tipo": "fin"}."""
    raise HTTPException(501, "juicio pendiente")
