# Pulido visual · Lista de comprobación (`docs/DISENO.md §14`)

Revisión completa de la interfaz de Keating en temas **`noche`** (por defecto) y **`claro`**, ejecutada mediante inspección de código, verificación matemática de contraste WCAG AA, compilación real (`tsc -b && vite build`) y auditoría visual/DOM en Chromium headless sobre el bundle compilado (`1360×900` y `820×900`).

---

## 1. Lista de comprobación (`docs/DISENO.md §14`)

| # | Punto de `docs/DISENO.md §14` | Estado | Evidencia / Hallazgos y arreglos |
|---|---|---|---|
| 1 | Tokens copiados y `data-theme` en `<html>`, con el modo noche probado | ✅ Pasa | `frontend/src/index.css` define `--kt-*` para `claro` y `noche`. `Shell.tsx` inicializa `data-theme="noche"` y alterna con persistencia en `localStorage` (`try/catch`). Verificado en Chromium en ambos temas. |
| 2 | Fuentes servidas localmente, con sus licencias | ✅ Pasa | `Geist` (`100 900`), `Geist Mono` (`400`, `500 700`) y `Lora` (`600`) servidas desde `frontend/src/assets/fonts/` junto con `LICENSE-geist.txt` y `LICENSE-lora.txt`. Confirmado `document.fonts` cargado en Chromium y las 4 `.woff2` empaquetadas en `dist/assets/`. |
| 3 | Fondo en degradado con manchas; el vidrio se nota pero el texto se lee | ✅ Pasa | Degradado 125° + `.blob-a`/`.blob-b` + `FxFondo`. **Corregido:** se eliminaron 4 superficies de vidrio anidado dentro de `SidePanel` (`.glass-pop`) en `PanelDefensa.tsx` y se agregó modo `solid` a `Seg.tsx` para evitar `backdrop-filter` doble dentro de `GlassCard` (`SelectorRol`, `TarjetaEscenario`), respetando el máximo de dos niveles (§6). |
| 4 | Barra lateral: logo, colapsar arriba, secciones, contador, Modo noche; colapsa sola bajo 900px | ✅ Pasa | `KeatingMark` (balanza + Lora 600), botón de colapsar arriba, secciones Contrato / Sparring (con badge) / Juicio, botón Modo noche en el pie. Verificado `[data-collapsed]` automático a `820px`. **Corregido:** `.nav-badge` ahora usa `var(--font-mono)` y tokens `var(--kt-on-dark)` / `var(--kt-side-a)` (antes tenía `--kt-font-mono` indefinido y hex sueltos), y `.nav-item:disabled` usa `opacity: .5`. |
| 5 | Barra superior con controles de vidrio | ✅ Pasa | `StatusChip` (`.glass-control`, LED verde animado con `kt-led`), `EstadoConexion` (`.glass-control`) y título del contrato. **Corregido:** `.top-contrato` en `shell.css` usaba `var(--kt-font-mono)` (inexistente en `index.css`), ahora usa `var(--font-mono)` y trunca limpio con `min-width: 0; max-width: 100%`. |
| 6 | Cifras en Geist Mono; etiquetas en mono mayúsculas | ✅ Pasa | `.figure`, `.label`, `.nav-badge`, `.top-contrato`, costos, puntajes y probabilidades rinden en `Geist Mono` con `tabular-nums`. **Corregido:** `Sparring.tsx` usaba `font-titulo text-2xl` (clase inexistente) y omitía `<span className="label">SPARRING</span>`; `TablaAtaques.tsx` y `PanelDefensa.tsx` ahora formatean IDs como `CL. 03` en `text-savings` (`§0.9`, `§7`). |
| 7 | Presencia del agente en los lugares donde algo trabaja, siempre con texto | ✅ Pasa | `AgentPresence` con `role="status"` presente en Contrato (`Contraparte`), Sparring (`Contraparte` en vacío, buscando ataques, evaluando defensa, réplica y error) y Juicio (`Actor`, `Demandado`, `Juez` en sala, progreso y veredicto). **Corregido:** agregado `role="presentation"` en el icono decorativo de paso activo en `EstadoTrabajando.tsx`. |
| 8 | Cinco estados por pantalla | ✅ Pasa | Contrato (`Upload.tsx`) y Juicio (`Juicio.tsx`) ya resolvían los cinco estados. **Corregido en `Sparring.tsx`:** se completaron los cinco estados (§10) — Vacío con `AgentPresence` `idle` `lg`, bloque punteado `--kt-savings`, botón `"Subir contrato"` y nota de privacidad; Trabajando con `AgentPresence` `working` + pasos en vivo (`✓` / en curso / pendiente) + esqueletos dentro de `GlassCard`; Error con `AgentPresence` `error`, `role="alert"`, explicación de qué no pasó, `"Reintentar"` y `"Volver al contrato"`; Éxito con `Aviso` cerrable (`onClose`), hora y folio. También se añadió `onClose` al aviso de error de `PanelDefensa.tsx`. |
| 9 | Foco visible, `aria-label` en iconos, `aria-current` en navegación | ✅ Pasa | `:focus-visible` global (`2px solid var(--kt-focus-ring)`, `#D5DED9` en barra lateral), `<nav aria-label="Secciones">`, `aria-current="page"`. Verificado 0 botones sin nombre accesible en Chromium (`unnamedButtons: []`). **Corregido:** añadido `aria-label="Modo noche"` al botón de tema en `Shell.tsx` (crítico al colapsar la barra), `aria-hidden="true"` al `.nav-badge` duplicado, restauración de foco al cerrar `SidePanel.tsx`, `scope="col"` en `TablaAtaques.tsx` y `focus-visible:outline-[var(--kt-focus-ring)]` explícito en filas interactivas. |
| 10 | Contraste AA en claro y noche | ✅ Pasa | Todas las parejas de tokens medidas cumplen ≥ 4.5:1 para texto normal (ver tabla en §2). |
| 11 | Ninguna acción externa sin un segundo clic que muestre a quién va | ✅ Pasa | Keating corre 100% en local. El único enlace externo (`Ver fuente oficial`) vive dentro de `FundamentoPopover.tsx`, lo que exige un primer clic en la píldora de fundamento para inspeccionar ley/extracto y un segundo clic explícito para abrir la fuente oficial. |

---

## 2. Verificación de contraste WCAG AA (claro y noche)

Contraste calculado sobre los tokens de `frontend/src/index.css`, incluyendo composición real de `.glass` (`--kt-glass-b`: `0.77` en claro, `0.84` en noche) sobre el fondo y sobre `--kt-blob-1`:

| Pareja (primer plano / fondo) | Claro | Noche | Mínimo AA |
|---|---:|---:|---:|
| `--kt-text` / vidrio (`--kt-glass-b`) | **17.09:1** | **15.24:1** | 4.5:1 |
| `--kt-text-secondary` / vidrio | **9.43:1** | **9.25:1** | 4.5:1 |
| `--kt-text-muted` / vidrio sobre blob | **5.68:1** | **6.05:1** | 4.5:1 |
| `--kt-text-muted` / `--kt-bg` | **5.48:1** | **6.52:1** | 4.5:1 |
| `--kt-text-inverse` / `--kt-savings` (botón primario) | **9.95:1** | **8.28:1** | 4.5:1 |
| `--kt-text-inverse` / `--kt-danger` (botón peligro) | **8.07:1** | **7.85:1** | 4.5:1 |
| `--kt-savings` / `--kt-surface` (IDs de cláusula) | **9.95:1** | **7.63:1** | 4.5:1 |
| `--kt-savings-text` / `--kt-savings-soft` | **9.37:1** | **8.74:1** | 4.5:1 |
| `--kt-attention-text` / `--kt-attention-soft` | **7.19:1** | **8.93:1** | 4.5:1 |
| `--kt-danger-text` / `--kt-danger-soft` | **8.12:1** | **8.21:1** | 4.5:1 |
| `--kt-info-text` / `--kt-info-soft` | **7.69:1** | **9.22:1** | 4.5:1 |
| `--kt-on-dark` / `--kt-side-c` (barra lateral / KPI hero) | **11.03:1** | **13.55:1** | 4.5:1 |
| `--kt-on-dark-2` / `--kt-side-c` (barra lateral / KPI hero) | **6.79:1** | **8.34:1** | 4.5:1 |

---

## 3. Movimiento (`kt-in` escalonado) y colores sueltos

- **Escalonamiento `kt-in` (50 ms, §11):**
  - `Upload.tsx`: `ZonaCarga` (`0ms`) → `SelectorRol` (`50ms`) en estado vacío; KPIs (`0 / 50 / 100ms`) → `SelectorRol` (`150ms`) → tarjetas de `TablaClausulas` (`idx * 50ms`) en estado con datos.
  - `Sparring.tsx`: KPIs (`0 / 50 / 100ms`), filas de `TablaAtaques` (`idx * 50ms`), `GlassCard` con `animate` en estados vacío, trabajando y error.
  - `Juicio.tsx` / `SalaJuicio.tsx` / `PanelVeredicto.tsx`: columnas de sala ajustadas de `60ms` a `50ms` (`orden * 50ms`); barra de probabilidad (`50ms`), lista de argumentos débiles (`idx * 50ms`), cláusulas decisivas (`idx * 50ms`) y bloque de fundamentos (`100ms`).
  - `prefers-reduced-motion: reduce`: cubierto globalmente en `frontend/src/index.css` y en los hooks `useReducedMotion` (`AnimatedNumber`, `StreamingText`, `PanelDefensa`, `PanelVeredicto`).
- **Colores sueltos:**
  - Sin clases de color genéricas de Tailwind (`text-red-*`, `bg-green-*`, `text-gray-*`, etc.) en `frontend/src/components/` ni `frontend/src/pages/`.
  - Reemplazado `bg-[rgba(237,241,239,0.18)]` por `bg-on-dark/20` en `PanelVeredicto.tsx` y `#E9EEEB` / `#0D1713` por `var(--kt-on-dark)` / `var(--kt-side-a)` en `shell.css`.
  - Los únicos `rgba`/hex restantes corresponden literalmente a la especificación del sistema (`§5` barra lateral `#D5DED9` y blancos al 5–16%, `§7` velo `rgba(10,15,13,0.3)` en `SidePanel` y borde `rgba(255,255,255,0.18)` en `Kpi hero`).

---

## 4. Notas fuera de scope (solo observación, sin editar)

1. **`scripts/check_offline.mjs`**: `npm run check:offline` detecta la cadena de texto `https://github.com/vercel-labs/vgpu/issues/294` dentro del código empaquetado de `vgpu`, porque el script compara `new URL(...).host` (`github.com`) contra `"github.com/vercel-labs/vgpu"` (que incluye ruta). No hay llamadas externas ni fuentes por CDN en la app.
2. **`frontend/index.html`**: el `<html lang="es">` inicial no trae `data-theme="noche"` estático (React lo aplica inmediatamente al montar `Shell.tsx`).
3. **`KeatingMark` en tema `claro`**: el plato izquierdo usa `var(--kt-savings)` tal como manda `docs/DISENO.md §0.8`; en tema `claro` (`#234A39`) queda sutil sobre la barra lateral oscura (`#0D1713`–`#15261E`), mientras que en `noche` (`#8FB5A0`) resalta con alto contraste. Se mantuvo fiel a §0.8.
