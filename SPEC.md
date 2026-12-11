# Keating
**Tu contraparte, tu juez y tu sparring.**

Hackathon Lawgic, 11 dic 2026. Entrega 17:00 (Guadalajara): repo público más video de máximo 3 min.
Regla clave: todo el código se escribe hoy en este repo, sin copiar código de otros proyectos.

## Qué es

El abogado sube un contrato en PDF y Keating lo analiza en su propia computadora en tres etapas integradas:

1. **Dictamen del expediente:** la contraparte revisa el contrato cláusula por cláusula, calcula un índice de riesgo de 0 a 100, emite un dictamen (`Firmar`, `Negociar antes de firmar` o `No firmar así`), resalta las cláusulas riesgosas sobre la hoja del contrato y explica términos legales con un glosario verificado contra el corpus.
2. **Sparring (Contraparte fantasma):** la IA ataca las cláusulas más débiles con nivel de riesgo y costo posible. El usuario defiende cada cláusula, el árbitro responde con réplica, califica la defensa (0 a 100) y sugiere una mejor redacción respaldada con artículos verificados.
3. **Juzgado y Sentencia:** con un escenario de conflicto ("el arrendatario dejó de pagar 3 meses"), Actor, Demandado y Juez debaten en vivo por streaming usando las cláusulas perdidas en el sparring como munición. El Juez cierra con la hoja de **Sentencia**: fallo explícito, probabilidades que suman 100, argumentos débiles, cláusulas decisivas, fundamentos verificados y exportación de informe imprimible a PDF.

Diferenciador: **corre 100% local con Qwen 2.5 14B y embeddings locales en Ollama. El contrato nunca sale de la computadora del abogado** (secreto profesional). Incluye sello en vivo de conexión que confirma `Sin internet · todo sigue en local` cuando se apaga el WiFi.

Aviso fijo en la UI: "Simulación con fines de preparación. No constituye asesoría legal."

## Stack

* **Backend:** Python 3.11+, FastAPI, Uvicorn, PyMuPDF (extracción de texto del PDF), httpx (cliente de Ollama), índice RAG híbrido local sobre 8 leyes mexicanas (10,701 fragmentos de 10,431 artículos).
* **LLM:** Ollama en `localhost:11434`, modelo `qwen2.5:14b` y embeddings `nomic-embed-text` (configurables en `backend/app/config.py`). `NUM_CTX` por defecto en `12288` tokens y `TEMPERATURE` en `0.3`.
* **Frontend:** React, Vite, TypeScript, Tailwind v4, fuentes empaquetadas en local (sin CDN), persistencia local de expedientes y PDFs en IndexedDB.
* **Streaming:** Server Sent Events (SSE) para ataques del sparring y debate del juzgado.

## Estructura del repo

```
keating/
  backend/app/
    main.py          endpoints base (/api/status, /api/contrato) y registro de routers
    config.py        modelo, url de Ollama, NUM_CTX=12288, TEMPERATURE=0.3, timeouts
    llm.py           cliente de Ollama (único punto de llamada al LLM)
    ingest.py        PDF a texto, preámbulo y división en cláusulas
    store.py         contratos en memoria (dict por id)
    schemas.py       modelos Pydantic de la API (fuente de verdad)
    sse.py           helper para Server Sent Events
    informe.py       generación de informe HTML autocontenido y resumen ejecutivo
    rag/
      __init__.py    índice híbrido BM25 + embeddings, búsqueda y validar_citas
      expansion.py   expansión de consultas jurídicas
    agents/
      prompts.py     prompts en español de México
      fundamentos.py recuperación RAG, depuración de citas y respaldo de fundamentos
      sparring.py    lógica de ataques y calificación de defensas
      juicio.py      lógica del debate y veredicto
    routes/
      sparring.py    endpoints /api/sparring/*
      juicio.py      endpoint /api/juicio
      informe.py     endpoint /api/informe
  frontend/src/
    api/client.ts    cliente HTTP y SSE (único punto de llamada al backend)
    api/types.ts     espejo TypeScript de schemas.py
    data/glosario.ts 20 términos civiles y mercantiles verificados contra data/leyes/*.jsonl
    expedientes/     almacén IndexedDB (folios, índice de riesgo, versiones, PDFs locales)
    pages/           Inicio.tsx, Expedientes.tsx, Expediente.tsx, Upload.tsx, Sparring.tsx, Juicio.tsx
    components/      buscar (Paleta Cmd+K), contrato, expediente, fundamentos, informe, inicio, juicio, shell, sparring, status, ui
  data/leyes/        8 leyes mexicanas en JSONL e índice híbrido local
  demo/              4 contratos PDF de ejemplo y trampas anotadas
  docs/              eval.md, eval_nuevo.md, eval_rag.md, tiempos.md, video.md, DISENO.md, pulido.md
```

## Contrato interno de `llm.py`

```python
async def chat(system: str, messages: list[dict], json_mode: bool = False) -> str
async def chat_json(system: str, messages: list[dict], fallback: dict) -> dict
async def stream(system: str, messages: list[dict]):  # async generator de str (tokens)
```

Si `json_mode` no parsea a JSON válido, reintenta una vez; si vuelve a fallar, devuelve el respaldo (`fallback`).

## API

| Método | Ruta | Entrada | Salida |
|---|---|---|---|
| GET | `/api/status` | | `{ollama, modelo, modelo_listo, ...}` |
| POST | `/api/contrato` | PDF multipart | `{id, titulo, preambulo, clausulas: [{n, titulo, texto}]}` |
| POST | `/api/sparring/ataques` | `{id, rol_usuario}` | SSE; cada evento: `{n, ataque, riesgo, costo_posible, fundamentos}` |
| POST | `/api/sparring/defensa` | `{id, n, defensa}` | `{replica, puntaje, redaccion_sugerida, fundamentos}` |
| POST | `/api/juicio` | `{id, escenario, rol_usuario, clausulas_perdidas}` | SSE; eventos `{agente, token}`, `{tipo: "turno_validado", agente, n, texto, fundamentos}` y evento final `{tipo: "veredicto", prob_actor, prob_demandado, argumentos_debiles, clausulas_decisivas, resumen, fundamentos}` |
| POST | `/api/informe` | `{id, rol_usuario, ataques, defensas, escenario, veredicto}` | `{html, resumen}` |

## Agentes y validación de citas

* Base común: contexto de derecho mexicano (CCF, CCJ, CCOM, CNPCF, CPCJ, LFPC, LFPDPPP y LFT según aplique). Prohibido inventar números de artículo: si el modelo no está seguro del número, cita la ley sin número.
* **Contraparte:** revisa todas las cláusulas con apoyo de RAG (k=3 por cláusula, máximo 12 fragmentos en el prompt), emite hasta 6 ataques en total y máximo 3 por cláusula, con ataques breves (máximo 40 palabras) y `costo_posible` conciso.
* **Árbitro de defensa:** califica la defensa del usuario de 0 a 100, responde con réplica y propone redacción mejorada.
* **Actor y Demandado:** 2 rondas cada uno, citando cláusulas por número; al cerrar cada turno, `turno_validado` limpia cualquier cita inválida.
* **Juez:** neutral; responde en JSON (`json_mode`) con la sentencia y probabilidades que suman 100.
* **Pipeline de fundamentos (`backend/app/agents/fundamentos.py`):** `depurar` quita toda cita explícita que no coincida con los fragmentos recuperados del corpus. Si no queda ninguna cita explícita válida, `fundamentos_de` adjunta los primeros 2 fragmentos recuperados por RAG como respaldo, por lo que el 100% de cobertura con fundamento se cumple por construcción.

## Pantallas de la interfaz

Puertos locales: backend en `8010`, frontend en `5173` (Vite hace proxy de `/api` al `8010`).

1. **Inicio:** subida de PDF o texto, contrato de ejemplo, selección de rol y acceso rápido a expedientes recientes.
2. **Expedientes:** tabla y tarjetas locales en IndexedDB con folio (`K-0001`), filtro por dictamen, renombrado, importación/exportación JSON y borrado local.
3. **Dictamen (`Expediente.tsx`):** hoja del contrato con marcatextos por riesgo y **Glosario** en línea (20 términos verificados contra `data/leyes/*.jsonl`), panel de Dictamen (0 a 100), lista para la mesa de negociación, hallazgos con fundamentos, visor del PDF original, notas, subida de nuevas versiones con comparativa y exportación de contrato propuesto.
4. **Simulación (Sparring y Juzgado):**
   * **Sparring:** KPIs, visor del contrato, tabla de cláusulas atacadas y panel lateral de defensa con puntaje, réplica y redacción sugerida.
   * **Juzgado:** tarjeta de escenario, estrado con Actor, Demandado y Juez en streaming y hoja de **Sentencia** con fallo explícito, barras de probabilidad, cláusulas decisivas y exportación de informe.
5. **Paleta Cmd+K:** buscador global en expedientes, folios, texto de cláusulas y acciones de navegación.

## Métricas reales y límites

* **Calibración (3 corridas por contrato, [docs/eval.md](docs/eval.md)):** arrendamiento local 80.0% recall (ataques 31.9 s promedio, juicio 95.7 s promedio), prestación de servicios 100.0% recall (ataques 28.2 s promedio, juicio 84.2 s promedio), 0 citas inválidas restantes y 100% veredictos válidos.
* **Generalización sin ajuste (1 corrida por contrato, [docs/eval_nuevo.md](docs/eval_nuevo.md)):** compraventa de maquinaria 80% recall (34.7 s ataques / 80.4 s juicio), contrato laboral 100% recall (24.7 s ataques / 88.1 s juicio), 0 citas inválidas y veredictos válidos.
* **Límites:** `NUM_CTX` fijado en `12288` tokens; métricas de generalización obtenidas en una sola corrida por contrato con trampas anotadas internamente; cobertura de fundamentos 100% por construcción en el pipeline de validación.

## Siguientes pasos

* Visor del PDF original con marcatextos encima de las cláusulas detectadas.
* Soporte para varios contratos en un mismo juicio.
