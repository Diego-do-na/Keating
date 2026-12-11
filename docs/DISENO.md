# Keating · Sistema de diseño

Guía de estilo de Keating. Los tokens y la base YA están en `frontend/src/index.css` (prefijo `--kt-`) junto con las fuentes en `frontend/src/assets/fonts/`. No los dupliques: úsalos.

## 0. Reglas propias de Keating (mandan sobre lo de abajo)

1. **Todo componente se escribe hoy, desde esta guía.** No copies componentes de otros proyectos.
2. **Tema por defecto: `noche`.** El botón Modo noche alterna con `claro` y guarda la elección en localStorage (con try/catch).
3. **Secciones de la barra lateral:** Contrato (icono documento), Sparring (icono espadas o rayo; contador = ataques sin defender), Juicio (icono balanza). Pie: Modo noche.
4. **Barra superior:** chip con LED "Qwen local activo" (de `api.status`; apagado = "Ollama no responde"), nombre del contrato cargado en mono, y nada más.
5. **Pie fijo del contenido:** "Simulación con fines de preparación. No constituye asesoría legal." y "Tu contrato nunca sale de esta computadora."
6. **Colores de riesgo:** alto = `danger`, medio = `attention`, bajo = `savings`. Siempre con la palabra escrita (ALTO, MEDIO, BAJO).
7. **Agentes con presencia (§9):** Contraparte, Actor, Demandado, Juez. El que habla está en `working`; los demás en `idle`; el Juez en `done` al dar veredicto.
8. **Logo de Keating:** propio, NO el de puntos de la guía. Una balanza minimalista de trazo (2 platos y fiel) en `currentColor` con el plato izquierdo en `--kt-savings`. Wordmark "Keating" en Lora 600.
9. **Cifras en mono:** puntajes, probabilidades, números de cláusula ("CL. 03"), costos.
10. **Voz:** español de México, directo. Botones con verbo: "Subir contrato", "Defender cláusula", "Llevar a juicio", "Iniciar juicio", "Copiar redacción".
12. Los ejemplos de texto de las secciones de abajo (ahorro, suscripciones, Sports World) son de otro dominio: tradúcelos a Keating (cláusulas, ataques, juicio).
11. Utilidades de Tailwind disponibles: `bg-surface`, `bg-surface-muted`, `text-texto`, `text-secundario`, `text-muted`, `text-inverso`, `border-borde`, `border-borde-fuerte`, `bg-savings`, `bg-savings-soft`, `text-savings-text`, `border-savings-border`, y lo mismo para `attention`, `danger`, `info`; `font-sans`, `font-mono`, `font-serif`; `rounded-kt-sm`, `rounded-kt`, `rounded-kt-lg`. Clases globales: `.glass`, `.glass-control`, `.glass-pop`, `.label`, `.figure`, `.wordmark`, `.kt-in`; animaciones `kt-led`, `kt-rise`, `kt-wait`, `kt-pulse`. Nada de colores sueltos.

---



---

## 1. Principios

1. **Sobrio y técnico.** Verdes bosque y grises. Nada de verde menta, neón ni degradados azul-morado.
2. **Un tablero, no un asistente por pasos.** Una barra lateral con secciones; cada sección es una pantalla completa con lo importante arriba.
3. **El agente se ve trabajar.** Su presencia (puntos animados) aparece donde algo está pasando, siempre con texto.
4. **Nada se envía sin confirmación.** Toda acción con efecto externo muestra a quién va y pide un segundo clic.
5. **Vidrio con contraste.** El vidrio es lo bastante opaco para que todo texto cumpla AA en ambos temas.
6. **Cifras en mono.** Montos, IDs, fechas, etiquetas y bitácoras van en monoespaciada con números tabulares.

---

## 2. Tipografía y fuentes

| Uso | Familia | Archivo | Licencia |
|---|---|---|---|
| Interfaz y títulos | **Geist** (variable 100–900) | `geist-latin-wght-normal.woff2` | OFL |
| Cifras, IDs, fechas, etiquetas | **Geist Mono** 400 y 500 | `GeistMono-Regular.woff2`, `GeistMono-Medium.woff2` | OFL |
| Nombre de la marca (logotipo) | **Lora** 600 | `lora-latin-600-normal.woff2` | OFL |

Los archivos están en `web/src/assets/fonts/` con sus licencias. Sirve las fuentes desde tu proyecto (no desde Google Fonts) para que funcionen sin internet.

**Escala** (chica, de herramienta financiera):

| Token | Tamaño | Uso |
|---|---|---|
| `--kt-text-sm` | 13px | Texto secundario, botones chicos |
| `--kt-text-base` | 14px | Cuerpo |
| `--kt-text-lg` | 18px | Títulos de sección |
| `--kt-text-xl` | 26px | Título de página |
| `--kt-text-xxl` | 36px | Cifra principal |

Reglas:
- Títulos en Geist 550–650 con interletrado negativo (`-0.02em` a `-0.035em`).
- Etiquetas tipo "AHORRO ANUAL": Geist Mono 500, 10.5px, mayúsculas, `letter-spacing: .08em`, color `--kt-text-muted`.
- Todas las cifras con `font-variant-numeric: tabular-nums` (ya está en `body`).
- Lora solo en el logotipo. Nunca en la interfaz.

---

## 3. Tokens (copiar tal cual)

Cambia el prefijo `--kt-` por el de tu proyecto si quieres; los nombres de los tokens se conservan. El tema se elige con `data-theme="claro"` o `data-theme="noche"` en `<html>`.

```css
@font-face { font-family: "Geist"; src: url("./assets/fonts/geist-latin-wght-normal.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "Geist Mono"; src: url("./assets/fonts/GeistMono-Regular.woff2") format("woff2"); font-weight: 400; font-display: swap; }
@font-face { font-family: "Geist Mono"; src: url("./assets/fonts/GeistMono-Medium.woff2") format("woff2"); font-weight: 500 700; font-display: swap; }
@font-face { font-family: "Lora"; src: url("./assets/fonts/lora-latin-600-normal.woff2") format("woff2"); font-weight: 600; font-display: swap; }

:root,
[data-theme="claro"] {
  color-scheme: light;

  /* Fondo: grises neutros con un toque de bosque */
  --kt-bg: #EDEFEE;
  --kt-bg-2: #E7EAE8;
  --kt-bg-3: #E1E5E3;
  --kt-blob-1: #2B4A3C;
  --kt-blob-2: #C9CFCC;

  /* Barra lateral y superficies oscuras */
  --kt-side-a: #0D1713;
  --kt-side-b: #15261E;
  --kt-side-c: #22382D;
  --kt-on-dark: #EDF1EF;
  --kt-on-dark-2: #B6C1BC;

  /* Vidrio */
  --kt-glass-a: rgba(255, 255, 255, 0.91);
  --kt-glass-b: rgba(255, 255, 255, 0.77);
  --kt-glass-hi: rgba(255, 255, 255, 1);

  --kt-surface: #FFFFFF;
  --kt-surface-muted: #F2F4F3;
  --kt-border: #DFE3E1;
  --kt-border-strong: #C9CFCC;

  --kt-text: #111815;
  --kt-text-secondary: #3B4540;
  --kt-text-muted: #58625D;
  --kt-text-inverse: #FFFFFF;

  /* Bosque: acción principal y ahorro */
  --kt-savings: #234A39;
  --kt-savings-hover: #1A3A2C;
  --kt-savings-soft: #E6EDEA;
  --kt-savings-border: #B9CBC2;
  --kt-savings-text: #1F4233;

  /* Atención: espera aprobación, suscripción fantasma */
  --kt-attention: #7A5410;
  --kt-attention-hover: #5F410C;
  --kt-attention-soft: #F7F0E1;
  --kt-attention-border: #E3CFA2;
  --kt-attention-text: #6A490E;

  /* Peligro: errores, cargo duplicado */
  --kt-danger: #8F2F27;
  --kt-danger-hover: #74251F;
  --kt-danger-soft: #F6E6E4;
  --kt-danger-border: #E2B8B3;
  --kt-danger-text: #7A271F;

  /* Información: aumento de precio (solo con significado, no decorativo) */
  --kt-info: #2D5670;
  --kt-info-soft: #E5EDF2;
  --kt-info-border: #B5C9D6;
  --kt-info-text: #284C63;

  --kt-focus-ring: #234A39;

  --kt-shadow-sm: 0 1px 2px rgba(16, 24, 20, 0.06);
  --kt-shadow-md: 0 14px 36px rgba(16, 24, 20, 0.12), inset 0 1px 0 rgba(255, 255, 255, 1);
  --kt-shadow-lg: 0 30px 80px rgba(16, 24, 20, 0.2);

  --kt-font-sans: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --kt-font-mono: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  --kt-font-serif: "Lora", Georgia, serif;
  --kt-text-sm: 13px;
  --kt-text-base: 14px;
  --kt-text-lg: 18px;
  --kt-text-xl: 26px;
  --kt-text-xxl: 36px;

  --kt-radius-sm: 5px;      /* botones, campos, navegación */
  --kt-radius: 8px;         /* tarjetas, barra lateral */
  --kt-radius-lg: 16px;     /* caja de preguntas, paneles, menús */
  --kt-radius-pill: 9999px; /* chips */

  --kt-blur-sm: 8px;        /* barra superior, controles */
  --kt-blur-md: 14px;       /* tarjetas */
  --kt-blur-lg: 24px;       /* paneles laterales, menús, fondos de diálogo */

  --kt-space-4: 4px;
  --kt-space-8: 8px;
  --kt-space-16: 16px;
  --kt-space-24: 24px;
  --kt-space-32: 32px;
}

[data-theme="noche"] {
  color-scheme: dark;

  --kt-bg: #0B0E0D;
  --kt-bg-2: #0F1312;
  --kt-bg-3: #111614;
  --kt-blob-1: #1D3A2E;
  --kt-blob-2: #1C2421;

  --kt-side-a: #070B09;
  --kt-side-b: #0E1813;
  --kt-side-c: #17281F;

  --kt-glass-a: rgba(23, 28, 26, 0.91);
  --kt-glass-b: rgba(19, 24, 22, 0.84);
  --kt-glass-hi: rgba(255, 255, 255, 0.08);

  --kt-surface: #171C1A;
  --kt-surface-muted: #121614;
  --kt-border: #2A312E;
  --kt-border-strong: #3A423E;

  --kt-text: #E9EDEB;
  --kt-text-secondary: #B3BCB7;
  --kt-text-muted: #8E9893;
  --kt-text-inverse: #0B1410;   /* texto sobre --kt-savings, que en noche es claro */

  --kt-savings: #8FB5A0;
  --kt-savings-hover: #A5C4B3;
  --kt-savings-soft: #1A2620;
  --kt-savings-border: #34493E;
  --kt-savings-text: #A9C9B8;

  --kt-attention: #D9B26A;
  --kt-attention-hover: #E4C285;
  --kt-attention-soft: #2A2316;
  --kt-attention-border: #5A4826;
  --kt-attention-text: #E0C088;

  --kt-danger: #E5928A;
  --kt-danger-hover: #EDA9A2;
  --kt-danger-soft: #2C1A18;
  --kt-danger-border: #5D3531;
  --kt-danger-text: #EBA59E;

  --kt-info: #93B9D2;
  --kt-info-soft: #17222A;
  --kt-info-border: #34495A;
  --kt-info-text: #A8C8DD;

  --kt-focus-ring: #8FB5A0;

  --kt-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
  --kt-shadow-md: 0 18px 44px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  --kt-shadow-lg: 0 30px 80px rgba(0, 0, 0, 0.65);
}
```

**Cuándo usar cada color**

| Token | Significado | Nunca |
|---|---|---|
| `--kt-savings` | Acción principal, foco, ahorro, lo recuperable en gráficas | Como fondo grande |
| `--kt-attention` | Espera aprobación, suscripción fantasma | Decoración |
| `--kt-danger` | Error, cargo duplicado, acción destructiva | Para "llamar la atención" |
| `--kt-info` | Aumento de precio | Para resaltar bloques (usa `savings-soft`) |
| `--kt-side-*` | Barra lateral, tarjeta principal destacada | En texto |

Los colores de estado siempre van acompañados de su nombre escrito; nunca dependas solo del color.

---

## 4. Base global

```css
*, *::before, *::after { box-sizing: border-box; }

html {
  font-family: var(--kt-font-sans);
  font-size: var(--kt-text-base);
  line-height: 1.5;
  color: var(--kt-text);
  background-color: var(--kt-bg);
}

body {
  margin: 0;
  min-height: 100vh;
  /* El degradado entre tonos del fondo */
  background: linear-gradient(125deg, var(--kt-bg) 0%, var(--kt-bg-2) 55%, var(--kt-bg-3) 100%) fixed;
  color: var(--kt-text);
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: antialiased;
}

button, input, select, textarea { font: inherit; color: inherit; }
button { cursor: pointer; }

:focus-visible { outline: 2px solid var(--kt-focus-ring); outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 5. Distribución (layout)

```
┌──────────┬───────────────────────────────────────────────┐
│ [logo] ▢ │ [Mes|Trimestre|Año]      ● IA local activa  🔔 │  ← barra superior
│          ├───────────────────────────────────────────────┤
│ ⌂ Inicio │                                               │
│ ☰ Acciones (4)            contenido de la sección        │
│ ▥ Dinero │            (tarjetas de vidrio sobre          │
│ ▦ Apps   │             el fondo en degradado)            │
│ ◯ Agentes│                                               │
│          │                                               │
│ ☾ Noche  │  pie: "Nada se envía sin tu confirmación."    │
└──────────┴───────────────────────────────────────────────┘
```

- **Barra lateral flotante:** 232px de ancho (68px colapsada), separada 14px de los bordes, esquinas de 8px, oscura con degradado bosque. Es el **único** lugar para cambiar de sección.
- **Arriba de la barra:** logo con nombre a la izquierda y botón de colapsar a la derecha (como en Gemini). Al colapsar, el logo queda solo y el botón baja debajo de él.
- **Navegación:** iconos de trazo de 16px + etiqueta (`<span class="nav-label">`; no la llames `.label`, que es la etiqueta mono de las cifras). La sección activa lleva fondo blanco al 16 % y una barrita de 3px a la izquierda. El contador va en una píldora clara.
- **Pie de la barra:** Modo noche (y, si existe, Buscar ⌘K).
- **Barra superior:** controles de vidrio de 32–34px: selector segmentado, indicador de estado con LED, campana con contador y menú.
- **Contenido:** ancho máximo ~1160px, centrado, 22–26px de margen. Título de página con etiqueta mono arriba y una línea de contexto debajo.
- **Fondo:** degradado de 125° más dos manchas difusas (*blobs*) fijas, de baja opacidad.
- Bajo **900px** la barra se colapsa sola; bajo **760px** las rejillas pasan a una columna.

### CSS de la estructura

```css
.shell { position: relative; display: flex; min-height: 100vh; isolation: isolate; }

/* Manchas difusas del fondo */
.blob {
  position: fixed; z-index: -1; border-radius: 50%; pointer-events: none;
  -webkit-mask-image: radial-gradient(closest-side, #000, rgba(0,0,0,.5) 45%, transparent);
          mask-image: radial-gradient(closest-side, #000, rgba(0,0,0,.5) 45%, transparent);
}
.blob-a { width: 760px; height: 760px; left: -200px; top: -300px; background: var(--kt-blob-1); opacity: .22; }
.blob-b { width: 640px; height: 640px; right: -160px; top: 10%;  background: var(--kt-blob-2); opacity: .45; }

/* Barra lateral */
.side {
  position: sticky; top: 14px; flex: none;
  display: flex; flex-direction: column; gap: 20px;
  width: 232px; height: calc(100vh - 28px); margin: 14px 0 14px 14px; padding: 16px 12px;
  border-radius: var(--kt-radius);
  border: 1px solid rgba(255,255,255,.14);
  color: var(--kt-on-dark);
  background: linear-gradient(165deg, var(--kt-side-a), var(--kt-side-b) 60%, var(--kt-side-c));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.16), var(--kt-shadow-lg);
  transition: width .25s cubic-bezier(.16,1,.3,1);
}
.side :focus-visible { outline-color: #D5DED9; }
.side-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-left: 8px; min-height: 36px; }

.nav { display: flex; flex-direction: column; gap: 2px; }
.nav-item {
  position: relative; display: flex; align-items: center; gap: 12px;
  min-height: 40px; padding: 0 11px; border: 0; border-radius: var(--kt-radius-sm);
  background: none; color: var(--kt-on-dark-2); font-size: 13.5px; text-align: left; white-space: nowrap;
  transition: background-color .2s, color .2s;
}
.nav-item:hover { background: rgba(255,255,255,.09); color: #fff; }
.nav-item[aria-current="page"] { background: rgba(255,255,255,.16); color: #fff; font-weight: 600; }
.nav-item[aria-current="page"]::before {
  content: ""; position: absolute; left: -12px; top: 10px; bottom: 10px; width: 3px;
  border-radius: 0 3px 3px 0; background: var(--kt-on-dark-2);
}
.nav-badge {
  margin-left: auto; min-width: 20px; height: 18px; padding: 0 6px; border-radius: 9px;
  background: #E9EEEB; color: #0D1713; font: 600 10.5px/18px var(--kt-font-mono); text-align: center;
}
.icon { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }

.side-foot { margin-top: auto; padding-top: 12px; border-top: 1px solid rgba(255,255,255,.12); }
.side-btn {
  display: flex; align-items: center; gap: 10px; width: 100%; min-height: 36px; padding: 0 11px;
  border-radius: var(--kt-radius-sm); border: 1px solid rgba(255,255,255,.18);
  background: rgba(255,255,255,.05); color: var(--kt-on-dark); font-size: 12.5px;
}
.side-btn:hover { background: rgba(255,255,255,.12); }

/* Colapsada */
[data-collapsed] .side { width: 68px; }
.nav-label { overflow: hidden; }
[data-collapsed] .nav-label, [data-collapsed] .nav-badge { display: none; }
[data-collapsed] .side-top { flex-direction: column; padding-left: 0; gap: 12px; }
[data-collapsed] .nav-item, [data-collapsed] .side-btn { justify-content: center; padding: 0; }

/* Columna principal y barra superior */
.main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.top { display: flex; align-items: center; gap: 10px; padding: 14px 24px 0; }
.content { width: 100%; max-width: 1160px; margin: 0 auto; padding: 22px 26px 48px; display: flex; flex-direction: column; gap: 22px; }
```

Iconos usados (trazos de 24×24, `stroke-width: 1.7`):

| Sección | `path d` |
|---|---|
| Inicio | `M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z` |
| Acciones | `M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2` |
| Dinero | `M4 20h16M7 16v-6M12 16V5M17 16v-9` |
| Apps | `M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z` |
| Agentes | `M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c1-4 4-6 8-6s7 2 8 6` |
| Colapsar | `M4 5h16v14H4zM9 5v14` |
| Campana | `M6 9a6 6 0 1 1 12 0c0 5 2 7 2 7H4s2-2 2-7M10 20a2 2 0 0 0 4 0` |
| Noche | `M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z` |

---

## 6. Vidrio (glassmorphism)

La receta tiene cuatro partes y todas son necesarias:

1. **Relleno en degradado semitransparente** de `--kt-glass-a` (arriba-izquierda) a `--kt-glass-b`.
2. **Desenfoque** del fondo con `backdrop-filter: blur(...)`.
3. **Borde de 1px** con `--kt-border`.
4. **Sombra** con brillo interior arriba (`--kt-shadow-md` ya lo incluye).

```css
.glass {
  background: linear-gradient(145deg, var(--kt-glass-a), var(--kt-glass-b));
  -webkit-backdrop-filter: blur(var(--kt-blur-md));
          backdrop-filter: blur(var(--kt-blur-md));
  border: 1px solid var(--kt-border);
  border-radius: var(--kt-radius);
  box-shadow: var(--kt-shadow-md);
}

/* Controles de la barra superior: vidrio más ligero */
.glass-control {
  background: var(--kt-glass-b);
  -webkit-backdrop-filter: blur(var(--kt-blur-sm));
          backdrop-filter: blur(var(--kt-blur-sm));
  border: 1px solid var(--kt-border);
  border-radius: var(--kt-radius-sm);
}

/* Menús y paneles laterales: más desenfoque y sombra grande */
.glass-pop {
  background: linear-gradient(145deg, var(--kt-glass-a), var(--kt-glass-b));
  -webkit-backdrop-filter: blur(var(--kt-blur-lg));
          backdrop-filter: blur(var(--kt-blur-lg));
  border: 1px solid var(--kt-border);
  border-radius: var(--kt-radius-lg);
  box-shadow: var(--kt-shadow-lg);
}
```

Reglas del vidrio:
- **Máximo dos niveles:** tarjeta de vidrio sobre el fondo; dentro de ella, superficies sólidas (`--kt-surface`), no otro vidrio.
- **Opacidad mínima:** 0.77 en claro y 0.84 en noche. Más transparente y el texto pierde contraste AA.
- El vidrio solo luce si hay algo detrás: por eso existen el degradado y las manchas del fondo.
- En la barra lateral oscura, los "vidrios" son blancos al 5–16 % (`rgba(255,255,255,.05–.16)`).

---

## 7. Componentes

### Botones

| Variante | Fondo | Texto | Uso |
|---|---|---|---|
| Primario | `--kt-savings` | `--kt-text-inverse` | Una acción principal por bloque |
| Secundario | `--kt-surface` + borde `--kt-border-strong` | `--kt-text` | Acciones de apoyo |
| Peligro | `--kt-danger` | `--kt-text-inverse` | Descartar, borrar |
| Fantasma | transparente | `--kt-text-secondary` | "Ver detalle", cerrar |

Radio `--kt-radius-sm` (5px en la versión nueva; el botón actual usa `--kt-radius`), peso 600, altura 32–44px. Hover: color `*-hover`. Activo: `transform: translateY(1px)`. Deshabilitado: `opacity: .5` y `cursor: not-allowed`, con el motivo en `title`.

### Selector segmentado (periodo, pestañas compactas)

```css
.seg { display: inline-flex; padding: 3px; gap: 2px; } /* + .glass-control */
.seg button { min-height: 28px; padding: 0 12px; border: 0; border-radius: 3px; background: none; color: var(--kt-text-secondary); font-size: 12.5px; }
.seg button:hover { color: var(--kt-text); }
.seg button[aria-pressed="true"] { background: var(--kt-surface); color: var(--kt-text); font-weight: 600; box-shadow: var(--kt-shadow-sm); }
```

### Indicador de estado con LED ("IA local activa")

```css
.chip { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 12px; font-size: 12px; color: var(--kt-text-secondary); } /* + .glass-control */
.led { width: 8px; height: 8px; border-radius: 50%; background: var(--kt-border-strong); }
.chip[data-on] { color: var(--kt-text); }
.chip[data-on] .led { background: var(--kt-savings); animation: led 2s ease-out infinite; }
@keyframes led { 0% { box-shadow: 0 0 0 0 var(--kt-savings-border); } 70% { box-shadow: 0 0 0 6px transparent; } }
```

### Campana con contador y menú

Botón cuadrado de 34px (`.glass-control`) con el icono; contador en píldora `--kt-savings` arriba a la derecha (`top:-6px; right:-6px`). El menú es un `.glass-pop` de 340px con título en etiqueta mono ("ESPERAN TU APROBACIÓN") y una fila por propuesta con la presencia del agente en estado `waiting`. Se cierra con clic fuera o Escape.

### Tarjeta de cifra (KPI)

```html
<div class="glass kpi">
  <span class="label">Ahorro anual detectado</span>
  <div class="figure">$19,689</div>
  <span class="sub">7 fugas · jun – nov 2026</span>
</div>
```
```css
.kpi { display: flex; flex-direction: column; gap: 6px; min-height: 118px; padding: 14px 16px; }
.label { font: 500 10.5px/1.4 var(--kt-font-mono); letter-spacing: .08em; text-transform: uppercase; color: var(--kt-text-muted); }
.figure { margin-top: auto; font: 500 26px/1.05 var(--kt-font-mono); letter-spacing: -.04em; }
.sub { font-size: 12px; color: var(--kt-text-secondary); }
/* Variante destacada: la cifra más importante va en oscuro */
.kpi.hero { color: var(--kt-on-dark); border-color: rgba(255,255,255,.18); background: linear-gradient(130deg, var(--kt-side-a), var(--kt-side-b) 70%, var(--kt-side-c)); }
.kpi.hero .label, .kpi.hero .sub { color: var(--kt-on-dark-2); }
.kpi.hero .figure { font-size: 34px; }
```

### Etiquetas de tipo (pills)

Mono 10.5px, borde de 1px en `currentColor`, radio 3px y un punto de 5px antes del texto. El color indica el tipo (`attention`, `danger`, `info`, `savings`) y el texto siempre lo dice.

```css
.pill { display: inline-flex; align-items: center; gap: 6px; font: 500 10.5px var(--kt-font-mono); letter-spacing: .03em; padding: 2px 7px; border-radius: 3px; border: 1px solid currentColor; white-space: nowrap; }
.pill::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
```

### Tablas

Encabezados en etiqueta mono (10px, mayúsculas, `--kt-text-muted`); filas de 40–44px con divisor `--kt-border`; números alineados a la derecha en mono; IDs en mono con color `--kt-savings`; fila con hover `--kt-savings-soft` y seleccionada con un tono más fuerte. Una fila que abre detalle es enfocable (`tabindex="0"`) y responde a Enter.

### Avisos

Bloque con radio 8px, borde y fondo suave del tono: éxito con `savings-soft`/`savings-border`, error con `danger-soft`/`danger-border`. Título en negritas con **qué pasó**, y debajo **a quién, cuándo** o **qué puedes hacer**. Siempre con un botón para cerrar o reintentar.

### Panel lateral de detalle

`.glass-pop` anclado a la derecha (14px de margen, ancho máximo 520px), sobre un velo `rgba(10,15,13,.3)` con `blur(3px)`. Cabecera con ID, título y etiqueta; cuerpo con scroll; pie fijo con la nota "Nada se envía hasta que presiones Enviar" y los botones Descartar / Enviar. Escape lo cierra.

---


## 9. Presencia del agente

Los mismos puntos del logo, animados según lo que hace el agente. Siempre va con texto (nombre del agente y una frase de estado) y con `role="status"`.

| Estado | Visual | Texto de ejemplo |
|---|---|---|
| `idle` | Puntos al 35 % | "En reposo · última vez hace 2 h" |
| `working` | Una ola sube por los puntos (cada uno se eleva 3px y se aclara, con 0.14s de retraso entre ellos) | "Buscando cargos recurrentes…" |
| `waiting` | El punto grande en `--kt-attention` parpadea lento; los demás tenues | "Espera tu aprobación (4)" |
| `done` | Todos sólidos | "Análisis completo" |
| `error` | Todos en `--kt-danger` | "Se detuvo: límite de gasto" |

```html
<span class="presence" data-state="working" role="status">
  <svg width="28" height="28" viewBox="0 0 48 48" aria-hidden="true">
    <circle class="dot"  style="animation-delay:0s"    cx="9"    cy="37"   r="2.8"/>
    <circle class="dot"  style="animation-delay:.14s"  cx="18"   cy="31"   r="3.8"/>
    <circle class="dot"  style="animation-delay:.28s"  cx="28.5" cy="23.5" r="5"/>
    <circle class="lead" style="animation-delay:.42s"  cx="40"   cy="13"   r="6.4"/>
  </svg>
  <span class="presence-text"><b>Auditor</b><small>Buscando cargos recurrentes…</small></span>
</span>
```
```css
.presence { display: inline-flex; align-items: center; gap: 10px; }
.presence svg { flex: none; overflow: visible; }
.presence .dot, .presence .lead { fill: var(--kt-savings); transform-box: fill-box; transform-origin: 50% 100%; }
.presence .lead { fill: var(--kt-text); }
.presence-text { display: flex; flex-direction: column; line-height: 1.35; }
.presence-text b { font-size: 13px; font-weight: 600; }
.presence-text small { font-size: 12px; color: var(--kt-text-secondary); }

[data-state="idle"] .dot, [data-state="idle"] .lead { opacity: .35; }
[data-state="working"] .dot, [data-state="working"] .lead { animation: rise 1.4s cubic-bezier(.4,0,.2,1) infinite; }
[data-state="waiting"] .dot { opacity: .35; }
[data-state="waiting"] .lead { fill: var(--kt-attention); animation: wait 1.8s ease-in-out infinite; }
[data-state="error"] .dot, [data-state="error"] .lead { fill: var(--kt-danger); }

@keyframes rise { 0%, 60%, 100% { transform: none; opacity: 1; } 25% { transform: translateY(-3px); opacity: .45; } }
@keyframes wait { 50% { opacity: .45; } }
```

Tamaños: 16–18px en línea (bitácoras, menús), 28–32px en tarjetas y encabezados, 56–64px en pantallas de carga. 
---

## 10. Estados de cada pantalla

Toda pantalla resuelve cinco estados:

| Estado | Qué mostrar |
|---|---|
| **Vacío** | Presencia `idle` grande, título que invita ("Empieza soltando tus estados de cuenta"), una línea de por qué, zona para soltar archivos con borde punteado `--kt-savings` y un botón primario "Probar con datos de ejemplo". Nota de privacidad con candado. |
| **Trabajando** | Presencia `working` de 56px, "[Agente] está trabajando", y la lista de pasos en vivo: hechos con ✓, el actual resaltado con presencia chica, los pendientes tenues. Debajo, esqueletos de tarjetas con pulso de opacidad. |
| **Con datos** | El contenido normal. |
| **Error** | Presencia `error`, título humano ("No se pudo enviar la baja a Sports World"), qué **no** pasó ("No se envió nada") y qué hacer. Botón primario "Reintentar" y uno secundario de salida. `role="alert"`. |
| **Éxito** | Aviso de éxito arriba del contenido: qué se hizo, a quién y a qué hora, más un folio si aplica. Botón para cerrar. |

Estados de componentes: **hover** (fondo `*-soft` o un paso más claro), **foco visible** (anillo de 2px `--kt-focus-ring` con 2px de separación; en la barra lateral `#D5DED9`), **deshabilitado** (opacidad .5 y motivo en `title`), **seleccionado** (`aria-current`, `aria-pressed` o `aria-selected` con estilo propio, nunca solo color).

---

## 11. Movimiento

- Entrada de bloques: `opacity 0 → 1` y `translateY(10px → 0)`, 0.5s `cubic-bezier(.16,1,.3,1)`, escalonado 0.05s.
- Barras de gráficas: crecen desde abajo (`scaleY 0 → 1`, 0.7s). Líneas: se dibujan con `stroke-dashoffset`.
- Botones: `translateY(-1px)` en hover y `scale(.97)` al presionar.
- Barra lateral: el ancho cambia en 0.25s.
- Todo se apaga con `prefers-reduced-motion: reduce`; el estado se sigue leyendo en el texto.
- Opcional: [vgpu](https://vgpu.sh) 0.6.0 (WebGPU) para efectos de fondo, como curvas de nivel muy tenues en la barra lateral o el logo con brillo. Siempre con una versión CSS de respaldo.

---

## 12. Accesibilidad y voz

- **Contraste AA** en ambos temas: texto normal 4.5:1, texto de 24px o más y bordes de controles 3:1. Sobre `--kt-savings` usa siempre `--kt-text-inverse`.
- Botones de solo icono con `aria-label`. La navegación lleva `<nav aria-label="Secciones">` y la sección activa `aria-current="page"`.
- El contador de la barra lleva `aria-label="4 por aprobar"`.
- La presencia del agente usa `role="status"`; los errores `role="alert"`.
- **Voz:** español de México, directo y sin tecnicismos. Botones con verbo y objeto: "Enviar baja", "Enviar reclamo", "Aprobar", "Reintentar". Los errores dicen qué pasó, qué no se hizo y qué puedes hacer. Montos como `$13,188` (MXN) en mono.

---


## 14. Lista de comprobación

- [ ] Tokens copiados y `data-theme` en `<html>`, con el modo noche probado.
- [ ] Fuentes servidas localmente, con sus licencias.
- [ ] Fondo en degradado con manchas; el vidrio se nota pero el texto se lee.
- [ ] Barra lateral: logo, colapsar arriba, secciones, contador, Modo noche; colapsa sola bajo 900px.
- [ ] Barra superior con controles de vidrio.
- [ ] Cifras en Geist Mono; etiquetas en mono mayúsculas.
- [ ] Presencia del agente en los lugares donde algo trabaja, siempre con texto.
- [ ] Cinco estados por pantalla.
- [ ] Foco visible, `aria-label` en iconos, `aria-current` en navegación.
- [ ] Contraste AA en claro y noche.
- [ ] Ninguna acción externa sin un segundo clic que muestre a quién va.

