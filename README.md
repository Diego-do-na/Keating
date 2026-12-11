<div align="center">

![Keating](docs/assets/banner.svg)

[![CI](https://github.com/Diego-do-na/Keating/actions/workflows/ci.yml/badge.svg)](https://github.com/Diego-do-na/Keating/actions/workflows/ci.yml)
![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-Vite%2BTypeScript-61DAFB?logo=react&logoColor=white)
![Ollama local](https://img.shields.io/badge/Ollama-100%25%20local-orange)
![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-green)

</div>

> Tu contraparte nunca sale de esta computadora. Apaga el WiFi y Keating sigue funcionando.

Video de la demo: próximamente. Guion y tiempos en [docs/video.md](docs/video.md).

## Qué hace

Keating pone a prueba tu contrato antes de que lo haga el otro abogado. Subes un PDF, la app extrae sus cláusulas, genera un dictamen de riesgo con respaldo en leyes mexicanas y te permite ensayar la defensa y simular un juicio completo en tu propia máquina.

### Pantallas y herramientas

* **Inicio.** Zona para cargar un PDF (o probar un contrato de ejemplo), definir el rol que representas y retomar tus expedientes recientes guardados en local (IndexedDB).
* **Expedientes.** Biblioteca local con folio (`K-0001`), filtros por dictamen (`No firmar así`, `Negociar antes de firmar`, `Firmar`), búsqueda, renombrado, importación y exportación en JSON y borrado completo de datos locales.
* **Dictamen.** Vista principal del expediente: hoja del contrato con marcatextos por nivel de riesgo, panel de Dictamen con índice de riesgo (0 a 100), resumen ejecutivo, lista para la mesa de negociación, hallazgos cláusula por cláusula con fundamentos verificados, visor del PDF original, notas del expediente, carga de nuevas versiones con comparativa de índice, exportación del contrato propuesto con las redacciones aceptadas y accesos directos a Sparring y Juzgado.
* **Simulación (Sparring y Juzgado).**
  * **Sparring.** La contraparte ataca cláusula por cláusula tus puntos débiles con nivel de riesgo y costo posible. Incluye visor del contrato y panel lateral para defender cada cláusula: un árbitro califica tu defensa de 0 a 100, responde con réplica y propone una mejor redacción.
  * **Juzgado.** Estrado donde Actor, Demandado y Juez debaten en vivo por streaming sobre un escenario de conflicto. Las cláusulas que perdiste en el sparring entran como munición.
* **Sentencia.** Hoja de resolución simulada al cerrar el Juzgado: fallo explícito, probabilidades que suman 100, resumen del tribunal, argumentos débiles, cláusulas decisivas, fundamentos legales verificados y botón para exportar el informe de auditoría autocontenido (listo para imprimir a PDF).
* **Paleta Cmd+K.** Buscador global instantáneo (`Cmd+K` o `Ctrl+K`) para saltar a cualquier expediente, folio, cláusula o sección de la app.
* **Glosario.** 20 términos jurídicos civiles y mercantiles subrayados directamente en la hoja del contrato con definición emergente verificada artículo por artículo contra `data/leyes/*.jsonl` (CCF, CCOM, LFPC y LFPDPPP).

Además, la barra lateral incluye un indicador del motor local (Ollama), un sello de conexión en vivo (`Sin internet · todo sigue en local` cuando apagas el WiFi) y selector de tema Claro / Noche.

Contratos de ejemplo en `demo/`: arrendamiento de local comercial, prestación de servicios, compraventa de maquinaria y contrato laboral, todos con trampas anotadas (penas excesivas, renuncia de derechos, jurisdicción lejana, ausencia de aviso de privacidad). Detalle en [demo/TRAMPAS.md](demo/TRAMPAS.md).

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

Todo corre dentro de tu máquina: FastAPI sirve la API, React muestra las pantallas (con almacenamiento local en IndexedDB) y Ollama con Qwen genera cada texto. La forma exacta de la API vive en [backend/app/schemas.py](backend/app/schemas.py), con su espejo en [frontend/src/api/types.ts](frontend/src/api/types.ts). El modelo solo se llama a través de [backend/app/llm.py](backend/app/llm.py).

## Por qué es distinto

* **Privacidad total.** 100% local: Qwen 14B y los embeddings corren en Ollama en tu máquina, las fuentes tipográficas están empaquetadas en local (verificadas con `npm run check:offline`) y ningún texto del contrato sale a internet.
* **Fundamentos verificados.** `validar_citas` y `depurar` eliminan artículos inventados: cada cita del dictamen, del sparring, del juicio y de la sentencia sale del corpus oficial. Si el modelo no está seguro del número, cita la ley sin número.
* **Corpus jurídico propio.** Índice híbrido local (BM25 más embeddings con `nomic-embed-text`) con 10,701 fragmentos extraídos de 10,431 artículos de 8 leyes mexicanas (algunos artículos largos se dividen en varios fragmentos; ver [data/leyes/CORPUS.md](data/leyes/CORPUS.md)):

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

## Resultados medidos

Todas las evaluaciones corrieron con `qwen2.5:14b` local en Ollama sobre el índice RAG híbrido de 10,701 fragmentos (Recall@5 = 0.833 y MRR = 0.576 en [docs/eval_rag.md](docs/eval_rag.md)).

### Contratos de calibración (3 corridas por contrato)

Fuente: [docs/eval.md](docs/eval.md).

| Contrato | Recall de trampas | Precisión | Citas inválidas restantes | Ataques (promedio / peor) | Juicio (promedio / peor) | Veredicto válido |
|:---|---:|---:|---:|---:|---:|:---|
| Arrendamiento local (arrendatario) | 80.0% | 72.2% | 0 | 31.9 s / 37.9 s | 95.7 s / 98.3 s | 100% (3 de 3) |
| Prestación de servicios | 100.0% | 83.3% | 0 | 28.2 s / 29.6 s | 84.2 s / 88.8 s | 100% (3 de 3) |

### Generalización en contratos nuevos sin ajuste (1 corrida por contrato)

Fuente: [docs/eval_nuevo.md](docs/eval_nuevo.md). Contratos de tipos distintos a los de calibración, sin modificar prompts ni configuración.

| Contrato | Recall de trampas | Precisión | Citas inválidas restantes | Ataques (tiempo) | Juicio (tiempo) | Veredicto válido |
|:---|---:|---:|---:|---:|---:|:---|
| Compraventa de maquinaria (comprador) | 80% (4 de 5) | 67% | 0 | 34.7 s | 80.4 s | sí |
| Contrato laboral (trabajador) | 100% (5 de 5) | 83% | 0 | 24.7 s | 88.1 s | sí |

Tiempos detallados de una corrida completa de punta a punta (subir 0.1 s, ataques 30.8 s, defensa 11.1 s, juicio 81.4 s, informe 4.1 s) en [docs/tiempos.md](docs/tiempos.md).

## Límites conocidos

* **Ventana de contexto en 12,288 tokens.** `NUM_CTX` está configurado en `12288` (`backend/app/config.py`) para equilibrar memoria local y velocidad de inferencia. Contratos muy extensos pueden truncarse si no se incrementa `KEATING_NUM_CTX`.
* **Muestra pequeña en generalización.** Las métricas de compraventa y contrato laboral ([docs/eval_nuevo.md](docs/eval_nuevo.md)) corresponden a una sola corrida por contrato y las trampas fueron anotadas por el mismo equipo que escribió los documentos de prueba, por lo que el recall puede variar entre ejecuciones.
* **Cobertura de fundamentos por construcción.** El indicador de 100% de ataques con fundamento en [docs/eval.md](docs/eval.md) es resultado directo del pipeline de validación (`backend/app/agents/fundamentos.py`): primero `depurar` elimina toda cita inválida que no esté en los fragmentos recuperados, y cuando no queda ninguna cita explícita válida, `fundamentos_de` adjunta los primeros 2 fragmentos recuperados por RAG para esa cláusula como respaldo.

## Siguientes pasos

* Visor del PDF original con marcatextos encima de las cláusulas detectadas.
* Soporte para varios contratos en un mismo juicio.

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

Variables de entorno opcionales: `KEATING_MODEL` (valor base `qwen2.5:14b`), `KEATING_OLLAMA_URL`, `KEATING_NUM_CTX` (valor base `12288`), `KEATING_TEMPERATURE` (valor base `0.3`).

Verifica el backend con `GET /api/status`: debe responder `ollama: true` y `modelo_listo: true`.

Para ver la interfaz sin Ollama ni backend:

```bash
cd frontend
VITE_USE_MOCK=1 npm run dev
```

## Cómo se usó la IA

Los cinco agentes legales (Contraparte, Árbitro de defensa, Actor, Demandado y Juez) son prompts especializados sobre Qwen 2.5 14B corriendo en local, respaldados por recuperación híbrida con `nomic-embed-text` y validación determinista de citas contra las leyes del corpus. El desarrollo del repositorio se realizó el 11 de diciembre de 2026 con apoyo de asistentes de programación trabajando en paralelo sobre módulos acotados, verificados con pruebas unitarias, compilación offline y evaluaciones reales sobre contratos de prueba.

## Privacidad y alcance

* Tus contratos y expedientes se quedan en tu máquina: modelos, índice legal y almacén IndexedDB viven en local.
* Funciona sin conexión una vez descargados los modelos de Ollama.
* Simulación con fines de preparación. No constituye asesoría legal.

## Estructura del repositorio

```
keating/
  backend/app/         FastAPI: main, config, llm, ingest, store, schemas, sse, informe
  backend/app/agents/  prompts, sparring, juicio, fundamentos
  backend/app/routes/  sparring, juicio, informe
  backend/app/rag/     índice legal híbrido, expansión y validación de citas
  frontend/src/        React: pages (Inicio, Expedientes, Expediente, Sparring, Juicio, Upload), components, data/glosario.ts, api/client.ts
  data/leyes/          corpus jurídico (8 leyes en JSONL) e índice local
  demo/                contratos PDF de ejemplo y trampas anotadas
  docs/                evaluaciones, tiempos, video, diseño, pulido, assets
```

Especificación técnica en [SPEC.md](SPEC.md) y guía de interfaz en [docs/DISENO.md](docs/DISENO.md).

## Autor

Diego Dominguez, Tec de Monterrey.

## Licencia

MIT.
