import type { LabColorConfig, LabEffectLayer, LabEffectType } from '../engines/GlitchEffectEngine.ts';

export interface EffectMetadata {
  type: LabEffectType;
  label: string;
  category: 'GPU_SHADER' | 'PIXEL_2D' | 'GENERATIVE_2D';
  defaultIntensity: number;
  description: string;
}

export const LAB_EFFECT_CATALOG: readonly EffectMetadata[] = [
  {
    type: 'rgb-separation',
    label: 'RGB SEPARATION',
    category: 'GPU_SHADER',
    defaultIntensity: 0.45,
    description: 'Lateral red/green/blue channel offset across the scan plane.',
  },
  {
    type: 'chromatic-aberration',
    label: 'CHROMATIC ABERRATION',
    category: 'GPU_SHADER',
    defaultIntensity: 0.5,
    description: 'Radial lens edge dispersion splitting spectral fringes.',
  },
  {
    type: 'horizontal-tear',
    label: 'HORIZONTAL TEAR',
    category: 'GPU_SHADER',
    defaultIntensity: 0.4,
    description: 'Sliced scanline rows shearing along horizontal bands.',
  },
  {
    type: 'vertical-displacement',
    label: 'VERTICAL DISPLACEMENT',
    category: 'GPU_SHADER',
    defaultIntensity: 0.35,
    description: 'Columnar vertical sync slip and frame jitter.',
  },
  {
    type: 'pixelation',
    label: 'PIXELATION',
    category: 'GPU_SHADER',
    defaultIntensity: 0.38,
    description: 'Quantized grid downsampling into coarse blocks.',
  },
  {
    type: 'digital-noise',
    label: 'DIGITAL NOISE',
    category: 'GPU_SHADER',
    defaultIntensity: 0.3,
    description: 'High-frequency monochrome & phosphor static grain.',
  },
  {
    type: 'scanlines',
    label: 'SCANLINES',
    category: 'GPU_SHADER',
    defaultIntensity: 0.5,
    description: 'Phosphor beam attenuation lines across raster rows.',
  },
  {
    type: 'wave-distortion',
    label: 'WAVE DISTORTION',
    category: 'GPU_SHADER',
    defaultIntensity: 0.4,
    description: 'Sinusoidal analog carrier modulation warping UVs.',
  },
  {
    type: 'color-inversion',
    label: 'COLOR INVERSION',
    category: 'GPU_SHADER',
    defaultIntensity: 0.65,
    description: 'Threshold-blended negative phase inversion.',
  },
  {
    type: 'contrast-corruption',
    label: 'CONTRAST CORRUPTION',
    category: 'GPU_SHADER',
    defaultIntensity: 0.55,
    description: 'Overdriven gamma crush with accent color bias.',
  },
  {
    type: 'glitch-blocks',
    label: 'GLITCH BLOCKS',
    category: 'GPU_SHADER',
    defaultIntensity: 0.45,
    description: 'Macro-block compression artifacts and UV jumps.',
  },
  {
    type: 'pixel-sorting',
    label: 'PIXEL SORTING',
    category: 'PIXEL_2D',
    defaultIntensity: 0.55,
    description: 'Luminance-threshold row pixel sorting pass.',
  },
  {
    type: 'crt-curvature',
    label: 'CRT CURVATURE',
    category: 'GPU_SHADER',
    defaultIntensity: 0.48,
    description: 'Barrel tube warp with corner falloff vignette.',
  },
  {
    type: 'digital-rain',
    label: 'DIGITAL RAIN',
    category: 'GENERATIVE_2D',
    defaultIntensity: 0.45,
    description: 'Falling phosphor hex glyphs composited into the frame.',
  },
  {
    type: 'text-corruption',
    label: 'TEXT CORRUPTION',
    category: 'GENERATIVE_2D',
    defaultIntensity: 0.5,
    description: 'Injected corrupted telemetry overlays and memory addresses.',
  },
  {
    type: 'signal-interference',
    label: 'SIGNAL INTERFERENCE',
    category: 'GPU_SHADER',
    defaultIntensity: 0.42,
    description: 'Rolling hum bar and carrier phase noise bands.',
  },
];

export type BrushMode = 'smear' | 'chromatic' | 'corrupt' | 'eraser';

export interface BrushConfig {
  mode: BrushMode;
  /** Diameter in source canvas pixels (12 - 140). */
  size: number;
  /** Normalized strength in [0, 1]. */
  intensity: number;
  /** Edge softness in [0, 1] (0 = hard, 1 = soft radial falloff). */
  falloff: number;
}

export type LabInputSourceKind = 'test-pattern' | 'abstract' | 'upload';

export interface LabPreset {
  id: string;
  name: string;
  description: string;
  color: LabColorConfig;
  layers: readonly Omit<LabEffectLayer, 'id'>[];
}
