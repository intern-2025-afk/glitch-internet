import type { EngineLifecycle } from './types';

export type GlitchEffectChannel = 'dom-jitter' | 'chromatic-shift' | 'canvas-tear' | 'webgl-warp';

export interface GlitchEffectRequest {
  channel: GlitchEffectChannel;
  /** Normalized intensity in [0, 1]. */
  intensity: number;
  durationMs: number;
  target?: HTMLElement | null;
}

export type LabEffectType =
  | 'rgb-separation'
  | 'chromatic-aberration'
  | 'horizontal-tear'
  | 'vertical-displacement'
  | 'pixelation'
  | 'digital-noise'
  | 'scanlines'
  | 'wave-distortion'
  | 'color-inversion'
  | 'contrast-corruption'
  | 'glitch-blocks'
  | 'pixel-sorting'
  | 'crt-curvature'
  | 'digital-rain'
  | 'text-corruption'
  | 'signal-interference';

export interface LabEffectLayer {
  id: string;
  type: LabEffectType;
  enabled: boolean;
  /** Normalized effect intensity in [0, 1]. */
  intensity: number;
}

export interface LabColorConfig {
  /** Accent hex color (used for digital rain, text corruption, and tint shifts). */
  accentHex: string;
  /** Hue/tint balance in [-1, 1]. */
  tintBias: number;
  /** Global saturation multiplier in [0, 2]. */
  saturation: number;
}

/** Contract for coordinating Canvas 2D, WebGL, and GSAP/CSS glitch passes. */
export interface GlitchEffectEngine extends EngineLifecycle {
  setReducedMotion(reduced: boolean): void;
  setBaseline(intensity: number): void;
  trigger(request: GlitchEffectRequest): void;
  attachCanvas(canvas: HTMLCanvasElement): void;
  detachCanvas(): void;
  /** Optional Lab pipeline hooks implemented by GlitchLabEngine. */
  setLayers?(layers: readonly LabEffectLayer[]): void;
  setColorConfig?(config: LabColorConfig): void;
}
