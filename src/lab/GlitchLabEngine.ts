import type {
  GlitchEffectEngine,
  GlitchEffectRequest,
  LabColorConfig,
  LabEffectLayer,
  LabEffectType,
} from '@/engines/GlitchEffectEngine';
import type { BrushEngine } from './BrushEngine';
import { createEffectPipeline, type EffectPipeline } from './EffectPipeline';
import { createLayer, DEFAULT_COLOR_CONFIG } from './PresetManager';

export interface GlitchLabEngine extends GlitchEffectEngine {
  readonly pipeline: EffectPipeline;
  setLayers(layers: readonly LabEffectLayer[]): void;
  setColorConfig(config: LabColorConfig): void;
  getLayers(): readonly LabEffectLayer[];
  getColorConfig(): LabColorConfig;
  addLayer(type: LabEffectType): LabEffectLayer;
  removeLayer(layerId: string): void;
  toggleLayer(layerId: string): void;
  setLayerIntensity(layerId: string, intensity: number): void;
  resetLayer(layerId: string): void;
  moveLayer(layerId: string, direction: -1 | 1): void;
  renderFrame(sourceCanvas: HTMLCanvasElement, brush: BrushEngine, timeSec: number): void;
}

export function createGlitchLabEngine(
  initialLayers: LabEffectLayer[] = [],
  initialColor: LabColorConfig = { ...DEFAULT_COLOR_CONFIG },
): GlitchLabEngine {
  const pipeline = createEffectPipeline(768, 480);
  let layers: LabEffectLayer[] = initialLayers.map((l) => ({ ...l }));
  let colorConfig: LabColorConfig = { ...initialColor };
  let reducedMotion = false;
  let baseline = 0;
  let burstBoost = 0;
  let burstUntil = 0;

  return {
    id: 'glitch-effect-engine',
    pipeline,

    init() {
      // Initialized synchronously; canvas attaches via attachCanvas.
    },

    dispose() {
      pipeline.dispose();
    },

    setReducedMotion(reduced) {
      reducedMotion = reduced;
    },

    setBaseline(intensity) {
      baseline = Math.max(0, Math.min(1, intensity));
    },

    trigger(request: GlitchEffectRequest) {
      if (reducedMotion) return;
      burstBoost = Math.max(0, Math.min(1, request.intensity));
      burstUntil = performance.now() + request.durationMs;
    },

    attachCanvas(canvas) {
      pipeline.attachOutputCanvas(canvas);
    },

    detachCanvas() {
      pipeline.detachOutputCanvas();
    },

    setLayers(nextLayers) {
      layers = nextLayers.map((l) => ({ ...l }));
    },

    setColorConfig(nextConfig) {
      colorConfig = { ...nextConfig };
    },

    getLayers() {
      return layers;
    },

    getColorConfig() {
      return colorConfig;
    },

    addLayer(type) {
      const layer = createLayer(type);
      layers = [...layers, layer];
      return layer;
    },

    removeLayer(layerId) {
      layers = layers.filter((l) => l.id !== layerId);
    },

    toggleLayer(layerId) {
      layers = layers.map((l) => (l.id === layerId ? { ...l, enabled: !l.enabled } : l));
    },

    setLayerIntensity(layerId, intensity) {
      const clamped = Math.max(0, Math.min(1, intensity));
      layers = layers.map((l) => (l.id === layerId ? { ...l, intensity: clamped } : l));
    },

    resetLayer(layerId) {
      layers = layers.map((l) => {
        if (l.id !== layerId) return l;
        const fresh = createLayer(l.type);
        return { ...l, enabled: true, intensity: fresh.intensity };
      });
    },

    moveLayer(layerId, direction) {
      const idx = layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= layers.length) return;
      const next = [...layers];
      const item = next[idx]!;
      next[idx] = next[targetIdx]!;
      next[targetIdx] = item;
      layers = next;
    },

    renderFrame(sourceCanvas, brush, timeSec) {
      const now = typeof performance !== 'undefined' ? performance.now() : 0;
      const activeBurst = now < burstUntil ? burstBoost : 0;
      const effectiveTime = reducedMotion ? 0 : timeSec;
      pipeline.render({
        sourceCanvas,
        brush,
        layers,
        color: colorConfig,
        timeSec: effectiveTime,
        baselineBoost: Math.max(baseline, activeBurst),
      });
    },
  };
}
