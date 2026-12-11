<div align="center">

![Keating](docs/assets/banner.svg)

# Keating

**Tu contraparte, tu juez y tu sparring.**

[![CI](https://github.com/Diego-do-na/Keating/actions/workflows/ci.yml/badge.svg)](https://github.com/Diego-do-na/Keating/actions/workflows/ci.yml)
![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-Vite%2BTypeScript-61DAFB?logo=react&logoColor=white)
![Ollama local](https://img.shields.io/badge/Ollama-100%25%20local-orange)
![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-green)

</div>

> Tu contraparte nunca sale de esta computadora. Apaga el WiFi y Keating sigue funcionando.

Video de la demo: próximamente. Guion y tiempos en [docs/video.md](docs/video.md).

## Qué hace

Keating pone a prueba tu contrato en dos rounds antes de que lo haga el otro abogado. Subes un PDF y la app detecta sus cláusulas, las ataca y las lleva a juicio.

* **Sparring.** La contraparte ataca cláusula por cláusula tus puntos débiles, tú defiendes cada uno, un árbitro califica tu defensa de 0 a 100 y sugiere una mejor redacción. Incluye nivel de riesgo y costo posible por ataque.
* **Juicio.** Actor, Demandado y Juez debaten en vivo el escenario del conflicto con streaming y el Juez cierra con veredicto: probabilidad de ganar de cada parte, argumentos débiles y cláusulas decisivas. Las cláusulas que perdiste en el sparring entran como munición.
* **Informe de auditoría.** Documento autocontenido con los ataques, tus defensas con puntaje, el veredicto y un resumen ejecutivo. Listo para imprimir a PDF.

Contratos de ejemplo en `demo/`: arrendamiento de local comercial y prestación de servicios, con trampas sembradas (penas excesivas, renuncia de derechos, jurisdicción lejana, sin cláusula de datos personales). Detalle en [demo/TRAMPAS.md](demo/TRAMPAS.md).

## Arquitectura

```mermaid
flowchart LR
    subgraph PC["Tu computadora"]
        USU["Abogado"] --> REA["React (interfaz)"]
        REA --> API["FastAPI (API local)"]
        API --> EXT["Extracción de cláusulas"]
        EXT --> RAG["RAG sobre leyes"]
        RAG --> SP["Sparring"]
        SP --> JUI["Juicio"]
        SP --> INF["Informe"]
        JUI --> INF
        INF --> REA
        OLL["Ollama Qwen"]
        EMB["Embeddings nomic"]
        OLL -. genera .-> SP
        OLL -. genera .-> JUI
        OLL -. genera .-> INF
        EMB -. recupera .-> RAG
        API --> OLL
        API --> EMB
    end
```

Todo corre dentro de tu máquina: FastAPI sirve la API, React muestra la sala y Ollama con Qwen genera cada texto. La forma exacta de la API vive en [backend/app/schemas.py](backend/app/schemas.py), con su espejo en [frontend/src/api/types.ts](frontend/src/api/types.ts). El modelo solo se llama por [backend/app/llm.py](backend/app/llm.py).

## Por qué es distinto

* **Privacidad total.** 100% local: Qwen 14B y los embeddings corren en Ollama en tu máquina. Ningún texto del contrato sale a internet.
* **Fundamentos verificados.** `validar_citas` elimina artículos inventados: cada cita del sparring, del juicio y del informe sale del corpus oficial. Si el modelo no está seguro del número, cita la ley sin número.
* **Corpus jurídico propio.** Índice híbrido local con 10,701 fragmentos extraídos de 10,431 artículos de 8 leyes: algunos artículos largos se dividen en varios fragmentos (ver [data/leyes/CORPUS.md](data/leyes/CORPUS.md)):

| Ley | Artículos |
|:---|---:|
| Código Civil Federal | 2,915 |
| Código Civil del Estado de Jalisco | 3,118 |
| Código de Comercio | 783 |
| Código Nacional de Procedimientos Civiles y Familiares | 1,191 |
| Código de Procedimientos Civiles del Estado de Jalisco | 1,060 |
| Ley Federal de Protección al Consumidor | 182 |
| Ley Federal de Protección de Datos Personales en Posesión de los Particulares | 64 |
| Ley Federal del Trabajo | 1,118 |
| Total | 10,431 |

## Resultados

Medidos con Qwen 14B local sobre `demo/arrendamiento_local.pdf` (13 cláusulas, rol Arrendatario). Fuente: [docs/tiempos.md](docs/tiempos.md).

| Paso | Tiempo | Resultado |
|:---|:---|:---|
| Subir contrato | 0.1 s | 13 cláusulas, id asignado |
| Ataques | 30.8 s | 6 ataques |
| Defensa de 1 cláusula | 11.1 s | Puntaje 20, réplica más redacción |
| Juicio de 5 turnos | 81.4 s | 5 turnos validados más veredicto 70/30 |
| Informe | 4.1 s | HTML de 5151 caracteres más resumen |
| Total | Unos 2 minutos | El juicio es el 65% del tiempo |

## Cómo correrlo

Requisitos: Python 3.11 o mayor, Node 20 o mayor, Ollama con los modelos `qwen2.5:14b` y `nomic-embed-text`.

```bash
ollama pull qwen2.5:14b
ollama pull nomic-embed-text
```

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8010
```

```bash
cd frontend
npm install
npm run dev
```

Abre http://localhost:5173. Vite redirige `/api` al backend en el puerto 8010.

Variables de entorno opcionales: `KEATING_MODEL` (valor base `qwen2.5:14b`), `KEATING_OLLAMA_URL`, `KEATING_NUM_CTX`.

Verifica el backend con `GET /api/status`: debe responder `ollama: true` y `modelo_listo: true`.

Para ver la interfaz sin Ollama ni backend:

```bash
cd frontend
VITE_USE_MOCK=1 npm run dev
```

## Cómo se usó la IA

Los cinco agentes legales (Contraparte, Árbitro de defensa, Actor, Demandado y Juez) son prompts sobre Qwen 2.5 14B corriendo en local. El código se construyó con varios asistentes de IA trabajando en paralelo con ramas separadas: cada tarea con alcance acotado, pruebas y revisión antes de integrar. Todo el código se escribió hoy, 11 de diciembre de 2026.

## Privacidad y alcance

* Tus contratos se quedan en tu máquina: modelos, índice legal y tienda de contratos viven en local.
* Funciona sin conexión una vez descargados los modelos de Ollama.
* Simulación con fines de preparación. No constituye asesoría legal.

## Estructura del repositorio

```
keating/
  backend/app/     FastAPI: main, config, llm, ingest, store, schemas, sse
  backend/app/agents/  prompts, sparring, juicio
  backend/app/routes/  sparring, juicio
  backend/app/rag/     índice legal y validación de citas
  frontend/src/    React: pages, components, api/client.ts
  data/leyes/      corpus jurídico y índice local
  demo/            contratos PDF de ejemplo
  docs/            tiempos, video, diseño, assets
```

Especificación completa en [SPEC.md](SPEC.md) y diseño de UI en [docs/DISENO.md](docs/DISENO.md).

## Autor

Diego Dominguez, Tec de Monterrey.

## Licencia

MIT.
