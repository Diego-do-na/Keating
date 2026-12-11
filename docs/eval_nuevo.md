# Contratos nuevos, sin ajuste

Evaluación de generalización: dos contratos de tipos distintos a los que se usaron para afinar (arrendamiento y prestación de servicios). Prompts, `config.py` y `sparring.py` sin tocar desde el commit de T023. Una ejecución por contrato, qwen2.5:14b local, un solo proceso contra Ollama a la vez.

Contratos: `demo/compraventa_maquinaria.pdf` y `demo/contrato_laboral.pdf` (ficticios). Trampas anotadas antes de correr en `demo/trampas_prueba.json` (5 por contrato).

| Contrato | Recall de trampas | Citas inválidas eliminadas | Citas inválidas restantes | Ataques (tiempo) | Juicio (tiempo) | Veredicto válido |
|---|---:|---:|---:|---:|---:|---|
| Compraventa de maquinaria (comprador) | 80% (4 de 5) | 0 | 0 | 34.7 s | 80.4 s | sí |
| Contrato laboral (trabajador) | 100% (5 de 5) | 0 | 0 | 24.7 s | 88.1 s | sí |

Detalle:
- Compraventa: atacó las cláusulas 3, 4, 5, 6, 7 y 11. Faltó la 2 (precio en dólares a tipo de cambio fijado por el vendedor). Precisión 67%.
- Laboral: atacó 2, 4, 5, 7, 8 y 12. Cubrió las cinco trampas. Precisión 83%.
- Calificar defensa: 11.3 s y 12.3 s.

Conclusión: recall ≥ 70% en ambos, así que no se hizo la iteración de prompts. Los ataques cumplen < 45 s. Limitaciones: una sola ejecución por contrato (muestra pequeña, el recall puede variar ±20 puntos entre corridas, como se vio en arrendamiento) y las trampas las anotó el mismo equipo que escribió los contratos.
