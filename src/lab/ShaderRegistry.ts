import type { LabEffectType } from '../engines/GlitchEffectEngine.ts';

export const PASSTHROUGH_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const COMMON_HEADER = `
  uniform sampler2D uTexture;
  uniform float uIntensity;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec3 uAccent;
  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
`;

const SHADER_FRAGMENTS: Partial<Record<LabEffectType, string>> = {
  'rgb-separation': `
    ${COMMON_HEADER}
    void main() {
      float shift = uIntensity * 0.032;
      float r = texture2D(uTexture, vec2(vUv.x + shift, vUv.y)).r;
      float g = texture2D(uTexture, vUv).g;
      float b = texture2D(uTexture, vec2(vUv.x - shift, vUv.y)).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `,
  'chromatic-aberration': `
    ${COMMON_HEADER}
    void main() {
      vec2 dir = vUv - 0.5;
      float dist = length(dir);
      vec2 off = dir * dist * uIntensity * 0.07;
      float r = texture2D(uTexture, clamp(vUv + off, 0.0, 1.0)).r;
      float g = texture2D(uTexture, vUv).g;
      float b = texture2D(uTexture, clamp(vUv - off, 0.0, 1.0)).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `,
  'horizontal-tear': `
    ${COMMON_HEADER}
    void main() {
      float band = floor(vUv.y * 28.0);
      float n = hash12(vec2(band, floor(uTime * 4.0)));
      float trigger = step(1.0 - uIntensity * 0.55, n);
      float shift = (hash12(vec2(band * 2.1, floor(uTime * 6.0))) - 0.5) * 0.18 * uIntensity * trigger;
      vec2 uv = vec2(fract(vUv.x + shift), vUv.y);
      gl_FragColor = texture2D(uTexture, uv);
    }
  `,
  'vertical-displacement': `
    ${COMMON_HEADER}
    void main() {
      float col = floor(vUv.x * 20.0);
      float n = hash12(vec2(col, floor(uTime * 3.0)));
      float trigger = step(1.0 - uIntensity * 0.5, n);
      float shift = (hash12(vec2(col * 3.7, floor(uTime * 5.0))) - 0.5) * 0.14 * uIntensity * trigger;
      vec2 uv = vec2(vUv.x, fract(vUv.y + shift));
      gl_FragColor = texture2D(uTexture, uv);
    }
  `,
  pixelation: `
    ${COMMON_HEADER}
    void main() {
      float cells = mix(240.0, 22.0, clamp(uIntensity, 0.0, 1.0));
      vec2 grid = vec2(cells, cells * (uResolution.y / max(uResolution.x, 1.0)));
      vec2 uv = (floor(vUv * grid) + 0.5) / grid;
      gl_FragColor = texture2D(uTexture, uv);
    }
  `,
  'digital-noise': `
    ${COMMON_HEADER}
    void main() {
      vec4 base = texture2D(uTexture, vUv);
      float n = hash12(vUv * uResolution + fract(uTime * 17.0) * 100.0) - 0.5;
      vec3 grain = base.rgb + vec3(n) * uIntensity * 0.55;
      gl_FragColor = vec4(clamp(grain, 0.0, 1.0), 1.0);
    }
  `,
  scanlines: `
    ${COMMON_HEADER}
    void main() {
      vec4 base = texture2D(uTexture, vUv);
      float line = sin(vUv.y * uResolution.y * 1.15) * 0.5 + 0.5;
      float mask = mix(1.0, 0.35 + line * 0.65, uIntensity);
      gl_FragColor = vec4(base.rgb * mask, 1.0);
    }
  `,
  'wave-distortion': `
    ${COMMON_HEADER}
    void main() {
      float wx = sin(vUv.y * 22.0 + uTime * 3.2) * 0.025 * uIntensity;
      float wy = cos(vUv.x * 16.0 - uTime * 2.4) * 0.015 * uIntensity;
      vec2 uv = clamp(vUv + vec2(wx, wy), 0.0, 1.0);
      gl_FragColor = texture2D(uTexture, uv);
    }
  `,
  'color-inversion': `
    ${COMMON_HEADER}
    void main() {
      vec4 base = texture2D(uTexture, vUv);
      vec3 inv = 1.0 - base.rgb;
      gl_FragColor = vec4(mix(base.rgb, inv, uIntensity), 1.0);
    }
  `,
  'contrast-corruption': `
    ${COMMON_HEADER}
    void main() {
      vec4 base = texture2D(uTexture, vUv);
      float contrast = 1.0 + uIntensity * 2.4;
      vec3 c = (base.rgb - 0.5) * contrast + 0.5;
      float levels = mix(32.0, 4.0, uIntensity);
      c = floor(clamp(c, 0.0, 1.0) * levels) / levels;
      c = mix(c, c * uAccent * 1.35, uIntensity * 0.32);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }
  `,
  'glitch-blocks': `
    ${COMMON_HEADER}
    void main() {
      vec2 block = floor(vUv * vec2(16.0, 12.0));
      float rnd = hash12(block + floor(uTime * 3.5));
      float activeBlock = step(1.0 - uIntensity * 0.42, rnd);
      vec2 offset = vec2(
        hash12(block + 11.3) - 0.5,
        hash12(block + 27.9) - 0.5
      ) * 0.16 * activeBlock * uIntensity;
      vec4 col = texture2D(uTexture, fract(vUv + offset));
      if (activeBlock > 0.5 && rnd > 0.92) {
        col.rgb = col.gbr;
      }
      gl_FragColor = col;
    }
  `,
  'crt-curvature': `
    ${COMMON_HEADER}
    void main() {
      vec2 cc = vUv * 2.0 - 1.0;
      float r2 = dot(cc, cc);
      vec2 warped = cc * (1.0 + r2 * uIntensity * 0.35);
      vec2 uv = warped * 0.5 + 0.5;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.02, 0.025, 0.022, 1.0);
        return;
      }
      float vig = smoothstep(1.45, 0.35, r2 * (0.4 + uIntensity * 0.6));
      vec4 col = texture2D(uTexture, uv);
      gl_FragColor = vec4(col.rgb * mix(1.0, vig, uIntensity * 0.75), 1.0);
    }
  `,
  'signal-interference': `
    ${COMMON_HEADER}
    void main() {
      float barY = fract(uTime * 0.28);
      float barMask = smoothstep(0.14, 0.0, abs(vUv.y - barY));
      float jitter = sin(vUv.y * 140.0 + uTime * 22.0) * 0.02 * uIntensity * barMask;
      vec4 col = texture2D(uTexture, vec2(fract(vUv.x + jitter), vUv.y));
      float staticBand = (hash12(vec2(vUv.y * 300.0, uTime * 25.0)) - 0.5) * 0.45 * uIntensity * barMask;
      col.rgb = clamp(col.rgb + staticBand + uAccent * barMask * 0.14 * uIntensity, 0.0, 1.0);
      gl_FragColor = col;
    }
  `,
};

export const COMPOSITE_BRUSH_AND_COLOR_FRAGMENT = `
  uniform sampler2D uTexture;
  uniform sampler2D uBrushMap;
  uniform float uTintBias;
  uniform float uSaturation;
  uniform vec3 uAccent;
  varying vec2 vUv;

  void main() {
    vec4 brush = texture2D(uBrushMap, vUv);
    vec2 disp = (brush.rg - 0.5) * 0.22;
    float chroma = brush.b;

    vec2 baseUv = clamp(vUv + disp, 0.0, 1.0);
    float r = texture2D(uTexture, clamp(baseUv + vec2(chroma * 0.022, 0.0), 0.0, 1.0)).r;
    float g = texture2D(uTexture, baseUv).g;
    float b = texture2D(uTexture, clamp(baseUv - vec2(chroma * 0.022, 0.0), 0.0, 1.0)).b;

    vec3 col = vec3(r, g, b);
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(luma), col, uSaturation);
    col = mix(col, col * uAccent * 1.35, clamp(abs(uTintBias), 0.0, 0.65));
    if (uTintBias < 0.0) {
      col = mix(col, vec3(luma) * uAccent, clamp(-uTintBias, 0.0, 0.55));
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export function hasGpuShader(type: LabEffectType): boolean {
  return Boolean(SHADER_FRAGMENTS[type]);
}

export function getGpuFragmentShader(type: LabEffectType): string | undefined {
  return SHADER_FRAGMENTS[type];
}

export function listShaderTypes(): LabEffectType[] {
  return Object.keys(SHADER_FRAGMENTS) as LabEffectType[];
}
