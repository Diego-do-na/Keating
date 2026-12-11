"""Endpoint del informe de auditoría exportable."""
from fastapi import APIRouter

from .. import informe
from ..schemas import InformeIn, InformeOut

router = APIRouter(prefix="/api", tags=["informe"])


@router.post("/informe", response_model=InformeOut)
async def generar_informe(body: InformeIn):
    html, resumen = await informe.generar(body)
    return InformeOut(html=html, resumen=resumen)
