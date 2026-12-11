# Corpus jurídico indexado

Índice híbrido generado con `nomic-embed-text` sobre los JSONL locales. Total: **10,701 fragmentos** de 8 leyes.

| Ley | Nombre | Artículos | Fragmentos | Fuente | Última reforma |
|---|---|---:|---:|---|---|
| CCF | Código Civil Federal | 2,915 | 2,919 | https://www.diputados.gob.mx/LeyesBiblio/pdf/CCF.pdf | DOF 14-11-2025 |
| CCJ | Código Civil del Estado de Jalisco | 3,118 | 3,126 | https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/C%C3%B3digos/Documentos_PDF-C%C3%B3digos/C%C3%B3digo%20Civil%20del%20Estado%20de%20Jalisco-110725.pdf | Decreto 29574/LXIII/24, Periódico Oficial El Estado de Jalisco, 12 de octubre de 2024 |
| CCOM | Código de Comercio | 783 | 802 | https://www.diputados.gob.mx/LeyesBiblio/pdf/CCom.pdf | Última reforma publicada DOF 14-11-2025; cantidades actualizadas por Acuerdo DOF 18-02-2026 |
| CNPCF | Código Nacional de Procedimientos Civiles y Familiares | 1,191 | 1,222 | https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPCF.pdf | DOF 15-01-2026 |
| CPCJ | Código de Procedimientos Civiles del Estado de Jalisco | 1,060 | 1,071 | https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/C%C3%B3digos/Documentos_PDF-C%C3%B3digos/C%C3%B3digo%20de%20Procedimientos%20Civiles%20del%20Estado%20de%20Jalisco-250424.pdf | Declaratoria General de Inconstitucionalidad 9/2022 de la SCJN (art. 66), con efectos desde el 5 de septiembre de 2023; último decreto de reforma listado: 28327/LXII/21 declarado inválido a partir del 8 de agosto de 2023 |
| LFPC | Ley Federal de Protección al Consumidor | 182 | 194 | https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf | Última reforma publicada DOF 12-12-2025; actualización de montos de operaciones y multas por Acuerdo DOF 23-12-2025 |
| LFPDPPP | Ley Federal de Protección de Datos Personales en Posesión de los Particulares | 64 | 66 | https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf | Nueva Ley publicada en el Diario Oficial de la Federación el 20 de marzo de 2025; última reforma publicada DOF 14-11-2025 |
| LFT | Ley Federal del Trabajo | 1,118 | 1,301 | https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf | Última reforma publicada 14-05-2026 |
| **Total** | — | **10,431** | **10,701** | — | — |

## Prueba de consultas

Los tres primeros resultados se muestran por identificador e artículo.

1. **pena convencional excesiva:** CCF 510; CCJ 660; CCF 1846. **Malos 1–2:** son tutela y pena criminal, no pena convencional contractual; el tercero sí aborda cláusula penal.
2. **depósito en garantía:** CCF 318; CCJ 669; LFPC 83. **Malos 1–2:** se refieren a garantía de tutores, no depósito contractual; el tercero sí trata garantías de bienes.
3. **jurisdicción Mérida:** CNPCF 80; CCOM 1120; CNPCF 633. **Malos 1 y 3:** son reglas generales o restitución familiar, no competencia territorial por Mérida; el segundo sí acerca jurisdicción territorial mercantil.
4. **renuncia a mejoras:** CCF 2424; LFT 33; CCF 431. **Resultado 1:** mejoras de arrendamiento relevantes; 2 trata renuncia laboral; 3 es usufructo.
5. **datos personales del cliente:** LFPDPPP 6; LFPDPPP 29; LFPDPPP 64. Los tres están dentro de protección de datos personales y son pertinentes.
6. **renovación automática:** LFPC 76 Bis; CCOM 32 Bis 4; CCOM 1042. El primero es directamente pertinente; los otros son registro de garantías y prescripción.
7. **subordinación en prestación de servicios:** CCJ 2254; LFT 197; CCJ 2255. **Resultados 2–3 malos o indirectos:** el primero define servicios profesionales, el tercero los honorarios; el segundo trata trabajadores en buques.
8. **rescisión por falta de pago:** CCF 2310; CCF 2300; CCJ 1890. Los tres son pertinentes a rescisión por falta de pago.
9. **intereses moratorios:** CCF 2915; CPCJ 680; CCF 2094. **Resultados 1 y 3 débiles:** el segundo es directamente procesal y menciona intereses moratorios; los otros tratan garantías hipotecarias e imputación de pagos.
10. **contrato de adhesión:** LFPC 87 Ter; LFPC 88; LFPC 86 Quáter. Los tres pertenecen directamente al capítulo de contratos de adhesión y son pertinentes.
