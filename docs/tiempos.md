# Tiempos de punta a punta con Qwen real (T010)

Flujo completo recorrido el 11 dic 2026 contra backend local + Ollama real.
Contrato: `demo/arrendamiento_local.pdf` (13 cláusulas). Rol: Arrendatario.

## Entorno

- Backend: `cd backend && uvicorn app.main:app --port 8010` (FastAPI, Python 3.15 venv local).
- LLM: Ollama corriendo como app de macOS, modelo `qwen2.5:14b`, `KEATING_OLLAMA_URL` por defecto.
- `/api/status`: `{"ollama": true, "modelo": "qwen2.5:14b", "modelo_listo": true, ...}`.
- Escenario de juicio: "El arrendatario dejó de pagar 3 meses de renta y el
  arrendador exige la pena convencional completa."

## Mediciones (segundos, una corrida)

| Paso | Endpoint | Tiempo | Resultado |
|---|---|---:|---|
| Subir contrato | `POST /api/contrato` | 0.1 | 13 cláusulas, id asignado |
| Ataques | `POST /api/sparring/ataques` (SSE) | 30.8 | 6 ataques (n=5,7,8,9,10,12), todos con 2 fundamentos |
| Defensa (1 cláusula) | `POST /api/sparring/defensa` | 11.1 | puntaje 20, réplica + redacción + 2 fundamentos |
| Juicio | `POST /api/juicio` (SSE) | 81.4 | 967 eventos: 5 turnos validados + veredicto 70/30 |
| Informe | `POST /api/informe` | 4.1 | html de 5151 caracteres + resumen |

Total aproximado del flujo: ~2 minutos. El juicio domina (~65%).

## Notas para el video y la demo

- El juicio tarda ~80 s con `qwen2.5:14b`: grabar la sala en vivo y acelerar,
  o recortar la espera en edición.
- Los ataques (~30 s) y la defensa (~11 s) sí se pueden mostrar en tiempo real.
- Los 5 `turno_validado` del juicio llegaron con `fundamentos: []`; solo el
  veredicto trajo fundamentos (2). Ver `.cauce-handoff.md`.
- Sin `node_modules` en el repo no se pudo levantar el frontend; la parte web
  queda por verificar con `npm install` y `npm run dev` sin `VITE_USE_MOCK`,
  con el backend en el 8010 (el proxy de Vite ya apunta ahí).
