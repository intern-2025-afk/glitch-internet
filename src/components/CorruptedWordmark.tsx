import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import gsap from 'gsap';
import { useEffectsPreference } from '@/state/effectsPreference';
import './CorruptedWordmark.css';

const BASE_TEXT = 'GLITCH://INTERNET';
const CORRUPT_GLYPHS = ['█', '▓', '░', '/', ':', '0', '1', '#', '§', '×'];

function corruptString(source: string, count: number): string {
  const chars = source.split('');
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * chars.length);
    if (chars[idx] === ':' || chars[idx] === '/') continue;
    chars[idx] = CORRUPT_GLYPHS[Math.floor(Math.random() * CORRUPT_GLYPHS.length)] ?? '#';
  }
  return chars.join('');
}

interface CorruptedWordmarkProps {
  onDistort?: () => void;
}

/**
 * Enormous experimental GLITCH://INTERNET wordmark with RGB chromatic separation,
 * occasional controlled character corruption, and pointer-reactive distortion.
 */
export function CorruptedWordmark({ onDistort }: CorruptedWordmarkProps) {
  const { reducedFx } = useEffectsPreference();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [displayText, setDisplayText] = useState(BASE_TEXT);
  const [isCorrupting, setIsCorrupting] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [flicker, setFlicker] = useState(false);
  const restoreTimerRef = useRef<number | null>(null);

  const triggerCorruption = useCallback(
    (glyphCount = 2, durationMs = 160) => {
      if (reducedFx) return;
      if (restoreTimerRef.current !== null) {
        window.clearTimeout(restoreTimerRef.current);
      }
      setIsCorrupting(true);
      setDisplayText(corruptString(BASE_TEXT, glyphCount));
      restoreTimerRef.current = window.setTimeout(() => {
        setDisplayText(BASE_TEXT);
        setIsCorrupting(false);
      }, durationMs);
    },
    [reducedFx],
  );

  useEffect(() => {
    if (reducedFx) {
      setDisplayText(BASE_TEXT);
      setIsCorrupting(false);
      setFlicker(false);
      return;
    }

    let timeoutId = 0;
    const schedule = () => {
      const delay = 3800 + Math.random() * 4400;
      timeoutId = window.setTimeout(() => {
        triggerCorruption(Math.random() < 0.4 ? 3 : 2, 130 + Math.random() * 90);
        if (Math.random() < 0.45) {
          setFlicker(true);
          window.setTimeout(() => setFlicker(false), 110);
        }
        schedule();
      }, delay);
    };
    schedule();

    return () => {
      window.clearTimeout(timeoutId);
      if (restoreTimerRef.current !== null) {
        window.clearTimeout(restoreTimerRef.current);
      }
    };
  }, [reducedFx, triggerCorruption]);

  const handlePointerEnter = () => {
    setIsHovered(true);
    if (!reducedFx) {
      triggerCorruption(3, 180);
      onDistort?.();
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reducedFx || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
    const relY = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
    wrapRef.current.style.setProperty('--wm-shift-x', `${(relX * 14).toFixed(2)}px`);
    wrapRef.current.style.setProperty('--wm-shift-y', `${(relY * 5).toFixed(2)}px`);
    wrapRef.current.style.setProperty('--wm-skew', `${(relX * -4).toFixed(2)}deg`);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    if (!wrapRef.current) return;
    wrapRef.current.style.setProperty('--wm-shift-x', '0px');
    wrapRef.current.style.setProperty('--wm-shift-y', '0px');
    wrapRef.current.style.setProperty('--wm-skew', '0deg');
  };

  const prefix = displayText.slice(0, 9); // "GLITCH://"
  const suffix = displayText.slice(9); // "INTERNET"

  // Character-level kinetic GSAP decode entrance (respects reducedFx & OS reduced-motion)
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || reducedFx) return;
    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (osReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.wm-char', {
        y: 16,
        opacity: 0,
        duration: 0.56,
        stagger: 0.024,
        ease: 'power4.out',
        clearProps: 'transform,opacity',
      });
    }, wrap);
    return () => ctx.revert();
  }, [reducedFx]);

  const wrapClass = [
    'wordmark-wrap',
    isHovered && 'wordmark-wrap--hovered',
    isCorrupting && 'wordmark-wrap--corrupting',
    flicker && 'wordmark-wrap--flicker',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={wrapRef}
      className={wrapClass}
      data-cursor="wordmark"
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <h1 className="wordmark" aria-label="GLITCH://INTERNET">
        <span className="wordmark__main" aria-hidden="true">
          <span className="wordmark__protocol">
            {prefix.split('').map((ch, idx) => (
              <span key={idx} className="wm-char">
                {ch}
              </span>
            ))}
          </span>
          <wbr />
          <span className="wordmark__suffix">
            {suffix.split('').map((ch, idx) => (
              <span key={idx} className="wm-char">
                {ch}
              </span>
            ))}
          </span>
        </span>
        <span className="wordmark__layer wordmark__layer--cyan" aria-hidden="true">
          <span className="wordmark__protocol">{prefix}</span>
          <wbr />
          <span className="wordmark__suffix">{suffix}</span>
        </span>
        <span className="wordmark__layer wordmark__layer--red" aria-hidden="true">
          <span className="wordmark__protocol">{prefix}</span>
          <wbr />
          <span className="wordmark__suffix">{suffix}</span>
        </span>
      </h1>
    </div>
  );
}

