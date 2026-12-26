import type { LabColorConfig, LabEffectType } from '../engines/GlitchEffectEngine.ts';

/**
 * Applies pixel-sorting on an RGBA buffer (used by both hybrid WebGL+2D pipeline and 2D fallback).
 * Sorts horizontal pixel runs where luminance exceeds a threshold driven by intensity.
 */
export function applyPixelSortingBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  intensity: number,
): void {
  const threshold = Math.round((1 - intensity * 0.78) * 210);
  const rowStep = intensity > 0.7 ? 1 : 2;

  for (let y = 0; y < height; y += rowStep) {
    let runStart = -1;
    for (let x = 0; x <= width; x++) {
      let bright = false;
      if (x < width) {
        const idx = (y * width + x) * 4;
        const lum = data[idx]! * 0.299 + data[idx + 1]! * 0.587 + data[idx + 2]! * 0.114;
        bright = lum >= threshold;
      }

      if (bright && runStart === -1) {
        runStart = x;
      } else if (!bright && runStart !== -1) {
        const runLen = x - runStart;
        if (runLen > 3) {
          const pixels: Array<{ r: number; g: number; b: number; lum: number }> = [];
          for (let rx = runStart; rx < x; rx++) {
            const i = (y * width + rx) * 4;
            const r = data[i]!;
            const g = data[i + 1]!;
            const b = data[i + 2]!;
            pixels.push({ r, g, b, lum: r * 0.299 + g * 0.587 + b * 0.114 });
          }
          pixels.sort((a, b) => a.lum - b.lum);
          for (let k = 0; k < pixels.length; k++) {
            const i = (y * width + runStart + k) * 4;
            data[i] = pixels[k]!.r;
            data[i + 1] = pixels[k]!.g;
            data[i + 2] = pixels[k]!.b;
          }
        }
        runStart = -1;
      }
    }
  }
}

/**
 * Pure pixel-buffer transforms usable in Node tests and Canvas 2D fallback mode.
 */
export function applyBufferEffect(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  type: LabEffectType,
  intensity: number,
  timeSec: number,
): void {
  if (intensity <= 0.005) return;

  if (type === 'pixel-sorting') {
    applyPixelSortingBuffer(data, width, height, intensity);
    return;
  }

  const copy = new Uint8ClampedArray(data);
  const shiftMax = Math.max(1, Math.round(intensity * 18));

  switch (type) {
    case 'rgb-separation':
    case 'chromatic-aberration': {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const dst = (y * width + x) * 4;
          const rx = Math.min(width - 1, x + shiftMax);
          const bx = Math.max(0, x - shiftMax);
          data[dst] = copy[(y * width + rx) * 4]!;
          data[dst + 2] = copy[(y * width + bx) * 4 + 2]!;
        }
      }
      break;
    }
    case 'horizontal-tear':
    case 'signal-interference': {
      const bandH = Math.max(4, Math.floor(height / 24));
      for (let y = 0; y < height; y++) {
        const band = Math.floor(y / bandH);
        const trig = Math.sin(band * 12.9898 + Math.floor(timeSec * 4) * 78.233) * 43758.5453;
        const frac = trig - Math.floor(trig);
        if (frac < 1 - intensity * 0.55) continue;
        const dx = Math.round((frac - 0.5) * width * 0.14 * intensity);
        for (let x = 0; x < width; x++) {
          const sx = (x + dx + width) % width;
          const dst = (y * width + x) * 4;
          const src = (y * width + sx) * 4;
          data[dst] = copy[src]!;
          data[dst + 1] = copy[src + 1]!;
          data[dst + 2] = copy[src + 2]!;
        }
      }
      break;
    }
    case 'vertical-displacement':
    case 'wave-distortion': {
      for (let y = 0; y < height; y++) {
        const wave =
          type === 'wave-distortion'
            ? Math.round(Math.sin((y / height) * 20 + timeSec * 3) * intensity * 14)
            : 0;
        for (let x = 0; x < width; x++) {
          const col = Math.floor(x / Math.max(8, Math.floor(width / 18)));
          const dy =
            type === 'vertical-displacement'
              ? Math.round(Math.sin(col * 9.1 + Math.floor(timeSec * 3)) * intensity * 22)
              : 0;
          const sx = (x + wave + width) % width;
          const sy = (y + dy + height) % height;
          const dst = (y * width + x) * 4;
          const src = (sy * width + sx) * 4;
          data[dst] = copy[src]!;
          data[dst + 1] = copy[src + 1]!;
          data[dst + 2] = copy[src + 2]!;
        }
      }
      break;
    }
    case 'pixelation': {
      const step = Math.max(2, Math.round(2 + intensity * 16));
      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          const src = (y * width + x) * 4;
          const r = copy[src]!;
          const g = copy[src + 1]!;
          const b = copy[src + 2]!;
          for (let by = y; by < Math.min(height, y + step); by++) {
            for (let bx = x; bx < Math.min(width, x + step); bx++) {
              const dst = (by * width + bx) * 4;
              data[dst] = r;
              data[dst + 1] = g;
              data[dst + 2] = b;
            }
          }
        }
      }
      break;
    }
    case 'digital-noise': {
      const amp = intensity * 110;
      for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * amp;
        data[i] = Math.max(0, Math.min(255, data[i]! + n));
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1]! + n));
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2]! + n));
      }
      break;
    }
    case 'scanlines': {
      const dim = 1 - intensity * 0.65;
      for (let y = 0; y < height; y++) {
        if (y % 3 !== 0) continue;
        for (let x = 0; x < width; x++) {
          const dst = (y * width + x) * 4;
          data[dst] = Math.round(data[dst]! * dim);
          data[dst + 1] = Math.round(data[dst + 1]! * dim);
          data[dst + 2] = Math.round(data[dst + 2]! * dim);
        }
      }
      break;
    }
    case 'color-inversion': {
      for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.round(data[i]! + (255 - 2 * data[i]!) * intensity);
        data[i + 1] = Math.round(data[i + 1]! + (255 - 2 * data[i + 1]!) * intensity);
        data[i + 2] = Math.round(data[i + 2]! + (255 - 2 * data[i + 2]!) * intensity);
      }
      break;
    }
    case 'contrast-corruption': {
      const factor = 1 + intensity * 2.2;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.max(0, Math.min(255, (data[i]! - 128) * factor + 128));
        data[i + 1] = Math.max(0, Math.min(255, (data[i + 1]! - 128) * factor + 128));
        data[i + 2] = Math.max(0, Math.min(255, (data[i + 2]! - 128) * factor + 128));
      }
      break;
    }
    case 'glitch-blocks': {
      const blocks = Math.max(2, Math.round(intensity * 14));
      for (let b = 0; b < blocks; b++) {
        const bw = 12 + Math.floor(Math.random() * 48);
        const bh = 6 + Math.floor(Math.random() * 24);
        const sx = Math.floor(Math.random() * Math.max(1, width - bw));
        const sy = Math.floor(Math.random() * Math.max(1, height - bh));
        const dx = Math.floor(Math.random() * Math.max(1, width - bw));
        const dy = Math.floor(Math.random() * Math.max(1, height - bh));
        for (let py = 0; py < bh; py++) {
          for (let px = 0; px < bw; px++) {
            const sIdx = ((sy + py) * width + (sx + px)) * 4;
            const dIdx = ((dy + py) * width + (dx + px)) * 4;
            data[dIdx] = copy[sIdx + 1]!;
            data[dIdx + 1] = copy[sIdx]!;
            data[dIdx + 2] = copy[sIdx + 2]!;
          }
        }
      }
      break;
    }
    case 'crt-curvature': {
      for (let y = 0; y < height; y++) {
        const ny = (y / height) * 2 - 1;
        for (let x = 0; x < width; x++) {
          const nx = (x / width) * 2 - 1;
          const r2 = nx * nx + ny * ny;
          const vig = Math.max(0.15, 1 - r2 * intensity * 0.45);
          const dst = (y * width + x) * 4;
          data[dst] = Math.round(data[dst]! * vig);
          data[dst + 1] = Math.round(data[dst + 1]! * vig);
          data[dst + 2] = Math.round(data[dst + 2]! * vig);
        }
      }
      break;
    }
    default:
      break;
  }
}

const RAIN_CHARS = '01ABCDEF█▓▒░/:';
const CORRUPT_LINES = [
  'ERR_0x004F // SECTOR_LEAK',
  'PORT 00 :: CHECKSUM MISMATCH',
  'GLITCH://UNMAPPED_FRAME',
  '0x7F 0x9A 0x00 [TRUNCATED]',
];

/**
 * Draws Canvas 2D generative overlays (Digital Rain & Text Corruption) directly onto a 2D context.
 */
export function drawCanvasGenerativeEffect(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  type: 'digital-rain' | 'text-corruption',
  intensity: number,
  timeSec: number,
  color: LabColorConfig,
): void {
  if (intensity <= 0.005) return;

  if (type === 'digital-rain') {
    const colWidth = 18;
    const cols = Math.floor(width / colWidth);
    ctx.save();
    ctx.font = '13px monospace';
    ctx.fillStyle = color.accentHex;
    const activeCols = Math.max(4, Math.floor(cols * (0.25 + intensity * 0.75)));
    for (let c = 0; c < activeCols; c++) {
      const colIdx = (c * 7) % cols;
      const x = colIdx * colWidth + 4;
      const speed = 45 + ((colIdx * 19) % 70);
      const headY = ((timeSec * speed + colIdx * 53) % (height + 120)) - 20;
      const trail = 6 + Math.floor(intensity * 10);
      for (let t = 0; t < trail; t++) {
        const y = headY - t * 14;
        if (y < 0 || y > height) continue;
        ctx.globalAlpha = Math.max(0.06, (1 - t / trail) * (0.35 + intensity * 0.55));
        const ch = RAIN_CHARS[(colIdx + t + Math.floor(timeSec * 6)) % RAIN_CHARS.length]!;
        ctx.fillText(ch, x, y);
      }
    }
    ctx.restore();
    return;
  }

  if (type === 'text-corruption') {
    ctx.save();
    const lines = Math.max(2, Math.round(2 + intensity * 6));
    ctx.font = 'bold 14px monospace';
    for (let i = 0; i < lines; i++) {
      const seed = Math.floor(timeSec * 2.5) + i * 17;
      const y = ((seed * 97) % Math.max(40, height - 32)) + 20;
      const x = (seed * 53) % Math.max(40, width - 260);
      const text = CORRUPT_LINES[i % CORRUPT_LINES.length]!;
      ctx.fillStyle = 'rgba(6, 7, 7, 0.78)';
      ctx.fillRect(x - 4, y - 14, 240, 18);
      ctx.fillStyle = i % 2 === 0 ? color.accentHex : '#d94a56';
      ctx.globalAlpha = 0.55 + intensity * 0.4;
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  }
}

export function applyBrushBufferFallback(
  data: Uint8ClampedArray,
  brushData: Uint8ClampedArray,
  width: number,
  height: number,
): void {
  const copy = new Uint8ClampedArray(data);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const dx = Math.round(((brushData[i]! - 128) / 128) * 32);
      const dy = Math.round(((brushData[i + 1]! - 128) / 128) * 32);
      const chroma = Math.round((brushData[i + 2]! / 255) * 14);
      if (dx === 0 && dy === 0 && chroma === 0) continue;

      const sx = Math.max(0, Math.min(width - 1, x + dx));
      const sy = Math.max(0, Math.min(height - 1, y + dy));
      const rx = Math.max(0, Math.min(width - 1, sx + chroma));
      const bx = Math.max(0, Math.min(width - 1, sx - chroma));

      data[i] = copy[(sy * width + rx) * 4]!;
      data[i + 1] = copy[(sy * width + sx) * 4 + 1]!;
      data[i + 2] = copy[(sy * width + bx) * 4 + 2]!;
    }
  }
}
