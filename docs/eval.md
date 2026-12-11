# Evaluación real de trampas

Ejecuciones: 3. Ollama local: qwen2.5:14b.
Índice RAG: 10701 fragmentos.

## Métricas por contrato

| Contrato | Métrica | Promedio | Peor caso |
|---|---|---:|---:|
| Arrendamiento local | Recall de trampas | 60.0% | 40.0% |
| Arrendamiento local | Precisión de ataques | 66.7% | 66.7% |
| Arrendamiento local | Ataques con fundamento | 100.0% | 100.0% |
| Arrendamiento local | Citas inválidas eliminadas | 0.7 | 2 |
| Arrendamiento local | Citas inválidas restantes | 0.0 | 0 |
| Arrendamiento local | Validez del veredicto | 100.0% | sí |
| Prestación de servicios | Recall de trampas | 80.0% | 80.0% |
| Prestación de servicios | Precisión de ataques | 66.7% | 66.7% |
| Prestación de servicios | Ataques con fundamento | 100.0% | 100.0% |
| Prestación de servicios | Citas inválidas eliminadas | 0.0 | 0 |
| Prestación de servicios | Citas inválidas restantes | 0.0 | 0 |
| Prestación de servicios | Validez del veredicto | 100.0% | sí |

## Latencia por paso

| Contrato | Paso | Promedio | Peor caso |
|---|---|---:|---:|
| Arrendamiento local | Ingesta | 76 ms | 146 ms |
| Arrendamiento local | Sparring (ataques) | 40677 ms | 55976 ms |
| Arrendamiento local | Sparring (calificar defensa) | 16578 ms | 24510 ms |
| Arrendamiento local | Juicio | 126227 ms | 182192 ms |
| Prestación de servicios | Ingesta | 74 ms | 102 ms |
| Prestación de servicios | Sparring (ataques) | 35074 ms | 39248 ms |
| Prestación de servicios | Sparring (calificar defensa) | 17836 ms | 28711 ms |
| Prestación de servicios | Juicio | 94468 ms | 114537 ms |

## Lista para el video

- **Arrendamiento local:** recall de trampas 60.0%; precisión 66.7%; ataques con fundamento 100.0%; veredicto válido 100.0%.
- **Prestación de servicios:** recall de trampas 80.0%; precisión 66.7%; ataques con fundamento 100.0%; veredicto válido 100.0%.
