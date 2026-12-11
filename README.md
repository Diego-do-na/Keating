# Keating

Tu contraparte, tu juez y tu sparring. Keating ataca tu contrato cláusula por cláusula y lo lleva a un juicio simulado antes de que lo haga el otro abogado. Corre 100% local con Qwen en Ollama: el contrato nunca sale de tu computadora.

Proyecto para el Hackathon Lawgic (11 de diciembre de 2026). Ver `SPEC.md`.

## Correr

```bash
ollama pull qwen2.5:14b        # o el modelo que tengas; ajusta KEATING_MODEL
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8010
cd ../frontend && npm install && npm run dev   # http://localhost:5173
```

Variables: `KEATING_MODEL` (default `qwen2.5:14b`), `KEATING_OLLAMA_URL`, `KEATING_NUM_CTX`, `KEATING_THINK=false` para modelos Qwen3.

> Simulación con fines de preparación. No constituye asesoría legal.
