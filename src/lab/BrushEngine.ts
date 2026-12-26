import type { BrushConfig } from './types.ts';

/**
 * Pixel-buffer brush distortion map.
 * Channels per pixel (RGBA):
 * - R: horizontal displacement delta encoded around 128 (0..255)
 * - G: vertical displacement delta encoded around 128 (0..255)
 * - B: chromatic / block corruption intensity (0..255)
 * - A: overall brush mask opacity (0..255)
 */
export interface BrushEngine {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
  getCanvas(): HTMLCanvasElement | null;
  hasStrokes(): boolean;
  stamp(x: number, y: number, dx: number, dy: number, config: BrushConfig): void;
  clear(): void;
}

export function createBrushEngine(width = 768, height = 480): BrushEngine {
  const data = new Uint8ClampedArray(width * height * 4);
  let dirtyStrokes = false;

  const canvas: HTMLCanvasElement | null =
    typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const ctx = canvas ? canvas.getContext('2d') : null;

  const resetBuffer = () => {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 128;
      data[i + 1] = 128;
      data[i + 2] = 0;
      data[i + 3] = 255;
    }
    dirtyStrokes = false;
  };

  resetBuffer();

  const syncToCanvas = () => {
    if (!canvas || !ctx) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const imgData = new ImageData(new Uint8ClampedArray(data), width, height);
    ctx.putImageData(imgData, 0, 0);
  };

  syncToCanvas();

  return {
    width,
    height,
    data,

    getCanvas() {
      return canvas;
    },

    hasStrokes() {
      return dirtyStrokes;
    },

    stamp(cx, cy, dx, dy, config) {
      const radius = Math.max(4, config.size * 0.5);
      const minX = Math.max(0, Math.floor(cx - radius));
      const maxX = Math.min(width - 1, Math.ceil(cx + radius));
      const minY = Math.max(0, Math.floor(cy - radius));
      const maxY = Math.min(height - 1, Math.ceil(cy + radius));

      const dirX = Math.max(-1, Math.min(1, dx / 18));
      const dirY = Math.max(-1, Math.min(1, dy / 18));

      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const dist = Math.hypot(px - cx, py - cy);
          if (dist > radius) continue;

          const norm = dist / radius;
          const hardness = 1 - config.falloff * 0.85;
          const falloffFactor =
            norm <= hardness ? 1 : Math.max(0, 1 - (norm - hardness) / Math.max(1 - hardness, 0.01));
          const weight = falloffFactor * config.intensity;
          if (weight <= 0.005) continue;

          const idx = (py * width + px) * 4;

          if (config.mode === 'eraser') {
            data[idx] = Math.round(data[idx]! + (128 - data[idx]!) * weight);
            data[idx + 1] = Math.round(data[idx + 1]! + (128 - data[idx + 1]!) * weight);
            data[idx + 2] = Math.round(data[idx + 2]! * (1 - weight));
            continue;
          }

          dirtyStrokes = true;

          if (config.mode === 'smear') {
            const targetR = 128 + dirX * 115 * weight;
            const targetG = 128 + dirY * 115 * weight;
            data[idx] = Math.max(0, Math.min(255, Math.round(data[idx]! * (1 - weight * 0.5) + targetR * (weight * 0.5))));
            data[idx + 1] = Math.max(
              0,
              Math.min(255, Math.round(data[idx + 1]! * (1 - weight * 0.5) + targetG * (weight * 0.5))),
            );
            data[idx + 2] = Math.min(255, Math.max(data[idx + 2]!, Math.round(weight * 120)));
          } else if (config.mode === 'chromatic') {
            data[idx] = Math.max(0, Math.min(255, Math.round(128 + Math.sin(px * 0.15) * 80 * weight)));
            data[idx + 2] = Math.min(255, Math.round(data[idx + 2]! + weight * 180));
          } else if (config.mode === 'corrupt') {
            const jitterX = (Math.random() - 0.5) * 180 * weight;
            const jitterY = (Math.random() - 0.5) * 90 * weight;
            data[idx] = Math.max(0, Math.min(255, Math.round(128 + jitterX)));
            data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + jitterY)));
            data[idx + 2] = Math.min(255, Math.round(180 * weight + 60));
          }
        }
      }

      syncToCanvas();
    },

    clear() {
      resetBuffer();
      syncToCanvas();
    },
  };
}

