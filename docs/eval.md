# Evaluación real de trampas

Ejecuciones: 3. Ollama local: qwen2.5:14b.
Índice RAG: 10701 fragmentos.

## Métricas por contrato

| Contrato | Métrica | Promedio | Peor caso |
|---|---|---:|---:|
| Arrendamiento local | Recall de trampas | 80.0% | 80.0% |
| Arrendamiento local | Precisión de ataques | 72.2% | 66.7% |
| Arrendamiento local | Ataques con fundamento | 100.0% | 100.0% |
| Arrendamiento local | Citas inválidas eliminadas | 0.3 | 1 |
| Arrendamiento local | Citas inválidas restantes | 0.0 | 0 |
| Arrendamiento local | Validez del veredicto | 100.0% | sí |
| Prestación de servicios | Recall de trampas | 100.0% | 100.0% |
| Prestación de servicios | Precisión de ataques | 83.3% | 83.3% |
| Prestación de servicios | Ataques con fundamento | 100.0% | 100.0% |
| Prestación de servicios | Citas inválidas eliminadas | 0.3 | 1 |
| Prestación de servicios | Citas inválidas restantes | 0.0 | 0 |
| Prestación de servicios | Validez del veredicto | 100.0% | sí |

## Latencia por paso

| Contrato | Paso | Promedio | Peor caso |
|---|---|---:|---:|
| Arrendamiento local | Ingesta | 574 ms | 1693 ms |
| Arrendamiento local | Sparring (ataques) | 31917 ms | 37864 ms |
| Arrendamiento local | Sparring (calificar defensa) | 11196 ms | 11784 ms |
| Arrendamiento local | Juicio | 95705 ms | 98316 ms |
| Prestación de servicios | Ingesta | 17 ms | 23 ms |
| Prestación de servicios | Sparring (ataques) | 28196 ms | 29570 ms |
| Prestación de servicios | Sparring (calificar defensa) | 10560 ms | 11470 ms |
| Prestación de servicios | Juicio | 84223 ms | 88790 ms |

## Lista para el video

- **Arrendamiento local:** recall de trampas 80.0%; precisión 72.2%; ataques con fundamento 100.0%; veredicto válido 100.0%.
- **Prestación de servicios:** recall de trampas 100.0%; precisión 83.3%; ataques con fundamento 100.0%; veredicto válido 100.0%.

## T023: antes y después del afinado

Cambios (una sola iteración, 3 ejecuciones × 2 contratos con qwen2.5:14b real):

- `prompts.contraparte_system`: revisa todas las cláusulas, una por cláusula, con lista de riesgos típicos (renovación o aumento unilateral, pena convencional, renuncias, datos personales ausentes o incompletos, jurisdicción ajena, terminación desbalanceada), ejemplo breve de buen ataque, ataques de máx. 40 palabras (antes 60) y `costo_posible` ≤12 palabras.
- `sparring.emitir_ataques`: consulta RAG corta (título + 280 caracteres), k=3 por cláusula, máx. 12 fragmentos en el prompt (antes 20).
- `config.py`: `TEMPERATURE` 0.6 → 0.3 y `NUM_CTX` 24576 → 12288.

| Contrato | Métrica | Antes | Después | Meta |
|---|---|---:|---:|---|
| Arrendamiento local | Recall de trampas (peor caso) | 40.0% | 80.0% | ≥ 80% |
| Arrendamiento local | Recall de trampas (promedio) | 60.0% | 80.0% | |
| Arrendamiento local | Citas inválidas restantes | 0 | 0 | 0 |
| Arrendamiento local | Veredicto válido | 3 de 3 | 3 de 3 | 3 de 3 |
| Arrendamiento local | Ataques completos (promedio / peor) | 40.7 s / 56.0 s | 31.9 s / 37.9 s | < 45 s |
| Prestación de servicios | Recall de trampas (peor caso) | 80.0% | 100.0% | ≥ 80% |
| Prestación de servicios | Recall de trampas (promedio) | 80.0% | 100.0% | |
| Prestación de servicios | Citas inválidas restantes | 0 | 0 | 0 |
| Prestación de servicios | Veredicto válido | 3 de 3 | 3 de 3 | 3 de 3 |
| Prestación de servicios | Ataques completos (promedio / peor) | 35.1 s / 39.2 s | 28.2 s / 29.6 s | < 45 s |

Nota: las citas inválidas que el modelo escribió y `depurar` eliminó bajaron de 0.7 a 0.3 por corrida en arrendamiento; las que quedan en la salida final son 0. Además, el indicador "Ataques con fundamento 100.0%" se cumple por construcción en el pipeline de validación (`backend/app/agents/fundamentos.py`): primero `depurar` elimina cualquier cita que no coincida con los fragmentos recuperados, y cuando no queda ninguna cita explícita válida, `fundamentos_de` adjunta los primeros 2 fragmentos recuperados por RAG para esa cláusula como respaldo. Los resultados en contratos nuevos sin ajuste adicional están en [docs/eval_nuevo.md](eval_nuevo.md).
