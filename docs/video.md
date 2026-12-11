# Guion del video: Keating (3:00 máximo)

Contrato en pantalla: `demo/arrendamiento_local.pdf` (13 cláusulas, rol Arrendatario).
Escenario del juicio: "El arrendatario dejó de pagar 3 meses de renta y el arrendador exige la pena convencional completa."
Tiempos reales medidos con Qwen 14B local en `docs/tiempos.md`: ataques unos 30 s, defensa unos 11 s, juicio unos 80 s. El juicio no se muestra en tiempo real: se graba la sala y se acelera o se recortan las esperas en edición.

| Tiempo | Parte (SPEC, Guion) | Qué dice (voz) | Qué se ve en pantalla |
|---|---|---|---|
| 0:00 a 0:25 | 1. Problema | "Revisas un contrato solo, en tu laptop, y llegas a la negociación sin haber escuchado jamás a la contraparte. Keating es tu contraparte, tu juez y tu sparring: ataca tu contrato antes de que lo haga el otro abogado. Y corre 100% en tu máquina: tu contrato nunca sale de tu computadora." | Logo de Keating más aviso "Simulación con fines de preparación. No constituye asesoría legal." Pantalla Contrato con el PDF ya cargado. |
| 0:25 a 1:30 | 2. Sparring | "Subo el arrendamiento del local en Zapopan. Keating encuentra 6 cláusulas débiles: la pena de doce mensualidades, la renovación automática con aumento del 12%, la renuncia de defensas. Defiendo la pena y me pone 20 de 100, con réplica y una mejor redacción." | Subir `arrendamiento_local.pdf`, 13 cláusulas detectadas, tabla de ataques en semáforo (alto, medio, bajo). Clic en la SÉPTIMA, escribir defensa, puntaje 20 más `redaccion_sugerida` visible. |
| 1:30 a 2:20 | 3. Juicio | "Lo llevo a juicio con este escenario: tres meses sin pagar. Actor y Demandado debaten en vivo citando cláusulas; el Juez cierra con veredicto: 70 a 30, argumentos débiles y cláusulas decisivas. Las cláusulas que perdí en el sparring entran como munición." | Sala con Actor, Demandado y Juez en vivo (acelerado 8x con letrero "debate acelerado, unos 80 s reales"). Veredicto final en pantalla: probabilidad más `clausulas_decisivas` más `resumen`. |
| 2:20 a 2:50 | 4. Cómo se construyó | "FastAPI atrás, React adelante, y Qwen 14B corriendo local en Ollama: nada sale de la máquina, por secreto profesional. Lo construimos en un día con Cauce, el orquestador de Diego, repartiendo tareas en paralelo entre Antigravity, Cursor y Copilot." | Diagrama simple: React a FastAPI a Ollama local. Terminal con `ollama list` mostrando `qwen2.5:14b` y `GET /api/status` con `modelo_listo: true`. |
| 2:50 a 3:00 | 5. Cierre | "Keating: tu contraparte, tu juez y tu sparring." | Logo más URL del repo. Fin. |

## Notas de grabación

* Precalentar el modelo con una llamada al iniciar el backend (SPEC, Horario).
* Ataques (unos 30 s) y defensa (unos 11 s) sí se muestran en tiempo real; el juicio (unos 80 s) se acelera en edición.
* Si algo tarda, grabar y recortar esperas; no leer números de artículo en voz alta (el modelo cita la ley sin número cuando no está seguro).
* Segundo contrato de repuesto: `demo/prestacion_servicios.pdf` con el escenario de Estudios Horizonte Claro (ver `demo/TRAMPAS.md`).
