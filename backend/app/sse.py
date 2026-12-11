"""Server Sent Events. Cada evento es una línea `data: <json>` seguida de línea vacía.
El stream termina con el evento {"tipo": "fin"}."""
import json
from typing import Any, AsyncIterator

from fastapi.responses import StreamingResponse


def evento(data: Any) -> str:
    if hasattr(data, "model_dump"):
        data = data.model_dump()
    return f"data: {json.dumps(data, ensure_ascii=False)}\n\n"


def respuesta(gen: AsyncIterator[str]) -> StreamingResponse:
    async def con_fin():
        async for chunk in gen:
            yield chunk
        yield evento({"tipo": "fin"})

    return StreamingResponse(con_fin(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
