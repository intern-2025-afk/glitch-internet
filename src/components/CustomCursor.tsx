import { useEffect, useRef, useState } from 'react';
import { useEffectsPreference } from '@/state/effectsPreference';
import './CustomCursor.css';

type CursorVariant = 'default' | 'interactive' | 'wordmark';

/**
 * LERP-smoothed desktop custom cursor.
 * Automatically disabled on touch / coarse-pointer devices and when reducedFx is active.
 */
export function CustomCursor() {
  const { reducedFx } = useEffectsPreference();
  const [finePointer, setFinePointer] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  });

  const cursorRef = useRef<HTMLDivElement | null>(null);
  const variantRef = useRef<CursorVariant>('default');
  const visibleRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: fine) and (hover: hover)');
    const onChange = (e: MediaQueryListEvent) => setFinePointer(e.matches);
    setFinePointer(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const enabled = finePointer && !reducedFx;

  useEffect(() => {
    if (!enabled) {
      document.body.classList.remove('has-glitch-cursor');
      return;
    }

    const el = cursorRef.current;
    if (!el) return;

    document.body.classList.add('has-glitch-cursor');

    const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const pos = { x: mouse.x, y: mouse.y };
    let rafId = 0;
    let running = false;

    const applyVariant = (next: CursorVariant) => {
      if (variantRef.current === next) return;
      variantRef.current = next;
      el.classList.toggle('glitch-cursor--interactive', next === 'interactive');
      el.classList.toggle('glitch-cursor--wordmark', next === 'wordmark');
    };

    const setVisible = (visible: boolean) => {
      if (visibleRef.current === visible) return;
      visibleRef.current = visible;
      el.classList.toggle('glitch-cursor--visible', visible);
    };

    const stopLoop = () => {
      if (!running) return;
      running = false;
      cancelAnimationFrame(rafId);
    };

    const startLoop = () => {
      if (running || document.hidden) return;
      running = true;
      rafId = requestAnimationFrame(tick);
    };

    const onMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      setVisible(true);
      startLoop();
    };

    const onMouseLeave = () => {
      setVisible(false);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (visibleRef.current) {
        startLoop();
      }
    };

    const onPointerOver = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const marked = target.closest('[data-cursor], button, a') as HTMLElement | null;
      if (!marked) {
        applyVariant('default');
        return;
      }
      const kind = marked.getAttribute('data-cursor');
      if (kind === 'wordmark') {
        applyVariant('wordmark');
      } else {
        applyVariant('interactive');
      }
    };

    const tick = () => {
      if (!running || document.hidden) {
        running = false;
        return;
      }
      const dx = mouse.x - pos.x;
      const dy = mouse.y - pos.y;
      if (Math.abs(dx) < 0.08 && Math.abs(dy) < 0.08) {
        pos.x = mouse.x;
        pos.y = mouse.y;
        el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`;
        running = false;
        return;
      }
      const lerp = 0.16;
      pos.x += dx * lerp;
      pos.y += dy * lerp;
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`;
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopLoop();
      document.body.classList.remove('has-glitch-cursor');
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled]);

  if (!enabled) return null;

  return <div ref={cursorRef} className="glitch-cursor" aria-hidden="true" />;
}

