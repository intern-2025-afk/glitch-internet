import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useEffectsPreference } from '@/state/effectsPreference';
import {
  createPolygonRingMesh,
  drawWireframeMesh,
  WIREFRAME_OCTAHEDRON,
  WIREFRAME_TETRAHEDRON,
} from '@/utils/canvasWireframe2d';

interface VoidWebGLCanvasProps {
  anomalyNonce: number;
  onCoordsChange: (coords: { x: number; y: number; z: number }) => void;
}

const VERTEX_SHADER = `
  uniform float uTime;
  uniform float uAnomaly;
  uniform vec2 uMouse;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float dMouse = distance(uv, uMouse * 0.5 + 0.5);
    float gravity = exp(-dMouse * 5.0) * 1.4;
    float wave = sin(pos.x * 0.45 + uTime * 0.7) * cos(pos.y * 0.45 + uTime * 0.5);
    pos.z += wave * (0.28 + uAnomaly * 0.95) - gravity;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uAnomaly;
  uniform vec2 uMouse;
  varying vec2 vUv;

  void main() {
    float dist = distance(vUv, uMouse * 0.5 + 0.5);
    float ring = smoothstep(0.42, 0.015, abs(dist - fract(uTime * 0.09)));
    float subRing = smoothstep(0.22, 0.01, abs(dist - fract(uTime * 0.09 + 0.5)));
    float gridX = smoothstep(0.968, 1.0, abs(sin(vUv.x * 42.0)));
    float gridY = smoothstep(0.968, 1.0, abs(sin(vUv.y * 42.0)));
    float grid = max(gridX, gridY) * 0.11;
    float edgeFade = smoothstep(0.75, 0.15, distance(vUv, vec2(0.5)));
    vec3 col = vec3(0.28, 0.90, 0.55) * (grid + (ring + subRing * 0.55) * (0.16 + uAnomaly * 0.38));
    float alpha = clamp((grid + (ring + subRing * 0.4) * 0.28) * edgeFade, 0.0, 0.52);
    gl_FragColor = vec4(col, alpha);
  }
`;

const STAR_VERTEX_SHADER = `
  attribute vec3 aColor;
  attribute float aScale;
  uniform float uTime;
  uniform float uAnomaly;
  varying vec3 vColor;
  varying float vPulse;

  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.72 + 0.28 * sin(uTime * 1.4 + aScale * 24.0);
    vPulse = twinkle + uAnomaly * 0.35;
    gl_PointSize = clamp((16.0 * aScale) / max(-mvPos.z, 1.0), 1.5, 6.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vPulse;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, d);
    gl_FragColor = vec4(vColor * vPulse, soft * 0.82);
  }
`;

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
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

/**
 * WebGL spatial void renderer with IntersectionObserver visibility culling,
 * DPR cap <= 2, full resource disposal, and graceful Canvas 2D fallback.
 */
export function VoidWebGLCanvas({ anomalyNonce, onCoordsChange }: VoidWebGLCanvasProps) {
  const { reducedFx } = useEffectsPreference();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const anomalyRef = useRef(0);

  useEffect(() => {
    if (anomalyNonce > 0) {
      anomalyRef.current = 1;
    }
  }, [anomalyNonce]);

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
    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 120);
    camera.position.z = 11;

    // Procedural radial-glow spatial particle field (ShaderMaterial, zero textures)
    const starCount = 360;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starScales = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 46;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 34;
      starPos[i * 3 + 2] = -Math.random() * 52 - 2;
      const isPhosphor = Math.random() < 0.28;
      starColors[i * 3] = isPhosphor ? 0.28 : 0.8;
      starColors[i * 3 + 1] = isPhosphor ? 0.92 : 0.84;
      starColors[i * 3 + 2] = isPhosphor ? 0.55 : 0.82;
      starScales[i] = 0.7 + Math.random() * 1.4;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
    starGeo.setAttribute('aScale', new THREE.BufferAttribute(starScales, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAnomaly: { value: 0 },
      },
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Sparse floating wireframe polyhedra + counter-rotating orbital carrier rings
    const shapes: THREE.Mesh[] = [];
    const wireMatA = new THREE.MeshBasicMaterial({
      color: 0x47e68b,
      wireframe: true,
      transparent: true,
      opacity: 0.4,
    });
    const wireMatB = new THREE.MeshBasicMaterial({
      color: 0x8c948e,
      wireframe: true,
      transparent: true,
      opacity: 0.26,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x47e68b,
      wireframe: true,
      transparent: true,
      opacity: 0.16,
    });

    const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 0), wireMatA);
    ico.position.set(-3.4, 0.8, -2);
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), wireMatB);
    oct.position.set(3.8, -1.1, -4);
    const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(1.1, 0), wireMatA);
    shard.position.set(0.6, 2.5, -7);
    const gimbalOuter = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.04, 6, 48), ringMat);
    gimbalOuter.position.set(0, 0.2, -5.5);
    gimbalOuter.rotation.x = 0.72;
    const gimbalInner = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.03, 6, 36), wireMatB);
    gimbalInner.position.set(0, 0.2, -5.5);
    gimbalInner.rotation.y = 0.55;

    shapes.push(ico, oct, shard, gimbalOuter, gimbalInner);
    shapes.forEach((m) => scene.add(m));

    // Distant shader horizon grid
    const shaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAnomaly: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(36, 24, 24, 16), shaderMat);
    plane.position.set(0, -1.5, -14);
    plane.rotation.x = -0.35;
    scene.add(plane);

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
    let lastCoordEmitAt = 0;
    let lastCoordKey = '';
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
      pointer.tx = nx;
      pointer.ty = ny;

      const nowMs = performance.now();
      if (nowMs - lastCoordEmitAt >= 90) {
        const cx = Number((nx * 14.4).toFixed(2));
        const cy = Number((ny * 9.8).toFixed(2));
        const cz = Number((-12 + Math.abs(nx * ny) * 4).toFixed(2));
        const key = `${cx},${cy},${cz}`;
        if (key !== lastCoordKey) {
          lastCoordKey = key;
          lastCoordEmitAt = nowMs;
          onCoordsChange({ x: cx, y: cy, z: cz });
        }
      }
    };
    container.addEventListener('pointermove', onPointerMove, { passive: true });

    if (reducedFx) {
      renderer.render(scene, camera);
      return () => {
        ro.disconnect();
        container.removeEventListener('pointermove', onPointerMove);
        disposeObject(scene);
        renderer.dispose();
      };
    }

    const tick = (now: number) => {
      if (!loopRunning || !isVisible || document.hidden) {
        loopRunning = false;
        return;
      }

      const t = now * 0.001;
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      anomalyRef.current = Math.max(0, anomalyRef.current - 0.018);

      camera.position.x = pointer.x * 1.4;
      camera.position.y = pointer.y * 0.9;
      camera.lookAt(0, 0, -6);

      ico.rotation.x = t * 0.16;
      ico.rotation.y = t * 0.22;
      oct.rotation.x = -t * 0.14;
      oct.rotation.z = t * 0.19;
      shard.rotation.y = t * 0.28;
      gimbalOuter.rotation.z = t * 0.11 + pointer.x * 0.22;
      gimbalInner.rotation.x = -t * 0.16 + pointer.y * 0.18;
      stars.rotation.z = t * 0.012;

      starMat.uniforms.uTime!.value = t;
      starMat.uniforms.uAnomaly!.value = anomalyRef.current;
      shaderMat.uniforms.uTime!.value = t;
      shaderMat.uniforms.uAnomaly!.value = anomalyRef.current;
      (shaderMat.uniforms.uMouse!.value as THREE.Vector2).set(pointer.x, pointer.y);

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
      disposeObject(scene);
      renderer.dispose();
    };
  }, [reducedFx, webglFailed, onCoordsChange]);

  return (
    <div ref={containerRef} className="void-canvas-wrap" aria-hidden="true">
      {webglFailed ? (
        <VoidCanvasFallback reducedFx={reducedFx} onCoordsChange={onCoordsChange} />
      ) : (
        <canvas ref={canvasRef} className="void-canvas" />
      )}
    </div>
  );
}

const VOID_FALLBACK_RING = createPolygonRingMesh(24, 1);

function VoidCanvasFallback({
  reducedFx,
  onCoordsChange,
}: {
  reducedFx: boolean;
  onCoordsChange: (coords: { x: number; y: number; z: number }) => void;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ctxFailed, setCtxFailed] = useState(false);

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
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const base = Math.min(w, h);
      const cx = w * 0.5 + pointer.x * 16;
      const cy = h * 0.48 - pointer.y * 10;

      // Orbital carrier ring
      drawWireframeMesh(ctx, VOID_FALLBACK_RING, {
        cx,
        cy,
        scale: base * 0.23,
        rotX: 1.05 + pointer.y * 0.14,
        rotY: t * 0.14,
        rotZ: t * 0.08,
        strokeStyle: 'rgba(71, 230, 139, 0.22)',
        lineWidth: 1,
      });

      // Sparse polyhedra
      drawWireframeMesh(ctx, WIREFRAME_OCTAHEDRON, {
        cx: cx - base * 0.19,
        cy: cy + base * 0.02,
        scale: base * 0.09,
        rotX: t * 0.22,
        rotY: t * 0.29,
        strokeStyle: 'rgba(71, 230, 139, 0.42)',
        lineWidth: 1.1,
      });
      drawWireframeMesh(ctx, WIREFRAME_TETRAHEDRON, {
        cx: cx + base * 0.18,
        cy: cy - base * 0.05,
        scale: base * 0.075,
        rotX: -t * 0.18,
        rotY: t * 0.25,
        strokeStyle: 'rgba(164, 173, 167, 0.3)',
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

    let lastEmitAt = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
      pointer.tx = nx;
      pointer.ty = ny;
      const nowMs = performance.now();
      if (nowMs - lastEmitAt >= 90) {
        lastEmitAt = nowMs;
        onCoordsChange({
          x: Number((nx * 14.4).toFixed(2)),
          y: Number((ny * 9.8).toFixed(2)),
          z: Number((-12 + Math.abs(nx * ny) * 4).toFixed(2)),
        });
      }
    };
    wrap.addEventListener('pointermove', onPointerMove, { passive: true });

    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reducedFx || osReduced) {
      staticTime = 0.6;
      drawFrame(staticTime);
      return () => {
        ro.disconnect();
        wrap.removeEventListener('pointermove', onPointerMove);
      };
    }

    let isVisible = true;
    let rafId = 0;
    let running = false;

    const tick = (now: number) => {
      if (!running || !isVisible || document.hidden) {
        running = false;
        return;
      }
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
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
      wrap.removeEventListener('pointermove', onPointerMove);
    };
  }, [reducedFx, onCoordsChange]);

  return (
    <div ref={wrapRef} className="void-fallback-grid">
      {!ctxFailed && <canvas ref={canvasRef} className="void-canvas" aria-hidden="true" />}
    </div>
  );
}

