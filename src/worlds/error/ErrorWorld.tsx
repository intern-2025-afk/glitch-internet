import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import type { DiscoveryEngine } from '@/engines/DiscoveryEngine';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import './ErrorWorld.css';

interface ErrorWorldProps {
  uri: string;
  onNavigate: (uri: string) => void;
  discovery: DiscoveryEngine;
}

interface ErrorStateSpec {
  id: string;
  theme: 'red' | 'amber' | 'phosphor' | 'panic';
  code: string;
  title: string;
  messages: readonly string[];
  stack: string;
  nextUri: string;
  corruptedLinkLabel: string;
}

const ERROR_STATES: Record<string, ErrorStateSpec> = {
  'error://': {
    id: 'err-root',
    theme: 'red',
    code: 'FAULT 0x00 // ENTRY_CORRUPTED',
    title: 'UNHANDLED PROTOCOL EXCEPTION',
    messages: [
      'Error handler encountered a secondary error while rendering error://.',
      'Pointer 0x004F drifted outside sector boundary.',
      'Do not retry port 00 without stabilizing header checksum.',
    ],
    stack:
      'at resolveHeader (port00.sys:14)\nat fallbackRoute (ghost_router.c:97)\nat [UNALLOCATED_FRAME]',
    nextUri: 'error://stack-overflow',
    corruptedLinkLabel: 'RECOVER -> error://stack-overflow',
  },
  'error://stack-overflow': {
    id: 'err-stack',
    theme: 'amber',
    code: 'FAULT 0x19 // RECURSIVE_REDIRECT',
    title: 'CALL STACK EXHAUSTED',
    messages: [
      'Redirect depth exceeded 255 hops inside lost://.',
      'Circular reference pinned between 1997-11-04 and present timestamp.',
    ],
    stack: 'lost:// -> mirror-07 -> lost:// -> mirror-07 -> [ABORTED]',
    nextUri: 'error://checksum-rot',
    corruptedLinkLabel: 'INSPECT -> error://checksum-rot',
  },
  'error://checksum-rot': {
    id: 'err-checksum',
    theme: 'phosphor',
    code: 'FAULT 0xC4 // BIT_DECAY',
    title: 'CHECKSUM ROT DETECTED',
    messages: [
      'Six header bytes decayed into ASCII fragment: 47 4C 49 54 43 48.',
      'Parity bit flipped cleanly inside sector 04.',
    ],
    stack: 'expected: 0xFFFF | actual: 0x474C | drift: +19ms',
    nextUri: 'error://ghost-header',
    corruptedLinkLabel: 'TRACE -> error://ghost-header',
  },
  'error://ghost-header': {
    id: 'err-ghost',
    theme: 'red',
    code: 'FAULT 0x77 // UNTRUSTED_ORIGIN',
    title: 'GHOST RESPONSE HEADER',
    messages: [
      'Received HTTP-0.9 payload over non-TCP carrier.',
      'Origin claims to be glitch://sector-04/vault.',
    ],
    stack: 'X-Glitch-Origin: port-00\nX-Timestamp: 1997-11-04T03:14:09Z',
    nextUri: 'error://kernel-panic',
    corruptedLinkLabel: 'ESCALATE -> error://kernel-panic',
  },
  'error://kernel-panic': {
    id: 'err-panic',
    theme: 'panic',
    code: 'PANIC 0xFF // SUB-SURFACE LEAK',
    title: 'KERNEL PANIC: CARRIER BLEED',
    messages: [
      'Memory isolation breached. Sub-surface beacon 03.14 MHz leaking into buffer.',
      'Hidden exit vector exposed: signal://port-00.',
    ],
    stack: '0x0000: PORT_00_ACTIVE\n0x0004: ROUTE_LEAK -> signal://port-00',
    nextUri: 'signal://port-00',
    corruptedLinkLabel: 'ESCAPE -> signal://port-00',
  },
};

export function ErrorWorld({ uri, onNavigate, discovery }: ErrorWorldProps) {
  const { reducedFx } = useEffectsPreference();
  const { worldAnomaly } = useEvents();
  const faultRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const [msgIdx, setMsgIdx] = useState(0);
  const [repairLog, setRepairLog] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);

  const spec = ERROR_STATES[uri] ?? {
    ...ERROR_STATES['error://']!,
    code: `FAULT // ${uri.toUpperCase()}`,
    title: `UNEXPECTED EXCEPTION AT ${uri}`,
  };

  useEffect(() => {
    setMsgIdx(0);
    setRepairLog(null);
    if (uri === 'error://kernel-panic') {
      discovery.markDiscovered({ id: 'error:panic', uri, depth: 2 });
    }
  }, [uri, discovery]);

  useEffect(() => {
    const titleEl = titleRef.current;
    if (!titleEl) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: '(prefers-reduced-motion: reduce)',
          allowMotion: '(prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const { reduceMotion } = context.conditions as { reduceMotion: boolean };
          if (reduceMotion || reducedFx) {
            gsap.set('.error-fall-char', { clearProps: 'transform,opacity' });
            return;
          }
          gsap.fromTo(
            '.error-fall-char',
            {
              y: (idx: number) => ((idx % 3) - 1) * 9 - 5,
              opacity: 0.14,
            },
            {
              y: 0,
              opacity: 1,
              duration: 0.26,
              stagger: { each: 0.011, from: 'random' },
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            },
          );
        },
      );
    }, titleEl);

    return () => ctx.revert();
  }, [uri, reducedFx]);

  useEffect(() => {
    if (reducedFx || !faultRef.current) return;
    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (osReduced) return;

    const tween = gsap.fromTo(
      faultRef.current,
      { x: -3, opacity: 0.78 },
      { x: 0, opacity: 1, duration: 0.22, ease: 'power3.out', clearProps: 'transform,opacity' },
    );
    return () => {
      tween.kill();
    };
  }, [uri, attempts, reducedFx]);

  useEffect(() => {
    if (reducedFx) return;
    const id = window.setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % spec.messages.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [reducedFx, spec.messages.length]);

  const handleRepairAttempt = () => {
    const nextCount = attempts + 1;
    setAttempts(nextCount);
    if (nextCount % 3 === 0) {
      setRepairLog('RECOVERY BACKFIRED: Forced jump to hidden fault error://kernel-panic.');
      discovery.markDiscovered({ id: 'error:repair-jump', uri: 'error://kernel-panic', depth: 2 });
      window.setTimeout(() => onNavigate('error://kernel-panic'), reducedFx ? 0 : 280);
      return;
    }
    setMsgIdx((prev) => (prev + 1) % spec.messages.length);
    setRepairLog(
      nextCount === 1
        ? 'REPAIR ATTEMPT #1 FAILED: Sector checksum shifted, try flushing header again.'
        : 'REPAIR ATTEMPT #2 PARTIAL: One more attempt will overflow the fault register.',
    );
  };

  const themeClass =
    spec.theme === 'amber'
      ? 'error-world--amber'
      : spec.theme === 'phosphor'
        ? 'error-world--phosphor'
        : spec.theme === 'panic'
          ? 'error-world--panic'
          : '';

  return (
    <div ref={faultRef} className={`error-world ${themeClass}`}>
      <div className="app-toolbar">
        <span className="app-badge app-badge--error">{spec.code}</span>
        <button
          type="button"
          className="error-glyph-btn"
          onClick={() => onNavigate('error://kernel-panic')}
        >
          0xFF // CLICKABLE ANOMALY
        </button>
      </div>

      <h2 ref={titleRef} className="gb-page__title error-fall-title" aria-label={spec.title}>
        {spec.title.split(' ').map((word, wIdx, arr) => (
          <span key={`${uri}-${wIdx}-${word}`} className="error-fall-word" aria-hidden="true">
            {Array.from(word).map((ch, cIdx) => (
              <span key={cIdx} className="error-fall-char">
                {ch}
              </span>
            ))}
            {wIdx < arr.length - 1 ? ' ' : ''}
          </span>
        ))}
      </h2>
      <p className="gb-page__copy">{spec.messages[msgIdx] ?? spec.messages[0]}</p>

      <pre className="error-stack">{spec.stack}</pre>

      {worldAnomaly?.world === 'error' && (
        <button
          type="button"
          className="app-btn app-btn--active"
          onClick={() => onNavigate('signal://port-00')}
        >
          {worldAnomaly.message} -&gt; signal://port-00
        </button>
      )}

      {repairLog && (
        <div className="app-badge app-badge--warn" role="status">
          {repairLog}
        </div>
      )}

      <div className="gb-page__actions">
        <button type="button" className="app-btn app-btn--active" onClick={handleRepairAttempt}>
          ATTEMPT SECTOR REPAIR ({attempts})
        </button>
        <button type="button" className="app-btn" onClick={() => onNavigate(spec.nextUri)}>
          {spec.corruptedLinkLabel}
        </button>
        <button type="button" className="app-btn" onClick={() => onNavigate('glitch://home')}>
          ABORT -&gt; glitch://home
        </button>
      </div>
    </div>
  );
}

