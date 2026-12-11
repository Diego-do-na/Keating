import { prepareShader } from "@vgpu/wgsl/prepare";
import type { ShaderSource } from "vgpu";

const WGSL_FONDO = /* wgsl */ `
struct Params {
  meta: vec4f,       // x: time, y: opacity, z: width, w: height
  primary: vec4f,    // rgb: --kt-savings, a: isLight (0 | 1)
  secondary: vec4f,  // rgb: --kt-blob-1, a: unused
  grid: vec4f,       // rgb: --kt-border-strong, a: unused
};

@group(0) @binding(0) var<uniform> params: Params;

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = params.meta.x;
  let opacity = params.meta.y;
  let w = max(params.meta.z, 1.0);
  let h = max(params.meta.w, 1.0);
  let aspect = w / h;
  let isLight = params.primary.a;

  // Coordenadas centradas corrigiendo aspecto
  let p = (uv - vec2f(0.5, 0.5)) * vec2f(aspect, 1.0);

  // Campo suave de ondas topográficas (curvas de nivel sutiles)
  let waveA = sin(p.x * 4.2 + p.y * 2.6 + t * 0.34);
  let waveB = cos(p.x * 2.1 - p.y * 4.6 - t * 0.27);
  let waveC = sin(length(p - vec2f(-0.25, -0.15)) * 6.5 - t * 0.42);
  let field = (waveA * 0.45 + waveB * 0.35 + waveC * 0.20);

  // Curvas de nivel tenues
  let contourVal = abs(fract(field * 2.6 + 0.5) - 0.5);
  let contour = 1.0 - smoothstep(0.0, 0.045, contourVal);

  // Retícula arquitectónica en espacio de pantalla (~48px)
  let px = uv * vec2f(w, h);
  let cell = 48.0;
  let drift = vec2f(sin(t * 0.16) * 4.0, cos(t * 0.13) * 4.0);
  let g = fract((px + drift) / cell);
  let distEdge = min(min(g.x, 1.0 - g.x), min(g.y, 1.0 - g.y));
  let gridLine = 1.0 - smoothstep(0.0, 1.15 / cell, distEdge);

  // Nodos luminosos discretos en intersecciones modulados por la onda
  let nodeDist = length((g - round(g)) * cell);
  let nodePulse = 0.45 + 0.55 * sin(t * 0.75 + p.x * 3.5 + p.y * 2.5);
  let node = (1.0 - smoothstep(0.8, 2.6, nodeDist)) * nodePulse;

  // Viñeta suave para no recargar el centro de lectura ni los bordes extremos
  let r = length(p * vec2f(0.72, 0.95));
  let vignette = 1.0 - smoothstep(0.18, 1.25, r);

  // Composición sobria de verdes bosque y grises técnicos
  let waveMask = smoothstep(-0.25, 0.75, field);
  let baseCol = mix(params.secondary.rgb, params.primary.rgb, waveMask * 0.65);
  let gridCol = mix(params.grid.rgb, params.primary.rgb, 0.35);

  let gridStrength = mix(0.28, 0.36, isLight);
  let contourStrength = mix(0.26, 0.22, isLight);
  let nodeStrength = mix(0.42, 0.32, isLight);

  let aGrid = gridLine * gridStrength;
  let aContour = contour * contourStrength * (0.55 + 0.45 * waveMask);
  let aNode = node * nodeStrength;
  let aWash = max(0.0, field) * 0.12;

  let alpha = clamp((aGrid + aContour + aNode + aWash) * vignette * opacity, 0.0, 0.85);
  let col = normalize_mix(baseCol, gridCol, params.primary.rgb, aWash + aContour, aGrid, aNode);

  // Salida con alfa premultiplicado (alphaMode: "premultiplied")
  return vec4f(col * alpha, alpha);
}

fn normalize_mix(c1: vec3f, c2: vec3f, c3: vec3f, w1: f32, w2: f32, w3: f32) -> vec3f {
  let total = max(w1 + w2 + w3, 0.0001);
  return (c1 * w1 + c2 * w2 + c3 * w3) / total;
}
`;

const WGSL_ESCANEO = /* wgsl */ `
struct Params {
  meta: vec4f,    // x: time, y: opacity, z: width, w: height
  color: vec4f,   // rgb: --kt-{tono}, a: speed
  accent: vec4f,  // rgb: --kt-{tono}-border, a: isLight
};

@group(0) @binding(0) var<uniform> params: Params;

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = params.meta.x;
  let opacity = params.meta.y;
  let w = max(params.meta.z, 1.0);
  let h = max(params.meta.w, 1.0);
  let speed = max(params.color.a, 0.1);
  let isLight = params.accent.a;

  // Ciclo continuo con entrada/salida suaves en los bordes
  let cycle = fract(t * 0.36 * speed);
  let headY = mix(-0.14, 1.14, cycle);
  let edgeFade = smoothstep(0.0, 0.12, cycle) * (1.0 - smoothstep(0.88, 1.0, cycle));

  // Distancia desde el haz principal (estela hacia arriba)
  let dy = headY - uv.y;
  let pxY = abs(dy) * h;

  // Línea fina luminosa en el frente del barrido
  let beamCore = exp(-pxY * 0.42);
  // Estela suave detrás del haz
  let trail = select(0.0, exp(-dy * 8.5), dy >= 0.0) * (1.0 - smoothstep(0.0, 0.32, dy));

  // Micro-trama horizontal visible solo dentro de la estela
  let microLine = 0.5 + 0.5 * sin(uv.y * h * 0.45);
  let microGrid = (0.75 + 0.25 * microLine) * trail;

  // Atenuación horizontal ligera hacia los extremos para suavizar esquinas
  let xFade = smoothstep(0.0, 0.06, uv.x) * (1.0 - smoothstep(0.94, 1.0, uv.x));
  let shimmer = 0.86 + 0.14 * sin(uv.x * 14.0 - t * 2.8);

  let coreWeight = beamCore * shimmer * mix(0.85, 0.72, isLight);
  let trailWeight = microGrid * mix(0.28, 0.22, isLight);

  let alpha = clamp((coreWeight + trailWeight) * edgeFade * xFade * opacity, 0.0, 0.92);
  let col = mix(params.accent.rgb, params.color.rgb, clamp(beamCore * 1.15, 0.0, 1.0));

  return vec4f(col * alpha, alpha);
}
`;

const WGSL_PULSO = /* wgsl */ `
struct Params {
  meta: vec4f,    // x: time, y: opacity, z: width, w: height
  color: vec4f,   // rgb: --kt-{tono}, a: intensity
  accent: vec4f,  // rgb: --kt-{tono}-border, a: isLight
};

@group(0) @binding(0) var<uniform> params: Params;

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = params.meta.x;
  let opacity = params.meta.y;
  let w = max(params.meta.z, 1.0);
  let h = max(params.meta.w, 1.0);
  let intensity = params.color.a;
  let isLight = params.accent.a;

  // Respiración orgánica de voz (dos armónicos suaves)
  let breath = 0.55 + 0.30 * sin(t * 2.4) + 0.15 * sin(t * 4.3 + 0.9);

  // Proximidad al perímetro del contenedor (marco luminoso que no tapa el texto)
  let edgeDistPx = min(
    min(uv.x * w, (1.0 - uv.x) * w),
    min(uv.y * h, (1.0 - uv.y) * h)
  );
  let rimLine = exp(-edgeDistPx * 0.55);
  let rimGlow = exp(-edgeDistPx * 0.055) * (0.55 + 0.45 * breath);

  // Ondas concéntricas muy tenues desde el centro
  let aspect = w / h;
  let p = (uv - vec2f(0.5, 0.5)) * vec2f(aspect, 1.0);
  let r = length(p);
  let wavePhase = fract(r * 1.65 - t * 0.42);
  let ring = smoothstep(0.0, 0.18, wavePhase) * (1.0 - smoothstep(0.18, 0.45, wavePhase));
  let ringFade = (1.0 - smoothstep(0.12, 0.95, r)) * 0.22 * breath;

  let rimWeight = rimLine * mix(0.68, 0.56, isLight) * (0.65 + 0.35 * breath);
  let glowWeight = rimGlow * mix(0.28, 0.20, isLight);
  let rippleWeight = ring * ringFade;

  let alpha = clamp((rimWeight + glowWeight + rippleWeight) * opacity * intensity, 0.0, 0.88);
  let col = mix(params.accent.rgb, params.color.rgb, clamp(rimLine + 0.35, 0.0, 1.0));

  return vec4f(col * alpha, alpha);
}
`;

let cacheFondo: ShaderSource | null = null;
let cacheEscaneo: ShaderSource | null = null;
let cachePulso: ShaderSource | null = null;

export function obtenerShaderFondo(): ShaderSource {
  if (!cacheFondo) {
    cacheFondo = prepareShader(WGSL_FONDO, "keating/fx-fondo.wgsl");
  }
  return cacheFondo;
}

export function obtenerShaderEscaneo(): ShaderSource {
  if (!cacheEscaneo) {
    cacheEscaneo = prepareShader(WGSL_ESCANEO, "keating/fx-escaneo.wgsl");
  }
  return cacheEscaneo;
}

export function obtenerShaderPulso(): ShaderSource {
  if (!cachePulso) {
    cachePulso = prepareShader(WGSL_PULSO, "keating/fx-pulso.wgsl");
  }
  return cachePulso;
}
