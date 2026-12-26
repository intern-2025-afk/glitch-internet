import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useEffectsPreference } from '@/state/effectsPreference';
import {
  createPolygonRingMesh,
  drawWireframeMesh,
  WIREFRAME_BOX,
} from '@/utils/canvasWireframe2d';

interface DreamWebGLCanvasProps {
  dreamState: number;
  anomalyPulse: number;
}

const DREAM_VERTEX = `
  uniform float uTime;
  uniform float uState;
  uniform vec2 uMouse;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float fold = sin(uv.x * 6.2831 + uTime * 0.45 + uState * 1.4) *
                 cos(uv.y * 6.2831 - uTime * 0.35);
    float bend = sin(distance(uv, uMouse * 0.25 + 0.5) * 10.0 - uTime * 0.9) * 0.18;
    pos.z += fold * 0.48 + bend;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const DREAM_FRAGMENT = `
  uniform float uTime;
  uniform float uState;
  uniform float uPulse;
  uniform vec2 uMouse;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    vec2 center = vec2(0.5) + uMouse * 0.14;
    float d = length(uv - center);
    float ripple = sin(d * 24.0 - uTime * 1.3 + uState * 2.0) * 0.5 + 0.5;
    float contour = smoothstep(0.94, 1.0, abs(sin((uv.x * 1.15 + uv.y * 0.45 + sin(uTime * 0.18) * 0.08) * 16.0)));
    float isoline = smoothstep(0.92, 1.0, abs(sin(d * 34.0 + uState * 1.2 - uTime * 0.4)));

    vec3 baseA = vec3(0.04, 0.06, 0.055);
    vec3 phosphor = vec3(0.28, 0.90, 0.55);
    vec3 amber = vec3(0.85, 0.52, 0.25);
    vec3 crimson = vec3(0.85, 0.29, 0.34);

    vec3 tint = mix(phosphor, amber, clamp(uState * 0.5, 0.0, 1.0));
    if (uState > 1.5) {
      tint = mix(amber, crimson, clamp((uState - 1.0) * 0.65, 0.0, 1.0));
    }

    vec3 col = baseA + tint * (ripple * 0.12 + contour * 0.16 + isoline * 0.14 + uPulse * 0.25);
    float vignette = smoothstep(0.82, 0.12, d);
    gl_FragColor = vec4(col, 0.64 * vignette);
  }
`;

function disposeScene(scene: THREE.Scene) {
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export function DreamWebGLCanvas({ dreamState, anomalyPulse }: DreamWebGLCanvasProps) {
  const { reducedFx } = useEffectsPreference();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef(dreamState);
  const pulseRef = useRef(0);

  useEffect(() => {
    stateRef.current = dreamState;
  }, [dreamState]);

  useEffect(() => {
    if (anomalyPulse > 0) pulseRef.current = 1;
  }, [anomalyPulse]);

  useEffect(() => {
    if (webglFailed) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 80);
    camera.position.set(0, 0, 9);

    const shaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uState: { value: stateRef.current },
        uPulse: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: DREAM_VERTEX,
      fragmentShader: DREAM_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });

    const horizon = new THREE.Mesh(new THREE.PlaneGeometry(24, 16, 28, 20), shaderMat);
    horizon.position.z = -6;
    scene.add(horizon);

    // Impossible floating architectural frames + nested non-Euclidean aperture rings
    const arches: THREE.Mesh[] = [];
    const archMat = new THREE.MeshBasicMaterial({
      color: 0xd8ddd9,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const portalMat = new THREE.MeshBasicMaterial({
      color: 0x47e68b,
      wireframe: true,
      transparent: true,
      opacity: 0.24,
    });
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.4 + i * 0.9, 3.4 - i * 0.25, 0.2), archMat);
      box.position.set((i - 1.5) * 1.6, (i % 2 === 0 ? 0.5 : -0.6), -i * 2.2);
      box.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.18 * (i + 1);
      arches.push(box);
      scene.add(box);
    }
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.4 + i * 0.9, 1.55 + i * 0.9, 6 + i * 2),
        portalMat,
      );
      ring.position.set(0, 0, -2.5 - i * 2.2);
      arches.push(ring);
      scene.add(ring);
    }

    const resize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let isVisible = true;
    let rafId = 0;
    let loopRunning = false;

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointer.tx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointer.ty = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
    };
    container.addEventListener('pointermove', onPointerMove, { passive: true });

    if (reducedFx) {
      renderer.render(scene, camera);
      return () => {
        ro.disconnect();
        container.removeEventListener('pointermove', onPointerMove);
        disposeScene(scene);
        renderer.dispose();
      };
    }

    const tick = (now: number) => {
      if (!loopRunning || !isVisible || document.hidden) {
        loopRunning = false;
        return;
      }

      const t = now * 0.001;
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;
      pulseRef.current = Math.max(0, pulseRef.current - 0.015);

      shaderMat.uniforms.uTime!.value = t;
      shaderMat.uniforms.uState!.value = stateRef.current;
      shaderMat.uniforms.uPulse!.value = pulseRef.current;
      (shaderMat.uniforms.uMouse!.value as THREE.Vector2).set(pointer.x, pointer.y);

      arches.forEach((a, idx) => {
        a.rotation.y = Math.sin(t * 0.25 + idx) * 0.3 + pointer.x * 0.25;
        a.rotation.x = Math.cos(t * 0.18 + idx) * 0.18 + pointer.y * 0.2;
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (loopRunning || !isVisible || document.hidden) return;
      loopRunning = true;
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (!loopRunning) return;
      loopRunning = false;
      cancelAnimationFrame(rafId);
    };

    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        isVisible = e.isIntersecting;
      });
      if (isVisible) startLoop();
      else stopLoop();
    });
    io.observe(container);

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();

    return () => {
      stopLoop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      container.removeEventListener('pointermove', onPointerMove);
      disposeScene(scene);
      renderer.dispose();
    };
  }, [reducedFx, webglFailed]);

  return (
    <div ref={containerRef} className="dream-canvas-wrap" aria-hidden="true">
      {webglFailed ? (
        <DreamCanvasFallback
          dreamState={dreamState}
          reducedFx={reducedFx}
        />
      ) : (
        <canvas ref={canvasRef} className="dream-canvas" />
      )}
    </div>
  );
}

const DREAM_HEX_RING = createPolygonRingMesh(6, 1.35);
const DREAM_OCT_RING = createPolygonRingMesh(8, 1.9);

function DreamCanvasFallback({
  dreamState,
  reducedFx,
}: {
  dreamState: number;
  reducedFx: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(dreamState);
  const [ctxFailed, setCtxFailed] = useState(false);

  useEffect(() => {
    stateRef.current = dreamState;
  }, [dreamState]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCtxFailed(true);
      return;
    }

    let w = 1;
    let h = 1;
    let staticTime: number | null = null;

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const st = stateRef.current;
      const stroke =
        st === 2
          ? 'rgba(217, 74, 86, 0.28)'
          : st === 1
            ? 'rgba(217, 155, 56, 0.28)'
            : 'rgba(71, 230, 139, 0.26)';
      const base = Math.min(w, h);
      const cx = w * 0.5;
      const cy = h * 0.56;

      drawWireframeMesh(ctx, DREAM_HEX_RING, {
        cx,
        cy,
        scale: base * 0.14,
        rotX: 0.2 + Math.sin(t * 0.35 + st) * 0.15,
        rotY: t * 0.2,
        rotZ: st * 0.35,
        strokeStyle: stroke,
        lineWidth: 1,
      });

      drawWireframeMesh(ctx, DREAM_OCT_RING, {
        cx,
        cy,
        scale: base * 0.14,
        rotX: -0.25 + Math.cos(t * 0.28) * 0.12,
        rotY: -t * 0.15,
        rotZ: 0.3 + st * 0.2,
        strokeStyle: 'rgba(216, 221, 217, 0.18)',
        lineWidth: 1,
      });

      drawWireframeMesh(ctx, WIREFRAME_BOX, {
        cx,
        cy,
        scale: base * 0.16,
        rotX: Math.cos(t * 0.18) * 0.2,
        rotY: Math.sin(t * 0.24 + st * 0.4) * 0.35,
        strokeStyle: 'rgba(216, 221, 217, 0.22)',
        lineWidth: 1,
      });
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(wrap.clientWidth, 1);
      h = Math.max(wrap.clientHeight, 1);
      const nextW = Math.floor(w * dpr);
      const nextH = Math.floor(h * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (staticTime !== null) drawFrame(staticTime);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reducedFx || osReduced) {
      staticTime = 0.4 + stateRef.current * 0.5;
      drawFrame(staticTime);
      return () => ro.disconnect();
    }

    let isVisible = true;
    let rafId = 0;
    let running = false;

    const tick = (now: number) => {
      if (!running || !isVisible || document.hidden) {
        running = false;
        return;
      }
      drawFrame(now * 0.001);
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (running || !isVisible || document.hidden) return;
      running = true;
      rafId = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (!running) return;
      running = false;
      cancelAnimationFrame(rafId);
    };

    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        isVisible = e.isIntersecting;
      });
      if (isVisible) start();
      else stop();
    });
    io.observe(wrap);

    const onVis = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVis);
    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reducedFx, dreamState]);

  return (
    <div ref={wrapRef} className={`dream-fallback dream-fallback--state-${dreamState}`}>
      {!ctxFailed && <canvas ref={canvasRef} className="dream-canvas" aria-hidden="true" />}
    </div>
  );
}

