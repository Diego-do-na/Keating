"""Endpoint del juicio simulado."""
from fastapi import APIRouter, HTTPException

from .. import sse, store
from ..agents import juicio as juicio_agent
from ..schemas import JuicioIn

router = APIRouter(prefix="/api", tags=["juicio"])


@router.post("/juicio")
async def juicio(body: JuicioIn):
    """SSE: eventos TokenEvento mientras hablan actor, demandado y juez; luego un Veredicto; luego {"tipo": "fin"}."""
    contrato = store.obtener(body.id)
    if contrato is None:
        raise HTTPException(404, "Contrato no encontrado")

    async def eventos():
        async for evento in juicio_agent.simular_juicio(
            store.texto_completo(contrato),
            body.escenario,
            body.clausulas_perdidas,
        ):
            yield sse.evento(evento)

    return sse.respuesta(eventos())
