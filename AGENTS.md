# Reglas para los agentes de Keating

1. Lee `SPEC.md` antes de empezar. La API y sus modelos están en `backend/app/schemas.py` y son la fuente de verdad: no cambies su forma sin que tu tarea lo diga.
2. Toca SOLO los archivos del scope de tu tarea. Si necesitas otro archivo, detente y dilo en tu handoff.
3. Todo el código se escribe hoy en este repo. No pegues código de otros proyectos ni de repositorios de terceros. Librerías instaladas con pip o npm sí están permitidas.
4. El LLM se llama SOLO a través de `backend/app/llm.py` (`chat`, `chat_json`, `stream`). Nunca llames a Ollama directo.
5. Textos de la UI y prompts en español de México. Código e identificadores pueden ir en español o inglés, pero sé consistente con el archivo.
6. Los prompts nunca inventan números de artículo: si el modelo no está seguro, cita la ley sin número.
7. Commits pequeños en tu rama. Sin push, sin reescribir historia, sin secretos ni archivos .env.
8. Antes de terminar, deja `.cauce-handoff.md` con: qué hiciste, qué funciones o componentes expones, y una sección `## Lessons`.
9. Backend: `cd backend && uvicorn app.main:app --port 8010`. Tests: `pytest` desde la raíz del repo.
10. Frontend: Vite + React + TypeScript + Tailwind v4. Componentes en `frontend/src/components`, páginas en `frontend/src/pages`, llamadas a la API SOLO vía `frontend/src/api/client.ts`.
11. UI: lee docs/DISENO.md antes de tocar frontend. Tokens y fuentes ya están en frontend/src/index.css.
