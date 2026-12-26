import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import type { WindowBounds, WindowDescriptor } from '@/engines/WindowManager';
import { clampWindowBounds } from '@/engines/windowManagerImpl';
import { useAudio } from '@/state/audioContext';
import { useEffectsPreference } from '@/state/effectsPreference';
import './WindowShell.css';

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
const RESIZE_DIRS: readonly ResizeDir[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

export interface WindowShellProps {
  win: WindowDescriptor;
  isActive: boolean;
  onFocus: (id: string) => void;
  onClose: (id: string) => void;
  onMinimize: (id: string) => void;
  onToggleMaximize: (id: string) => void;
  onMoveCommit: (id: string, pos: Pick<WindowBounds, 'x' | 'y'>) => void;
  onResizeCommit: (id: string, bounds: WindowBounds) => void;
  children: ReactNode;
}

/**
 * Draggable, 8-edge-resizable window frame with GSAP open/minimize/restore/close
 * animations on its inner surface so drag/resize transforms incur zero React re-renders.
 */
export function WindowShell({
  win,
  isActive,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMoveCommit,
  onResizeCommit,
  children,
}: WindowShellProps) {
  const { reducedFx } = useEffectsPreference();
  const { engine: audio } = useAudio();
  const outerRef = useRef<HTMLElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const prevMinimizedRef = useRef(win.minimized);
  const prevMaximizedRef = useRef(win.maximized);
  const closingRef = useRef(false);

  // Sync outer transform & size when committed bounds change from WindowManager
  useLayoutEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${win.bounds.x}px, ${win.bounds.y}px, 0)`;
    el.style.width = `${win.bounds.width}px`;
    el.style.height = `${win.bounds.height}px`;
  }, [win.bounds.x, win.bounds.y, win.bounds.width, win.bounds.height]);

  // GSAP entrance animation on mount
  useEffect(() => {
    audio.playSfx('window-open');
    const surface = surfaceRef.current;
    if (!surface || reducedFx) return;
    const tween = gsap.fromTo(
      surface,
      { opacity: 0, scale: 0.96, y: 12 },
      { opacity: 1, scale: 1, y: 0, duration: 0.24, ease: 'power4.out', clearProps: 'transform,opacity' },
    );
    return () => {
      tween.kill();
    };
  }, [reducedFx]);

  // GSAP restore & maximize feedback transitions
  useEffect(() => {
    const surface = surfaceRef.current;
    const wasMinimized = prevMinimizedRef.current;
    const wasMaximized = prevMaximizedRef.current;
    prevMinimizedRef.current = win.minimized;
    prevMaximizedRef.current = win.maximized;

    if (!surface || reducedFx) return;

    if (wasMinimized && !win.minimized) {
      const tween = gsap.fromTo(
        surface,
        { opacity: 0, y: 24, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: 'power4.out', clearProps: 'transform,opacity' },
      );
      return () => {
        tween.kill();
      };
    }

    if (wasMaximized !== win.maximized && !win.minimized) {
      const tween = gsap.fromTo(
        surface,
        { opacity: 0.88, scale: 0.985 },
        { opacity: 1, scale: 1, duration: 0.18, ease: 'power3.out', clearProps: 'transform,opacity' },
      );
      return () => {
        tween.kill();
      };
    }
  }, [win.minimized, win.maximized, reducedFx]);

  const handleAnimatedMinimize = () => {
    const surface = surfaceRef.current;
    if (!surface || reducedFx) {
      onMinimize(win.id);
      return;
    }
    gsap.to(surface, {
      opacity: 0,
      y: 26,
      scale: 0.94,
      duration: 0.17,
      ease: 'power3.in',
      onComplete: () => {
        gsap.set(surface, { clearProps: 'transform,opacity' });
        onMinimize(win.id);
      },
    });
  };

  const handleAnimatedClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    audio.playSfx('window-close');
    const surface = surfaceRef.current;
    if (!surface || reducedFx) {
      onClose(win.id);
      return;
    }
    gsap.to(surface, {
      opacity: 0,
      scaleY: 0.9,
      duration: 0.15,
      ease: 'power2.in',
      onComplete: () => onClose(win.id),
    });
  };

  const handleTitlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button')) return;

    onFocus(win.id);
    if (win.maximized) return;

    const outer = outerRef.current;
    if (!outer) return;

    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    setDragging(true);

    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const startBounds = { ...win.bounds };
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    let latestPos = { x: startBounds.x, y: startBounds.y };

    const onMove = (ev: PointerEvent) => {
      const next = clampWindowBounds(
        {
          ...startBounds,
          x: startBounds.x + (ev.clientX - startMouseX),
          y: startBounds.y + (ev.clientY - startMouseY),
        },
        viewport,
        win.minSize,
      );
      latestPos = { x: next.x, y: next.y };
      outer.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
    };

    const onEnd = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
      setDragging(false);
      if (latestPos.x !== startBounds.x || latestPos.y !== startBounds.y) {
        onMoveCommit(win.id, latestPos);
      }
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
  };

  const handleResizePointerDown = (dir: ResizeDir) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    onFocus(win.id);
    if (win.maximized) return;

    const outer = outerRef.current;
    if (!outer) return;

    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);

    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const start = { ...win.bounds };
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const minW = Math.min(win.minSize.width, viewport.width - 20);
    const minH = Math.min(win.minSize.height, viewport.height - 84);
    let latest: WindowBounds = { ...start };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startMouseX;
      const dy = ev.clientY - startMouseY;

      let { x, y, width, height } = start;

      if (dir.includes('e')) {
        width = Math.max(minW, start.width + dx);
      }
      if (dir.includes('s')) {
        height = Math.max(minH, start.height + dy);
      }
      if (dir.includes('w')) {
        const rawW = start.width - dx;
        width = Math.max(minW, rawW);
        x = start.x + (start.width - width);
      }
      if (dir.includes('n')) {
        const rawH = start.height - dy;
        height = Math.max(minH, rawH);
        y = start.y + (start.height - height);
      }

      latest = clampWindowBounds({ x, y, width, height }, viewport, win.minSize);
      outer.style.transform = `translate3d(${latest.x}px, ${latest.y}px, 0)`;
      outer.style.width = `${latest.width}px`;
      outer.style.height = `${latest.height}px`;
    };

    const onEnd = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
      onResizeCommit(win.id, latest);
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
  };

  const classes = [
    'os-window',
    isActive && 'os-window--active',
    win.minimized && 'os-window--hidden',
    win.maximized && 'os-window--maximized',
    win.corrupted && 'os-window--corrupted',
    dragging && 'os-window--dragging',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      ref={outerRef}
      className={classes}
      role="dialog"
      aria-label={win.title}
      aria-hidden={win.minimized}
      style={{ zIndex: win.zIndex }}
      onPointerDown={() => onFocus(win.id)}
    >
      <div ref={surfaceRef} className="os-window__surface">
        <header
          className="os-window__titlebar"
          onPointerDown={handleTitlePointerDown}
          onDoubleClick={(e) => {
            if (!(e.target as HTMLElement).closest('button')) {
              onToggleMaximize(win.id);
            }
          }}
        >
          <div className="os-window__title-meta">
            <span className="os-window__pip" aria-hidden="true" />
            <span className="os-window__title">{win.title}</span>
            <span className="os-window__uri">{win.uri}</span>
          </div>
          <div className="os-window__controls">
            <button
              type="button"
              className="os-window__btn"
              aria-label={`Minimize ${win.title}`}
              title="Minimize"
              onClick={handleAnimatedMinimize}
            >
              _
            </button>
            <button
              type="button"
              className="os-window__btn"
              aria-label={win.maximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
              title={win.maximized ? 'Restore' : 'Maximize'}
              onClick={() => onToggleMaximize(win.id)}
            >
              {win.maximized ? '][' : '[]'}
            </button>
            <button
              type="button"
              className="os-window__btn os-window__btn--close"
              aria-label={`Close ${win.title}`}
              title="Close"
              onClick={handleAnimatedClose}
            >
              x
            </button>
          </div>
        </header>

        <div className="os-window__body">{children}</div>
      </div>

      {RESIZE_DIRS.map((dir) => (
        <div
          key={dir}
          className={`os-window__resize os-window__resize--${dir}`}
          aria-hidden="true"
          onPointerDown={handleResizePointerDown(dir)}
        />
      ))}
    </section>
  );
}

