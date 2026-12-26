import type { LabColorConfig, LabEffectLayer } from '../engines/GlitchEffectEngine.ts';
import { LAB_EFFECT_CATALOG, type LabPreset } from './types.ts';

export const DEFAULT_COLOR_CONFIG: LabColorConfig = {
  accentHex: '#47e68b',
  tintBias: 0,
  saturation: 1,
};

export const LAB_PRESETS: readonly LabPreset[] = [
  {
    id: 'dead-signal',
    name: 'DEAD SIGNAL',
    description: 'Lost carrier snow, rolling sync hum, and heavy scanlines.',
    color: { accentHex: '#8c948e', tintBias: -0.15, saturation: 0.35 },
    layers: [
      { type: 'signal-interference', enabled: true, intensity: 0.72 },
      { type: 'digital-noise', enabled: true, intensity: 0.68 },
      { type: 'scanlines', enabled: true, intensity: 0.75 },
      { type: 'crt-curvature', enabled: true, intensity: 0.48 },
    ],
  },
  {
    id: 'broken-memory',
    name: 'BROKEN MEMORY',
    description: 'Macro-block corruption, pixel sorting, and vertical slip.',
    color: { accentHex: '#47e68b', tintBias: 0.1, saturation: 1.1 },
    layers: [
      { type: 'glitch-blocks', enabled: true, intensity: 0.7 },
      { type: 'pixel-sorting', enabled: true, intensity: 0.65 },
      { type: 'vertical-displacement', enabled: true, intensity: 0.5 },
      { type: 'text-corruption', enabled: true, intensity: 0.45 },
    ],
  },
  {
    id: 'vhs-decay',
    name: 'VHS DECAY',
    description: 'Tracking tear, sinusoidal tape wobble, and phosphor scanlines.',
    color: { accentHex: '#d99b38', tintBias: 0.18, saturation: 0.85 },
    layers: [
      { type: 'wave-distortion', enabled: true, intensity: 0.42 },
      { type: 'horizontal-tear', enabled: true, intensity: 0.62 },
      { type: 'rgb-separation', enabled: true, intensity: 0.48 },
      { type: 'scanlines', enabled: true, intensity: 0.64 },
      { type: 'crt-curvature', enabled: true, intensity: 0.55 },
    ],
  },
  {
    id: 'corrupted-file',
    name: 'CORRUPTED FILE',
    description: 'Quantized mosaic, hard contrast crush, and telemetry bleed.',
    color: { accentHex: '#d94a56', tintBias: 0.25, saturation: 1.25 },
    layers: [
      { type: 'pixelation', enabled: true, intensity: 0.45 },
      { type: 'contrast-corruption', enabled: true, intensity: 0.74 },
      { type: 'text-corruption', enabled: true, intensity: 0.65 },
      { type: 'glitch-blocks', enabled: true, intensity: 0.5 },
    ],
  },
  {
    id: 'digital-nightmare',
    name: 'DIGITAL NIGHTMARE',
    description: 'Inverted spectral fringes, heavy aberration, and glyph rain.',
    color: { accentHex: '#d94a56', tintBias: 0.4, saturation: 1.45 },
    layers: [
      { type: 'color-inversion', enabled: true, intensity: 0.85 },
      { type: 'chromatic-aberration', enabled: true, intensity: 0.82 },
      { type: 'pixel-sorting', enabled: true, intensity: 0.7 },
      { type: 'digital-rain', enabled: true, intensity: 0.6 },
    ],
  },
  {
    id: 'null-space',
    name: 'NULL SPACE',
    description: 'Subdued monochrome void with subtle phosphor rain and edge lens.',
    color: { accentHex: '#47e68b', tintBias: -0.25, saturation: 0.45 },
    layers: [
      { type: 'digital-rain', enabled: true, intensity: 0.55 },
      { type: 'chromatic-aberration', enabled: true, intensity: 0.35 },
      { type: 'crt-curvature', enabled: true, intensity: 0.6 },
    ],
  },
  {
    id: 'ghost-transmission',
    name: 'GHOST TRANSMISSION',
    description: 'Port 00 echo wave, RGB channel ghosting, and cipher overlays.',
    color: { accentHex: '#47e68b', tintBias: 0.08, saturation: 0.9 },
    layers: [
      { type: 'rgb-separation', enabled: true, intensity: 0.6 },
      { type: 'wave-distortion', enabled: true, intensity: 0.36 },
      { type: 'signal-interference', enabled: true, intensity: 0.52 },
      { type: 'text-corruption', enabled: true, intensity: 0.55 },
    ],
  },
  {
    id: 'system-collapse',
    name: 'SYSTEM COLLAPSE',
    description: 'All channels stressed simultaneously: tear, sort, blocks, and inversion.',
    color: { accentHex: '#d94a56', tintBias: 0.35, saturation: 1.6 },
    layers: [
      { type: 'horizontal-tear', enabled: true, intensity: 0.8 },
      { type: 'vertical-displacement', enabled: true, intensity: 0.68 },
      { type: 'glitch-blocks', enabled: true, intensity: 0.82 },
      { type: 'rgb-separation', enabled: true, intensity: 0.76 },
      { type: 'pixel-sorting', enabled: true, intensity: 0.75 },
      { type: 'contrast-corruption', enabled: true, intensity: 0.7 },
    ],
  },
];

let layerSeq = 1;
export function createLayer(
  type: LabEffectLayer['type'],
  intensity?: number,
  enabled = true,
): LabEffectLayer {
  const meta = LAB_EFFECT_CATALOG.find((e) => e.type === type);
  return {
    id: `layer-${Date.now()}-${layerSeq++}`,
    type,
    enabled,
    intensity: intensity ?? meta?.defaultIntensity ?? 0.5,
  };
}

export function createDefaultLayers(): LabEffectLayer[] {
  return [
    createLayer('rgb-separation', 0.35, true),
    createLayer('scanlines', 0.42, true),
    createLayer('chromatic-aberration', 0.3, false),
  ];
}

export function applyPresetById(presetId: string): {
  preset: LabPreset;
  layers: LabEffectLayer[];
  color: LabColorConfig;
} | null {
  const preset = LAB_PRESETS.find((p) => p.id === presetId);
  if (!preset) return null;
  return {
    preset,
    layers: preset.layers.map((l) => createLayer(l.type, l.intensity, l.enabled)),
    color: { ...preset.color },
  };
}

const ACCENTS = ['#47e68b', '#d94a56', '#d99b38', '#59d8e6'] as const;

export function randomizeLabState(): {
  layers: LabEffectLayer[];
  color: LabColorConfig;
} {
  const pool = [...LAB_EFFECT_CATALOG];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  const count = 3 + Math.floor(Math.random() * 4);
  const layers = pool
    .slice(0, count)
    .map((meta) => createLayer(meta.type, Number((0.25 + Math.random() * 0.65).toFixed(2)), true));

  const color: LabColorConfig = {
    accentHex: ACCENTS[Math.floor(Math.random() * ACCENTS.length)] ?? '#47e68b',
    tintBias: Number(((Math.random() - 0.5) * 0.6).toFixed(2)),
    saturation: Number((0.6 + Math.random() * 0.9).toFixed(2)),
  };

  return { layers, color };
}
