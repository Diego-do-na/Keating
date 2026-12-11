# Keating

**Tu contraparte, tu juez y tu sparring.**

Keating pone a prueba tu contrato antes de que lo haga el otro abogado. Subes un PDF y la app lo ataca cláusula por cláusula como lo haría la contraparte (sparring), calificas tu defensa y luego lo llevas a un juicio simulado con tres agentes en vivo: Actor, Demandado y Juez. Todo corre 100% local con Qwen 14B en Ollama: el contrato nunca sale de tu computadora.

Proyecto para el Hackathon Lawgic (11 de diciembre de 2026). Ver [SPEC.md](SPEC.md).

> Simulación con fines de preparación. No constituye asesoría legal.

## El problema que resuelve

El abogado revisa contratos solo y llega a la negociación sin haber escuchado a la contraparte. Keating le da dos rounds de práctica:

1. **Sparring (contraparte fantasma):** ataca las 6 cláusulas más débiles con nivel de riesgo (alto, medio, bajo) y costo posible. El usuario defiende cada una, recibe réplica, puntaje de 0 a 100 y una mejor redacción.
2. **Juicio simulado:** con un escenario de conflicto (por ejemplo, el arrendatario dejó de pagar 3 meses), Actor, Demandado y Juez debaten en vivo por streaming y el Juez cierra con la probabilidad de ganar de cada parte, los argumentos débiles y las cláusulas decisivas.

Flujo: subir contrato → sparring → botón "Llevar a juicio" (usa como munición las cláusulas que perdiste en el sparring) → informe imprimible.

Contratos de ejemplo en `demo/`: `arrendamiento_local.pdf` (13 cláusulas, penas excesivas, renuncia de derechos, jurisdicción lejana) y `prestacion_servicios.pdf`. Detalle de trampas en [demo/TRAMPAS.md](demo/TRAMPAS.md).

## Cómo correrlo

Requisitos: Python 3.11, Node, [Ollama](https://ollama.com) con el modelo `qwen2.5:14b`.

```bash
ollama pull qwen2.5:14b
ollama serve                      # en otra terminal, si Ollama no está corriendo

cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8010  # backend en http://localhost:8010

cd ../frontend && npm install && npm run dev   # frontend en http://localhost:5173
```

Vite redirige `/api` al backend (puerto 8010), no hay que configurar nada más.

Variables de entorno (opcionales): `KEATING_MODEL` (default `qwen2.5:14b`), `KEATING_OLLAMA_URL`, `KEATING_NUM_CTX`, `KEATING_THINK=false` para modelos Qwen3.

Verifica con `GET /api/status`: debe devolver `{"ollama": true, "modelo": "qwen2.5:14b", ...}`.

Tiempos reales con Qwen 14B (una corrida, ver [docs/tiempos.md](docs/tiempos.md)): subir contrato ~0.1 s, ataques ~30 s, defensa ~11 s, juicio ~80 s, informe ~4 s. Total ~2 minutos.

## Arquitectura

```
┌──────────────┐   SSE / JSON    ┌──────────────────┐   httpx    ┌──────────────┐
│ React + Vite │ ─────────────▶ │ FastAPI (backend │ ─────────▶ │ Ollama local │
│ + Tailwind   │ ◀───────────── │ /app: routes,    │ ◀───────── │ qwen2.5:14b  │
│ (puerto 5173)│  /api/* proxy  │ agents, llm.py)   │  tokens    │ (puerto 11434)│
└──────────────┘                │ (puerto 8010)     │            └──────────────┘
                                └──────────────────┘
```

- **Backend (FastAPI):** `backend/app/main.py` expone los endpoints; `ingest.py` extrae el texto del PDF y lo divide en cláusulas; `store.py` guarda los contratos en memoria (cada reinicio invalida los ids); `routes/sparring.py` y `routes/juicio.py` emiten Server Sent Events (`sse.py`). La forma exacta de la API vive en `backend/app/schemas.py` (fuente de verdad).
- **LLM (Ollama local, Qwen 14B):** todo el modelo se llama SOLO vía `backend/app/llm.py` (`chat`, `chat_json`, `stream`). Sin base vectorial: el contrato cabe completo en el contexto (`num_ctx` 16384). Prompts en español de México en `backend/app/agents/prompts.py`; el modelo nunca inventa números de artículo: si no está seguro, cita la ley sin número.
- **Frontend (React + TS):** páginas en `frontend/src/pages` (subir, sparring, juicio), llamadas a la API SOLO vía `frontend/src/api/client.ts` (tipos en `frontend/src/api/types.ts`, espejo de `schemas.py`). Streaming SSE para ataques y juicio.

| Método | Ruta | Entrada | Salida |
|---|---|---|---|
| GET | `/api/status` | | `{ollama, modelo, modelo_listo, modelos}` |
| POST | `/api/contrato` | PDF multipart | `{id, titulo, clausulas: [{n, titulo, texto}]}` |
| POST | `/api/sparring/ataques` | `{id, rol_usuario}` | SSE: `{n, ataque, riesgo, costo_posible}` |
| POST | `/api/sparring/defensa` | `{id, n, defensa}` | `{replica, puntaje, redaccion_sugerida}` |
| POST | `/api/juicio` | `{id, escenario, rol_usuario, clausulas_perdidas}` | SSE: turnos `{agente, token}` + `veredicto` final |
| POST | `/api/informe` | `{id, rol_usuario, ataques, defensas, escenario, veredicto}` | `{html, resumen}` |

## Cómo se usó la IA

- **Qwen 14B local para los agentes legales:** la Contraparte, el Árbitro de defensa, el Actor, el Demandado y el Juez son prompts sobre `qwen2.5:14b` corriendo en la máquina del abogado. Ningún texto del contrato sale a internet: eso es el secreto profesional hecho arquitectura.
- **Cauce, el orquestador de Diego, repartiendo tareas en paralelo:** el proyecto se construyó en un solo día con varios agentes de código trabajando a la vez en ramas separadas (Antigravity, Cursor y GitHub Copilot), cada uno con su scope de archivos. Cauce juntó las ramas al final. Núcleo backend, agentes con prompts, frontend con mock y luego integración real, demo y este README se hicieron en paralelo y se integraron en ~1 hora antes de grabar el video.
