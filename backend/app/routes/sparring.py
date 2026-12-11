"""Endpoints del sparring."""
from fastapi import APIRouter, HTTPException

from .. import sse, store
from ..agents import sparring
from ..schemas import AtaquesIn, DefensaIn, DefensaOut

router = APIRouter(prefix="/api/sparring", tags=["sparring"])


@router.post("/ataques")
async def ataques(body: AtaquesIn):
    """SSE: un evento Ataque por cada ataque válido, luego {"tipo": "fin"}."""
    contrato = store.obtener(body.id)
    if contrato is None:
        raise HTTPException(404, "Contrato no encontrado")
    return sse.respuesta(sparring.emitir_ataques(contrato, body.rol_usuario))


@router.post("/defensa", response_model=DefensaOut)
async def defensa(body: DefensaIn):
    contrato = store.obtener(body.id)
    if contrato is None:
        raise HTTPException(404, "Contrato no encontrado")
    try:
        return await sparring.calificar(contrato, body.n, body.defensa)
    except KeyError:
        raise HTTPException(404, "Cláusula no encontrada") from None
