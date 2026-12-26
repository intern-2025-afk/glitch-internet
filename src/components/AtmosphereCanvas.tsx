import { useEffect, useRef } from 'react';
import { TOKENS } from '@/tokens';
import { useEffectsPreference } from '@/state/effectsPreference';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  depth: number;
  size: number;
  alpha: number;
  phosphor: boolean;
}

interface AtmosphereCanvasProps {
  /** Incrementing signal that triggers a brief controlled screen/tear interruption. */
  burstNonce: number;
}

/**
 * Full-viewport Canvas 2D atmospheric layer: sparse drifting particles,
 * pointer-reactive parallax drift, and occasional controlled scanline tear bursts.
 */
export function AtmosphereCanvas({ burstNonce }: AtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { reducedFx } = useEffectsPreference();
  const burstUntilRef = useRef<number>(0);

  useEffect(() => {
    if (burstNonce > 0 && !reducedFx) {
      burstUntilRef.current = performance.now() + 220;
    }
  }, [burstNonce, reducedFx]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles: Particle[] = [];

    const createParticles = () => {
      const count = width < 768 ? 24 : 52;
      particles = Array.from({ length: count }, (_, idx) => {
        const depth = idx % 3 === 0 ? 1.0 : idx % 3 === 1 ? 0.65 : 0.35;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.16 * depth,
          vy: (-0.05 - Math.random() * 0.16) * depth,
          depth,
          size: depth > 0.8 ? 2.1 : 1.25,
          alpha: (0.08 + Math.random() * 0.22) * (0.65 + depth * 0.45),
          phosphor: Math.random() < (depth > 0.8 ? 0.38 : 0.2),
        };
      });
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles();
    };

    resize();

    const drawStaticFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        ctx.fillStyle = p.phosphor
          ? `rgba(71, 230, 139, ${p.alpha * 0.55})`
          : `rgba(216, 221, 217, ${p.alpha * 0.45})`;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
    };

    if (reducedFx) {
      drawStaticFrame();
      window.addEventListener('resize', resize);
      return () => window.removeEventListener('resize', resize);
    }

    const pointer = { x: width * 0.5, y: height * 0.5, tx: width * 0.5, ty: height * 0.5 };
    let nextAutoBurstAt = performance.now() + 11000 + Math.random() * 9000;
    let rafId = 0;
    let running = false;

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
    };

    const renderFrame = (now: number) => {
      if (!running || document.hidden) {
        running = false;
        return;
      }

      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      const normX = (pointer.x / Math.max(width, 1) - 0.5) * 2;
      const normY = (pointer.y / Math.max(height, 1) - 0.5) * 2;

      if (now >= nextAutoBurstAt) {
        burstUntilRef.current = now + 150 + Math.random() * 110;
        nextAutoBurstAt = now + 13000 + Math.random() * 10000;
      }

      ctx.clearRect(0, 0, width, height);

      // Subtle mouse-reactive coordinate crosshair hairlines + precision reticle ring
      const rx = Math.round(pointer.x) + 0.5;
      const ry = Math.round(pointer.y) + 0.5;
      ctx.strokeStyle = 'rgba(71, 230, 139, 0.045)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(width, ry);
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, height);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(71, 230, 139, 0.09)';
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 26, 0, Math.PI * 2);
      ctx.stroke();

      const foregroundNodes: Particle[] = [];
      for (const p of particles) {
        p.x += p.vx + normX * 0.18 * p.depth;
        p.y += p.vy + normY * 0.12 * p.depth;

        if (p.y < -4) p.y = height + 4;
        if (p.y > height + 4) p.y = -4;
        if (p.x < -4) p.x = width + 4;
        if (p.x > width + 4) p.x = -4;

        ctx.fillStyle = p.phosphor
          ? `rgba(71, 230, 139, ${p.alpha})`
          : `rgba(216, 221, 217, ${p.alpha * 0.7})`;
        ctx.fillRect(p.x, p.y, p.size, p.size);

        if (p.phosphor && p.depth > 0.8) {
          foregroundNodes.push(p);
        }
      }

      // Faint architectural signal traces connecting nearby foreground phosphor particles
      ctx.strokeStyle = 'rgba(71, 230, 139, 0.07)';
      ctx.lineWidth = 1;
      for (let i = 0; i < foregroundNodes.length; i++) {
        const a = foregroundNodes[i]!;
        for (let j = i + 1; j < foregroundNodes.length; j++) {
          const b = foregroundNodes[j]!;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          if (dx * dx + dy * dy < 120 * 120) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Controlled intermittent signal tear / horizontal slice interruption
      if (now < burstUntilRef.current) {
        const slices = 3;
        for (let i = 0; i < slices; i++) {
          const sy = Math.random() * height;
          const sh = 1 + Math.random() * 3;
          const sx = Math.random() * width * 0.35;
          const sw = width * (0.25 + Math.random() * 0.55);
          ctx.fillStyle =
            i === 0
              ? 'rgba(71, 230, 139, 0.14)'
              : i === 1
                ? 'rgba(217, 74, 86, 0.11)'
                : 'rgba(216, 221, 217, 0.08)';
          ctx.fillRect(sx, sy, sw, sh);
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (running || document.hidden) return;
      running = true;
      rafId = requestAnimationFrame(renderFrame);
    };

    const stopLoop = () => {
      if (!running) return;
      running = false;
      cancelAnimationFrame(rafId);
    };

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();

    return () => {
      stopLoop();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [reducedFx]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: TOKENS.layers.canvasFx,
      }}
    />
  );
}

