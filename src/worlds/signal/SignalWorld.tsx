import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { RadialGauge } from '@/components/RadialGauge';
import type { DiscoveryEngine } from '@/engines/DiscoveryEngine';
import { useAudio } from '@/state/audioContext';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import { useNarrative } from '@/state/narrativeContext';
import { computeSliderPercent } from '@/utils/instrumentMath';
import { computeSignalStrength, getSignalTransmissions, type SignalTransmission } from './signalData';
import './SignalWorld.css';

interface SignalWorldProps {
  uri: string;
  onNavigate: (uri: string) => void;
  discovery: DiscoveryEngine;
}

export function SignalWorld({ uri, onNavigate, discovery }: SignalWorldProps) {
  const { reducedFx } = useEffectsPreference();
  const { signalAnomaly } = useEvents();
  const { snapshot: narrative } = useNarrative();
  const { engine: audio } = useAudio();
  const transmissions = useMemo(
    () => getSignalTransmissions(narrative.unlockedRewards),
    [narrative.unlockedRewards],
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [freq, setFreq] = useState<number>(3.14);
  const [decodedIds, setDecodedIds] = useState<string[]>(() =>
    transmissions.filter((t) => discovery.hasDiscovered(`signal:${t.id}`)).map((t) => t.id),
  );

  const { strength, nearest, locked } = computeSignalStrength(freq, transmissions);
  const strengthRef = useRef(strength);
  strengthRef.current = strength;
  const prevLockedRef = useRef(false);
  const freqRef = useRef<HTMLSpanElement | null>(null);
  const sigVisualRef = useRef({ s: strength / 100, c: 0 });

  // Upgrade 5: Smooth carrier-lock readout coupling (ref + CSS vars, zero React state churn)
  useEffect(() => {
    const el = freqRef.current;
    if (!el) return;

    const targetStrength = Math.max(0, Math.min(1, strength / 100));
    const targetChroma = locked
      ? 0.14
      : strength > 20
        ? Math.min(0.85, (strength / 100) * 0.85)
        : 0.08;

    const isReduced =
      document.documentElement.dataset.fxMode === 'reduced' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (isReduced) {
      sigVisualRef.current.s = targetStrength;
      sigVisualRef.current.c = 0;
      el.style.setProperty('--sig-strength', targetStrength.toFixed(3));
      el.style.setProperty('--sig-chroma', '0');
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const applyVars = (s: number, c: number) => {
      el.style.setProperty('--sig-strength', s.toFixed(3));
      el.style.setProperty('--sig-chroma', c.toFixed(3));
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const alpha = 1 - Math.exp(-dt * 12);

      const cur = sigVisualRef.current;
      cur.s += (targetStrength - cur.s) * alpha;
      cur.c += (targetChroma - cur.c) * alpha;

      const settled =
        Math.abs(targetStrength - cur.s) < 0.002 &&
        Math.abs(targetChroma - cur.c) < 0.002;

      if (settled) {
        cur.s = targetStrength;
        cur.c = targetChroma;
        applyVars(cur.s, cur.c);
        rafId = 0;
        return;
      }

      applyVars(cur.s, cur.c);
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (!document.hidden && rafId === 0) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [strength, locked]);

  // Live procedural carrier audio synchronized with Signal frequency tuner
  useEffect(() => {
    if (uri === 'signal://port-00') {
      audio.setSignalTuner({ active: false, freqMhz: freq, strength: 0, locked: false });
      return;
    }
    audio.setSignalTuner({ active: true, freqMhz: freq, strength, locked });
    if (locked && !prevLockedRef.current) {
      audio.playSfx('signal-lock');
    }
    prevLockedRef.current = locked;
  }, [audio, uri, freq, strength, locked]);

  useEffect(() => {
    return () => {
      audio.setSignalTuner({ active: false, freqMhz: 0, strength: 0, locked: false });
    };
  }, [audio]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(canvas.clientWidth, 1);
      const h = Math.max(canvas.clientHeight, 1);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const drawWave = (phase: number) => {
      const w = canvas.clientWidth || 300;
      const h = canvas.clientHeight || 112;
      const s = strengthRef.current / 100;
      const isLocked = s >= 0.85;

      ctx.clearRect(0, 0, w, h);

      // Calibration graticule
      ctx.strokeStyle = 'rgba(216, 221, 217, 0.065)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      for (let gx = w * 0.125; gx < w; gx += w * 0.125) {
        ctx.moveTo(Math.round(gx) + 0.5, 8);
        ctx.lineTo(Math.round(gx) + 0.5, h - 8);
      }
      ctx.stroke();

      // Subtle vertical carrier spectrum ticks
      const barCount = 32;
      const stepX = w / barCount;
      ctx.fillStyle = isLocked ? 'rgba(71, 230, 139, 0.18)' : 'rgba(164, 173, 167, 0.1)';
      for (let i = 0; i < barCount; i++) {
        const amp = Math.abs(Math.sin(phase * 0.7 + i * 0.55)) * (8 + s * 22);
        ctx.fillRect(i * stepX + stepX * 0.3, h / 2 - amp / 2, Math.max(2, stepX * 0.35), amp);
      }

      // Secondary ghost harmonic trace
      ctx.strokeStyle = isLocked ? 'rgba(89, 216, 230, 0.32)' : 'rgba(164, 173, 167, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const norm = x / w;
        const y =
          h / 2 +
          Math.sin(norm * 14 - phase * 0.75) * (6 + s * 18) +
          Math.cos(norm * 32 + phase * 1.4) * (1 - s) * 6;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Primary carrier waveform + lock bloom
      ctx.save();
      ctx.strokeStyle = isLocked ? '#47e68b' : '#a4ada7';
      ctx.lineWidth = isLocked ? 2 : 1.5;
      if (isLocked) {
        ctx.shadowColor = 'rgba(71, 230, 139, 0.55)';
        ctx.shadowBlur = 10;
      }
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const norm = x / w;
        const carrier = Math.sin(norm * 26 + phase) * (10 + s * 28);
        const noise = (1 - s) * (Math.sin(x * 0.7 + phase * 4) * 14);
        const y = h / 2 + carrier + noise;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      resize();
      if (reducedFx) drawWave(0);
    }) : null;
    ro?.observe(canvas);

    if (reducedFx) {
      drawWave(0);
      return () => {
        ro?.disconnect();
      };
    }

    let rafId = 0;
    let running = false;
    const tick = (now: number) => {
      if (!running || document.hidden) {
        running = false;
        return;
      }
      drawWave(now * 0.005);
      rafId = requestAnimationFrame(tick);
    };
    const startLoop = () => {
      if (running || document.hidden) return;
      running = true;
      rafId = requestAnimationFrame(tick);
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

    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();

    return () => {
      stopLoop();
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [reducedFx]);

  if (uri === 'signal://port-00') {
    return (
      <article className="gb-page">
        <p className="gb-page__eyebrow">SIGNAL://PORT-00 // CARRIER ORIGIN</p>
        <h2 className="gb-page__title">PORT 00 TRANSMISSION LOCK</h2>
        <p className="gb-page__copy">
          Sub-surface beacon operating continuously at 03.14 MHz. All seven protocol clocks derive
          their drift offset from this carrier.
        </p>
        <div className="gb-page__actions">
          <button type="button" className="app-btn app-btn--active" onClick={() => onNavigate('signal://')}>
            OPEN RECEIVER
          </button>
          <button type="button" className="app-btn" onClick={() => onNavigate('glitch://home')}>
            GLITCH://HOME
          </button>
        </div>
      </article>
    );
  }

  const stepFreq = (delta: number) => {
    audio.playSfx('signal-tune');
    setFreq((prev) => Number(Math.min(99.99, Math.max(0, prev + delta)).toFixed(2)));
  };

  const handleDecode = (tx: SignalTransmission) => {
    audio.playSfx('transmission');
    if (!decodedIds.includes(tx.id)) {
      setDecodedIds((prev) => [...prev, tx.id]);
    }
    discovery.markDiscovered({
      id: `signal:${tx.id}`,
      uri: tx.linkedUri ?? 'signal://',
      depth: 2,
    });
  };

  return (
    <div className="signal-world">
      <div className="gb-page">
        <p className="gb-page__eyebrow">SIGNAL:// — FREQUENCY RECEIVER ({decodedIds.length}/{transmissions.length} DECODED)</p>
        {signalAnomaly && (
          <div className="app-toolbar">
            <span className="app-badge app-badge--warn">
              ANOMALY [{signalAnomaly.freqMhz.toFixed(2)} MHz] // {signalAnomaly.callsign}: {signalAnomaly.fragment}
            </span>
            <button
              type="button"
              className="app-btn"
              onClick={() => setFreq(signalAnomaly.freqMhz)}
            >
              TUNE {signalAnomaly.freqMhz.toFixed(2)}
            </button>
          </div>
        )}
      </div>

      <div className="signal-scope" aria-hidden="true">
        <canvas ref={canvasRef} />
      </div>

      <div className="signal-tuner">
        <div className="signal-tuner__readout">
          <div className="signal-tuner__meta">
            <span
              ref={freqRef}
              className="signal-freq"
              data-locked={locked ? 'true' : 'false'}
            >
              {freq.toFixed(2)} MHz
            </span>
            <span
              className={`app-badge ${locked ? 'app-badge--phosphor' : 'app-badge--warn'}`}
              role="status"
              aria-live="polite"
            >
              STRENGTH: {strength}% {locked ? '// CARRIER LOCK' : '// SCANNING'}
            </span>
          </div>

          <RadialGauge
            compact
            label="CARRIER"
            value={strength}
            min={0}
            max={100}
            unit="%"
            tone={locked ? 'phosphor' : 'warn'}
            ariaLabel="Carrier strength meter"
          />
        </div>

        <input
          type="range"
          min={0}
          max={99.99}
          step={0.01}
          value={freq}
          style={{ '--slider-pct': computeSliderPercent(freq, 0, 99.99) } as CSSProperties}
          aria-label="Frequency tuner in MHz"
          aria-valuetext={`${freq.toFixed(2)} megahertz, signal strength ${strength} percent${locked ? ', carrier locked' : ''}`}
          className="signal-slider inst-range"
          onChange={(e) => setFreq(Number(e.target.value))}
        />

        <div className="app-toolbar">
          <div className="app-toolbar__group" role="group" aria-label="Frequency step controls">
            <button type="button" className="hw-keycap" onClick={() => stepFreq(-1)}>
              -1.00
            </button>
            <button type="button" className="hw-keycap" onClick={() => stepFreq(-0.1)}>
              -0.10
            </button>
            <button type="button" className="hw-keycap" onClick={() => stepFreq(0.1)}>
              +0.10
            </button>
            <button type="button" className="hw-keycap" onClick={() => stepFreq(1)}>
              +1.00
            </button>
          </div>

          <button
            type="button"
            className={`hw-keycap ${locked ? 'hw-keycap--active' : ''}`}
            disabled={!locked}
            onClick={() => handleDecode(nearest)}
          >
            {locked ? `DECODE ${nearest.callsign}` : 'TUNE NEAR CARRIER (>=85%)'}
          </button>
        </div>

        <div className="app-toolbar__group" role="group" aria-label="Band frequency presets">
          <span className="gb-muted">BAND PRESETS:</span>
          {transmissions.slice(0, 3).map((tx) => {
            const presetActive = Math.abs(freq - tx.freqMhz) < 0.01;
            return (
              <button
                key={tx.id}
                type="button"
                className={`hw-keycap ${presetActive ? 'hw-keycap--active' : ''}`}
                aria-pressed={presetActive}
                onClick={() => {
                  audio.playSfx('signal-tune');
                  setFreq(tx.freqMhz);
                }}
              >
                {tx.freqMhz.toFixed(2)}
              </button>
            );
          })}
        </div>
      </div>

      <section className="signal-discoveries" aria-label="Decoded transmissions">
        {transmissions.map((tx) => {
          const isDecoded = decodedIds.includes(tx.id);
          return (
            <div
              key={tx.id}
              className={`signal-card ${isDecoded ? 'signal-card--locked' : ''}`}
            >
              <span className={`app-badge ${isDecoded ? 'app-badge--phosphor' : ''}`}>
                {isDecoded ? `${tx.freqMhz.toFixed(2)} MHz // ${tx.callsign}` : `${tx.classification} // UNDECODED`}
              </span>
              <p className="gb-muted">
                {isDecoded
                  ? tx.decodedFragment
                  : `Carrier anomaly near ${Math.floor(tx.freqMhz)} MHz. Tune receiver to decode.`}
              </p>
              {isDecoded && tx.linkedUri && (
                <div>
                  <button
                    type="button"
                    className="app-btn"
                    onClick={() => onNavigate(tx.linkedUri!)}
                  >
                    OPEN {tx.linkedUri}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

