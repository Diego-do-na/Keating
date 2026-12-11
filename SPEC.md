# Keating
**Tu contraparte, tu juez y tu sparring.**

Hackathon Lawgic, 11 dic 2026. Entrega 17:00 (Guadalajara): repo público + video de máximo 3 min.
Regla clave: todo el código se escribe HOY en este repo. No copiar código de otros proyectos.

## Qué es
El abogado sube un contrato y Keating lo pone a prueba en dos rounds:

1. **Sparring (Contraparte fantasma):** la IA actúa como el abogado de la otra parte y ataca cláusula por cláusula ("esta indemnización te va a costar"). El usuario defiende cada cláusula, la IA replica, califica la defensa (0 a 100) y sugiere una mejor redacción.
2. **Juicio simulado:** con un escenario de conflicto ("el arrendatario dejó de pagar 3 meses"), tres agentes debaten en vivo: Actor, Demandado y Juez. El Juez cierra con la probabilidad de ganar de cada parte, los argumentos débiles y las cláusulas decisivas.

Flujo: Subir contrato → Sparring → botón "Llevar a juicio" (usa las cláusulas que el usuario perdió en el sparring como munición).

Diferenciador: **corre 100% local con Qwen 14B en Ollama. El contrato nunca sale de la computadora del abogado** (secreto profesional).

Aviso fijo en la UI: "Simulación con fines de preparación. No constituye asesoría legal."

## Stack
* Backend: Python 3.11, FastAPI, Uvicorn, PyMuPDF (extraer texto del PDF), httpx (cliente de Ollama).
* LLM: Ollama en localhost:11434, modelo `qwen2.5:14b` (configurable en `backend/app/config.py`). num_ctx 16384. Sin base vectorial: el contrato cabe completo en el contexto.
* Frontend: React + Vite + TypeScript + Tailwind.
* Streaming: Server Sent Events (SSE) para el juicio y los ataques.

## Estructura del repo
```
keating/
  backend/app/
    main.py          endpoints
    config.py        modelo, url de Ollama, timeouts
    llm.py           cliente de Ollama (contrato abajo)
    ingest.py        PDF a texto y división en cláusulas
    store.py         contratos en memoria (dict por id)
    schemas.py       modelos Pydantic de la API (fuente de verdad)
    sse.py           helper para Server Sent Events
    agents/
      prompts.py     todos los prompts en español
      sparring.py    lógica del sparring
      juicio.py      lógica del juicio
    routes/
      sparring.py    endpoints /api/sparring/*
      juicio.py      endpoint /api/juicio
  frontend/src/
    api/client.ts
    pages/Upload.tsx, Sparring.tsx, Juicio.tsx
    components/...
  demo/              contratos PDF de ejemplo
  README.md
```

## Contrato interno de llm.py (para trabajar en paralelo)
```python
async def chat(system: str, messages: list[dict], json_mode: bool = False) -> str
async def stream(system: str, messages: list[dict]):  # async generator de str (tokens)
```
Si json_mode y la respuesta no parsea, reintentar una vez; si falla, devolver un JSON de respaldo.

## API
| Método | Ruta | Entrada | Salida |
|---|---|---|---|
| GET | /api/status | | {ollama: bool, modelo: str} |
| POST | /api/contrato | PDF multipart | {id, titulo, clausulas: [{n, titulo, texto}]} |
| POST | /api/sparring/ataques | {id, rol_usuario} | SSE; cada evento: {n, ataque, riesgo: "alto"\|"medio"\|"bajo", costo_posible} |
| POST | /api/sparring/defensa | {id, n, defensa} | {replica, puntaje, redaccion_sugerida} |
| POST | /api/juicio | {id, escenario, rol_usuario, clausulas_perdidas: [n]} | SSE; eventos {agente: "actor"\|"demandado"\|"juez", token}; evento final {tipo:"veredicto", prob_actor, prob_demandado, argumentos_debiles: [str], clausulas_decisivas: [n], resumen} |

## Agentes y prompts (en español, derecho mexicano)
* Base común: contexto de derecho mexicano (Código Civil Federal y de Jalisco, Código de Comercio, LFT, LFPDPPP según aplique). Prohibido inventar artículos: si no está seguro del número, citar la ley sin número.
* **Contraparte:** agresivo pero profesional. Máximo 3 ataques por cláusula relevante, solo las 6 cláusulas más débiles. Cada ataque en máximo 60 palabras.
* **Árbitro de defensa:** califica la defensa del usuario 0 a 100 y propone redacción.
* **Actor / Demandado:** 2 rondas cada uno, máximo 120 palabras por turno, citando cláusulas por número.
* **Juez:** neutral; responde en JSON (json_mode) con el veredicto. Las probabilidades suman 100.

## UI (3 pantallas, estética de tribunal: fondo oscuro, dorado, tipografía serif para títulos)
1. **Upload:** arrastrar PDF, elegir rol ("Represento a: arrendador / arrendatario / prestador / cliente"), indicador de Ollama local.
2. **Sparring:** lista de cláusulas a la izquierda con semáforo de riesgo; a la derecha, chat del ataque, caja para defender, puntaje y redacción sugerida. Marcador global "Cláusulas defendidas X de Y".
3. **Juicio:** campo de escenario, tres columnas o avatares (Actor, Juez al centro, Demandado) con texto en streaming; al final, medidor de probabilidad, lista de argumentos débiles y cláusulas decisivas resaltadas.

## Tareas
El reparto real vive en el tablero de Cauce. Puertos: backend 8010, frontend 5173 (Vite hace proxy de /api al 8010).

## Tareas originales (referencia)
**T1 · Backend núcleo (Copilot):** main.py, config.py, llm.py, ingest.py, store.py. Endpoints /status y /contrato funcionando. División en cláusulas por regex (PRIMERA, SEGUNDA, Cláusula 1, 1., etc.) con respaldo de párrafos.

**T2 · Agentes (Copilot o agy):** agents/prompts.py, sparring.py, juicio.py y los endpoints de sparring y juicio con SSE. Usar solo el contrato de llm.py.

**T3 · Frontend (agy):** las 3 pantallas con un mock de la API (respuestas de ejemplo con la forma de la tabla API). Al final cambiar el mock por la API real con una bandera `USE_MOCK`.

**T4 · Demo y docs (agy):** dos contratos de ejemplo en PDF con trampas sembradas (arrendamiento de local comercial y prestación de servicios: penas excesivas, renuncia de derechos, jurisdicción lejana, sin cláusula de datos personales). README con cómo correrlo y cómo se usó la IA (Cauce orquestando agy y Copilot, Qwen local). Guion del video de 3 minutos.

## Horario
* 10:45 a 14:30: T1 a T4 en paralelo.
* 14:30 a 15:30: integración (quitar mock), probar de punta a punta con los contratos demo.
* 15:30 a 16:00: pulir UI, precalentar el modelo (una llamada al iniciar el backend).
* 16:00 a 16:40: grabar video (si Qwen tarda, grabar y recortar esperas).
* 16:40: repo público, subir en "Mi registro". Margen hasta 17:00.

## Guion del video (3 min)
1. 0:00 a 0:25 Problema: el abogado revisa contratos solo y llega a la negociación sin haber escuchado a la contraparte.
2. 0:25 a 1:30 Demo Sparring: sube contrato, ataques en semáforo, defiende una cláusula, puntaje y redacción.
3. 1:30 a 2:20 Demo Juicio: escenario, debate en vivo, veredicto con probabilidad.
4. 2:20 a 2:50 Cómo se construyó y cómo se usó la IA: Cauce con agentes en paralelo; Qwen 14B local, nada sale de la máquina.
5. 2:50 a 3:00 Cierre con el nombre.
