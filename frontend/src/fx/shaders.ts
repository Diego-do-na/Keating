import type { ShaderSource } from "vgpu";

const WGSL_FONDO = `
struct Params {
  meta: vec4f,
  primary: vec4f,
  secondary: vec4f,
  grid: vec4f,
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

  let p = (uv - vec2f(0.5, 0.5)) * vec2f(aspect, 1.0);

  let waveA = sin(p.x * 3.4 + p.y * 2.1 + t * 0.22);
  let waveB = cos(p.x * 1.8 - p.y * 3.6 - t * 0.18);
  let field = waveA * 0.55 + waveB * 0.45;

  let contourVal = abs(fract(field * 2.2 + 0.5) - 0.5);
  let contour = 1.0 - smoothstep(0.0, 0.036, contourVal);

  let px = uv * vec2f(w, h);
  let cell = 64.0;
  let g = fract(px / cell);
  let distEdge = min(min(g.x, 1.0 - g.x), min(g.y, 1.0 - g.y));
  let gridLine = 1.0 - smoothstep(0.0, 1.0 / cell, distEdge);

  let r = length(p * vec2f(0.75, 0.95));
  let vignette = 1.0 - smoothstep(0.22, 1.2, r);

  let aGrid = gridLine * mix(0.24, 0.30, isLight);
  let aContour = contour * mix(0.20, 0.18, isLight);

  let alpha = clamp((aGrid + aContour) * vignette * opacity, 0.0, 0.55);
  let total = max(aGrid + aContour, 0.0001);
  let col = (params.grid.rgb * aGrid + params.primary.rgb * aContour) / total;

  return vec4f(col * alpha, alpha);
}
`;

const VEC4F_TYPE = {
  kind: "vector",
  width: 4,
  element: { kind: "scalar", name: "f32" },
} as const;

function miembroVec4(name: string, offset: number) {
  return {
    name,
    offset,
    align: 16,
    size: 16,
    type: VEC4F_TYPE,
    layout: {
      name,
      mangledName: name,
      layoutMode: "wgsl-host-shareable-v1",
      type: VEC4F_TYPE,
      align: 16,
      size: 16,
    },
  } as const;
}

const PARAMS_LAYOUT = {
  name: "params",
  mangledName: "params",
  layoutMode: "wgsl-host-shareable-v1",
  type: {
    kind: "identifier",
    name: "Params",
    mangledName: "_vgsl_9f615ac5__Params",
  },
  align: 16,
  size: 64,
  members: [
    miembroVec4("meta", 0),
    miembroVec4("primary", 16),
    miembroVec4("secondary", 32),
    miembroVec4("grid", 48),
  ],
} as const;

const PARAMS_STRUCT = {
  name: "Params",
  mangledName: "_vgsl_9f615ac5__Params",
  members: [
    { name: "meta", type: VEC4F_TYPE },
    { name: "primary", type: VEC4F_TYPE },
    { name: "secondary", type: VEC4F_TYPE },
    { name: "grid", type: VEC4F_TYPE },
  ],
} as const;

const SHADER_FONDO_PREPARADO = Object.freeze({
  version: 2,
  wgsl: WGSL_FONDO,
  reflection: {
    bindings: [
      {
        group: 0,
        binding: 0,
        name: "params",
        mangledName: "params",
        type: PARAMS_LAYOUT.type,
        kind: "buffer",
        addressSpace: "uniform",
        struct: PARAMS_STRUCT,
        layout: PARAMS_LAYOUT,
        bindingLayout: {
          kind: "buffer",
          buffer: {
            type: "uniform",
            hasDynamicOffset: false,
            minBindingSize: 64,
          },
        },
      },
    ],
    entryPoints: [
      {
        name: "fs_main",
        mangledName: "fs_main",
        stage: "fragment",
        bindings: [{ group: 0, binding: 0 }],
        samplingPairs: [],
      },
    ],
    overrides: [],
    featuresRequired: [],
    aliases: [],
    structs: [PARAMS_STRUCT],
    hostShareableLayouts: [PARAMS_LAYOUT],
  },
  sourceChecksum: "fnv1a64-utf16le-v1:f15183c235b5da96",
  producer: "@vgpu/wgsl/prepare-v2",
}) as unknown as ShaderSource;

/**
 * Devuelve el shader precompilado de filigrana para `FxFondo` (corre en reposo).
 * Evita empaquetar el parser runtime de `@vgpu/wgsl/prepare` en el bundle del navegador.
 */
export function obtenerShaderFondo(): ShaderSource {
  return SHADER_FONDO_PREPARADO;
}
