import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { BrushEngine } from '@/lab/BrushEngine';
import type { GlitchLabEngine } from '@/lab/GlitchLabEngine';
import type { ImageSourceManager } from '@/lab/ImageSourceManager';
import type { BrushConfig } from '@/lab/types';
import { useEffectsPreference } from '@/state/effectsPreference';

interface LabPreviewProps {
  engine: GlitchLabEngine;
  brush: BrushEngine;
  sourceManager: ImageSourceManager;
  brushConfig: BrushConfig;
  brushActive: boolean;
  /** Incrementing nonce forcing immediate render after UI state changes. */
  renderNonce: number;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
  onBrushStroke: () => void;
}

export function LabPreview({
  engine,
  brush,
  sourceManager,
  brushConfig,
  brushActive,
  renderNonce,
  isFullscreen,
  onToggleFullscreen,
  onCanvasReady,
  onBrushStroke,
}: LabPreviewProps) {
  const { reducedFx } = useEffectsPreference();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dirtyRef = useRef(true);
  const visibleRef = useRef(true);
  const wakeRef = useRef<(() => void) | null>(null);
  const [rendererMode, setRendererMode] = useState<'WEBGL' | 'CANVAS_2D'>('WEBGL');

  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const brushConfigRef = useRef(brushConfig);
  brushConfigRef.current = brushConfig;

  useEffect(() => {
    dirtyRef.current = true;
    wakeRef.current?.();
  }, [renderNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    engine.attachCanvas(canvas);
    onCanvasReady(canvas);

    let rafId = 0;
    let running = false;

    const tick = (now: number) => {
      if (!visibleRef.current || document.hidden) {
        running = false;
        return;
      }

      const hasAnimated =
        !reducedFx &&
        engine.getLayers().some((l) => l.enabled && l.intensity > 0.005);

      if (dirtyRef.current || hasAnimated) {
        dirtyRef.current = false;
        engine.renderFrame(sourceManager.canvas, brush, now * 0.001);
        const nextMode = engine.pipeline.isWebGLActive() ? 'WEBGL' : 'CANVAS_2D';
        setRendererMode((prev) => (prev === nextMode ? prev : nextMode));
      }

      if (hasAnimated) {
        rafId = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const wakeLoop = () => {
      if (running || !visibleRef.current || document.hidden) return;
      running = true;
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (!running) return;
      running = false;
      cancelAnimationFrame(rafId);
    };

    wakeRef.current = wakeLoop;

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        visibleRef.current = entry.isIntersecting;
      });
      if (visibleRef.current) {
        dirtyRef.current = true;
        wakeLoop();
      } else {
        stopLoop();
      }
    });
    io.observe(wrap);

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else {
        dirtyRef.current = true;
        wakeLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    wakeLoop();

    return () => {
      stopLoop();
      wakeRef.current = null;
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      onCanvasReady(null);
      engine.detachCanvas();
    };
  }, [engine, brush, sourceManager, reducedFx, onCanvasReady]);

  const toCanvasCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * brush.width;
    const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * brush.height;
    return { x, y };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!brushActive) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasCoords(e);
    lastPointRef.current = pt;
    brush.stamp(pt.x, pt.y, 2, 0, brushConfigRef.current);
    dirtyRef.current = true;
    wakeRef.current?.();
    onBrushStroke();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!brushActive || !lastPointRef.current) return;
    const pt = toCanvasCoords(e);
    const dx = pt.x - lastPointRef.current.x;
    const dy = pt.y - lastPointRef.current.y;
    lastPointRef.current = pt;
    brush.stamp(pt.x, pt.y, dx, dy, brushConfigRef.current);
    dirtyRef.current = true;
    wakeRef.current?.();
  };

  const handlePointerEnd = () => {
    lastPointRef.current = null;
  };

  return (
    <div
      ref={wrapRef}
      className={`lab-preview ${isFullscreen ? 'lab-preview--fullscreen' : ''}`}
    >
      <div className="lab-preview__hud">
        <span className="app-badge app-badge--phosphor">
          PIPELINE: {rendererMode}
        </span>
        <span className="app-badge">{sourceManager.getLabel()}</span>
        <button type="button" className="app-btn" onClick={onToggleFullscreen}>
          {isFullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN'}
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={768}
        height={480}
        className={`lab-preview__canvas ${brushActive ? 'lab-preview__canvas--brush' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      />

      <div className="lab-preview__foot">
        <span className="gb-muted">
          {brushActive
            ? `BRUSH ARMED [${brushConfig.mode.toUpperCase()} // ${brushConfig.size}PX] — DRAG ACROSS PREVIEW TO DISTORT`
            : 'PREVIEW LOCKED — ENABLE BRUSH TOOL TO PAINT DISTORTION'}
        </span>
      </div>
    </div>
  );
}

