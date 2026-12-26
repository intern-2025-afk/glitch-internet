import * as THREE from 'three';
import type { LabColorConfig, LabEffectLayer, LabEffectType } from '@/engines/GlitchEffectEngine';
import type { BrushEngine } from './BrushEngine';
import {
  applyBrushBufferFallback,
  applyBufferEffect,
  applyPixelSortingBuffer,
  drawCanvasGenerativeEffect,
} from './canvasEffects';
import {
  COMPOSITE_BRUSH_AND_COLOR_FRAGMENT,
  getGpuFragmentShader,
  hasGpuShader,
  PASSTHROUGH_VERTEX,
} from './ShaderRegistry';

export interface EffectPipeline {
  readonly width: number;
  readonly height: number;
  isWebGLActive(): boolean;
  attachOutputCanvas(canvas: HTMLCanvasElement): void;
  detachOutputCanvas(): void;
  render(params: {
    sourceCanvas: HTMLCanvasElement;
    brush: BrushEngine;
    layers: readonly LabEffectLayer[];
    color: LabColorConfig;
    timeSec: number;
    baselineBoost?: number;
  }): void;
  dispose(): void;
}

export function createEffectPipeline(width = 768, height = 480): EffectPipeline {
  const workCanvas = document.createElement('canvas');
  workCanvas.width = width;
  workCanvas.height = height;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true })!;

  let outputCanvas: HTMLCanvasElement | null = null;
  let webglFailed = false;

  // WebGL resources (created lazily when outputCanvas attaches)
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.OrthographicCamera | null = null;
  let quadGeo: THREE.PlaneGeometry | null = null;
  let quadMesh: THREE.Mesh | null = null;
  let rtA: THREE.WebGLRenderTarget | null = null;
  let rtB: THREE.WebGLRenderTarget | null = null;
  let sourceTex: THREE.CanvasTexture | null = null;
  let brushTex: THREE.CanvasTexture | null = null;
  let compositeMat: THREE.ShaderMaterial | null = null;
  const shaderMaterials = new Map<LabEffectType, THREE.ShaderMaterial>();
  let readbackBuf: Uint8Array | null = null;

  const disposeGpu = () => {
    shaderMaterials.forEach((m) => m.dispose());
    shaderMaterials.clear();
    compositeMat?.dispose();
    compositeMat = null;
    sourceTex?.dispose();
    sourceTex = null;
    brushTex?.dispose();
    brushTex = null;
    rtA?.dispose();
    rtA = null;
    rtB?.dispose();
    rtB = null;
    quadGeo?.dispose();
    quadGeo = null;
    quadMesh = null;
    scene = null;
    camera = null;
    renderer?.dispose();
    renderer = null;
    readbackBuf = null;
  };

  const getOrCreateShaderMaterial = (type: LabEffectType): THREE.ShaderMaterial | null => {
    const existing = shaderMaterials.get(type);
    if (existing) return existing;
    const frag = getGpuFragmentShader(type);
    if (!frag) return null;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTexture: { value: null },
        uIntensity: { value: 0 },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(width, height) },
        uAccent: { value: new THREE.Color('#47e68b') },
      },
      vertexShader: PASSTHROUGH_VERTEX,
      fragmentShader: frag,
      depthTest: false,
      depthWrite: false,
    });
    shaderMaterials.set(type, mat);
    return mat;
  };

  const initGpu = (canvas: HTMLCanvasElement, brush: BrushEngine): boolean => {
    if (webglFailed) return false;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);

      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      quadGeo = new THREE.PlaneGeometry(2, 2);

      const rtOpts: THREE.RenderTargetOptions = {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: false,
        stencilBuffer: false,
      };
      rtA = new THREE.WebGLRenderTarget(width, height, rtOpts);
      rtB = new THREE.WebGLRenderTarget(width, height, rtOpts);

      sourceTex = new THREE.CanvasTexture(workCanvas);
      sourceTex.minFilter = THREE.LinearFilter;
      sourceTex.magFilter = THREE.LinearFilter;

      const brushCanvas = brush.getCanvas();
      brushTex = new THREE.CanvasTexture(brushCanvas ?? workCanvas);
      brushTex.minFilter = THREE.LinearFilter;
      brushTex.magFilter = THREE.LinearFilter;

      compositeMat = new THREE.ShaderMaterial({
        uniforms: {
          uTexture: { value: null },
          uBrushMap: { value: brushTex },
          uTintBias: { value: 0 },
          uSaturation: { value: 1 },
          uAccent: { value: new THREE.Color('#47e68b') },
        },
        vertexShader: PASSTHROUGH_VERTEX,
        fragmentShader: COMPOSITE_BRUSH_AND_COLOR_FRAGMENT,
        depthTest: false,
        depthWrite: false,
      });

      quadMesh = new THREE.Mesh(quadGeo, compositeMat);
      scene.add(quadMesh);
      return true;
    } catch {
      disposeGpu();
      webglFailed = true;
      return false;
    }
  };

  const renderFallback2D = (params: {
    brush: BrushEngine;
    activeLayers: readonly LabEffectLayer[];
    color: LabColorConfig;
    timeSec: number;
  }) => {
    if (!outputCanvas) return;
    const outCtx = outputCanvas.getContext('2d');
    if (!outCtx) return;

    const { brush, activeLayers, color, timeSec } = params;

    for (const layer of activeLayers) {
      if (layer.type === 'digital-rain' || layer.type === 'text-corruption') {
        drawCanvasGenerativeEffect(workCtx, width, height, layer.type, layer.intensity, timeSec, color);
      } else {
        const img = workCtx.getImageData(0, 0, width, height);
        applyBufferEffect(img.data, width, height, layer.type, layer.intensity, timeSec);
        workCtx.putImageData(img, 0, 0);
      }
    }

    if (brush.hasStrokes()) {
      const img = workCtx.getImageData(0, 0, width, height);
      applyBrushBufferFallback(img.data, brush.data, width, height);
      workCtx.putImageData(img, 0, 0);
    }

    if (outputCanvas.width !== width || outputCanvas.height !== height) {
      outputCanvas.width = width;
      outputCanvas.height = height;
    }
    outCtx.drawImage(workCanvas, 0, 0, width, height);
  };

  const readTargetToWorkCanvas = (target: THREE.WebGLRenderTarget) => {
    if (!renderer) return;
    if (!readbackBuf || readbackBuf.length !== width * height * 4) {
      readbackBuf = new Uint8Array(width * height * 4);
    }
    renderer.readRenderTargetPixels(target, 0, 0, width, height, readbackBuf);
    const img = workCtx.createImageData(width, height);
    const rowBytes = width * 4;
    for (let y = 0; y < height; y++) {
      const srcStart = (height - 1 - y) * rowBytes;
      img.data.set(readbackBuf.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
    }
    workCtx.putImageData(img, 0, 0);
  };

  return {
    width,
    height,

    isWebGLActive() {
      return !webglFailed && renderer !== null;
    },

    attachOutputCanvas(canvas) {
      if (outputCanvas === canvas) return;
      disposeGpu();
      outputCanvas = canvas;
    },

    detachOutputCanvas() {
      disposeGpu();
      outputCanvas = null;
    },

    render({ sourceCanvas, brush, layers, color, timeSec, baselineBoost = 0 }) {
      if (!outputCanvas) return;

      // Copy clean source frame into working 2D canvas
      workCtx.clearRect(0, 0, width, height);
      workCtx.drawImage(sourceCanvas, 0, 0, width, height);

      const activeLayers = layers.filter((l) => l.enabled && l.intensity > 0.005);

      if (!webglFailed && !renderer) {
        initGpu(outputCanvas, brush);
      }

      if (
        webglFailed ||
        !renderer ||
        !scene ||
        !camera ||
        !quadMesh ||
        !rtA ||
        !rtB ||
        !sourceTex ||
        !brushTex ||
        !compositeMat
      ) {
        renderFallback2D({ brush, activeLayers, color, timeSec });
        return;
      }

      // Fast path when no effects or brush strokes are active (still applies color config)
      sourceTex.needsUpdate = true;
      brushTex.needsUpdate = true;

      let currentTex: THREE.Texture = sourceTex;
      let currentTarget: THREE.WebGLRenderTarget | null = null;
      let ping = true;
      const accentColor = new THREE.Color(color.accentHex);

      for (const layer of activeLayers) {
        const effectiveIntensity = Math.min(1, layer.intensity + baselineBoost * 0.25);

        if (hasGpuShader(layer.type)) {
          const mat = getOrCreateShaderMaterial(layer.type);
          if (!mat) continue;
          const dest = ping ? rtA : rtB;
          ping = !ping;

          mat.uniforms.uTexture!.value = currentTex;
          mat.uniforms.uIntensity!.value = effectiveIntensity;
          mat.uniforms.uTime!.value = timeSec;
          (mat.uniforms.uAccent!.value as THREE.Color).copy(accentColor);

          quadMesh.material = mat;
          renderer.setRenderTarget(dest);
          renderer.render(scene, camera);

          currentTarget = dest;
          currentTex = dest.texture;
        } else {
          // 2D pixel / generative layer executed in exact sequence
          if (currentTarget) {
            readTargetToWorkCanvas(currentTarget);
            currentTarget = null;
          }
          if (layer.type === 'pixel-sorting') {
            const img = workCtx.getImageData(0, 0, width, height);
            applyPixelSortingBuffer(img.data, width, height, effectiveIntensity);
            workCtx.putImageData(img, 0, 0);
          } else if (layer.type === 'digital-rain' || layer.type === 'text-corruption') {
            drawCanvasGenerativeEffect(
              workCtx,
              width,
              height,
              layer.type,
              effectiveIntensity,
              timeSec,
              color,
            );
          }
          sourceTex.needsUpdate = true;
          currentTex = sourceTex;
        }
      }

      // Final screen pass: brush distortion map + color grade
      compositeMat.uniforms.uTexture!.value = currentTex;
      compositeMat.uniforms.uBrushMap!.value = brushTex;
      compositeMat.uniforms.uTintBias!.value = color.tintBias;
      compositeMat.uniforms.uSaturation!.value = color.saturation;
      (compositeMat.uniforms.uAccent!.value as THREE.Color).copy(accentColor);

      quadMesh.material = compositeMat;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },

    dispose() {
      disposeGpu();
      outputCanvas = null;
    },
  };
}

