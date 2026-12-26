import { resolveBrowserRoute } from '../router/routes.ts';
import { createBrushEngine } from './BrushEngine.ts';
import { applyBrushBufferFallback, applyBufferEffect } from './canvasEffects.ts';
import {
  applyPresetById,
  LAB_PRESETS,
  randomizeLabState,
} from './PresetManager.ts';
import { hasGpuShader, listShaderTypes } from './ShaderRegistry.ts';
import { LAB_EFFECT_CATALOG } from './types.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`glitchLab.check failed: ${msg}`);
}

// 1. Route check
const labRoute = resolveBrowserRoute('glitch://lab');
assert(labRoute.status === 'indexed' && labRoute.nodeId === 'lab', 'glitch://lab route resolves');

// 2. 16 effects catalog & ShaderRegistry
assert(LAB_EFFECT_CATALOG.length === 16, 'catalog has all 16 effects');
assert(listShaderTypes().length === 13, 'ShaderRegistry covers 13 GPU shader passes');
for (const meta of LAB_EFFECT_CATALOG) {
  if (meta.category === 'GPU_SHADER') {
    assert(hasGpuShader(meta.type), `missing GLSL shader for ${meta.type}`);
  }
}

// 3. 8 named presets + randomize
const requiredNames = [
  'DEAD SIGNAL',
  'BROKEN MEMORY',
  'VHS DECAY',
  'CORRUPTED FILE',
  'DIGITAL NIGHTMARE',
  'NULL SPACE',
  'GHOST TRANSMISSION',
  'SYSTEM COLLAPSE',
];
assert(LAB_PRESETS.length >= 8, 'at least 8 presets defined');
for (const name of requiredNames) {
  const found = LAB_PRESETS.find((p) => p.name === name);
  assert(found, `preset ${name} exists`);
  const applied = applyPresetById(found.id);
  assert(applied && applied.layers.length > 0, `preset ${name} produces layers`);
}
const randomized = randomizeLabState();
assert(randomized.layers.length >= 3, 'randomize produces layers');

// 4. BrushEngine modifies and clears distortion buffer
const brush = createBrushEngine(64, 64);
assert(!brush.hasStrokes(), 'brush starts clean');
brush.stamp(32, 32, 12, -8, { mode: 'smear', size: 24, intensity: 0.9, falloff: 0.5 });
assert(brush.hasStrokes(), 'brush tracks active strokes');
const centerIdx = (32 * 64 + 32) * 4;
assert(brush.data[centerIdx] !== 128 || brush.data[centerIdx + 2] !== 0, 'smear modifies brush data');

brush.stamp(32, 32, 0, 0, { mode: 'eraser', size: 40, intensity: 1, falloff: 0 });
assert(brush.data[centerIdx] === 128 && brush.data[centerIdx + 2] === 0, 'eraser restores neutral center');

brush.stamp(16, 16, 0, 0, { mode: 'corrupt', size: 20, intensity: 0.8, falloff: 0.4 });
brush.clear();
assert(!brush.hasStrokes(), 'clear resets brush state');

// 5. Pixel buffer effects genuinely alter pixels (and brush fallback displaces pixels)
function makeTestBuffer(w = 32, h = 32): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      buf[i] = (x * 8) % 256;
      buf[i + 1] = (y * 8) % 256;
      buf[i + 2] = ((x + y) * 6) % 256;
      buf[i + 3] = 255;
    }
  }
  return buf;
}

function buffersDiffer(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return true;
  }
  return false;
}

const baseline = makeTestBuffer();
for (const meta of LAB_EFFECT_CATALOG) {
  if (meta.category === 'GENERATIVE_2D') continue;
  const buf = makeTestBuffer();
  applyBufferEffect(buf, 32, 32, meta.type, 0.8, 1.25);
  assert(buffersDiffer(baseline, buf), `buffer effect ${meta.type} alters pixels`);
}

const brushTestBuf = makeTestBuffer(64, 64);
const brushBase = new Uint8ClampedArray(brushTestBuf);
brush.stamp(32, 32, 16, 8, { mode: 'smear', size: 30, intensity: 1, falloff: 0.4 });
applyBrushBufferFallback(brushTestBuf, brush.data, 64, 64);
assert(buffersDiffer(brushBase, brushTestBuf), 'brush distortion modifies output pixels');

console.log('glitchLab.check.ts: all assertions passed');

