import { useEffect, useState } from 'react';
import { RadialGauge } from '@/components/RadialGauge';
import { useEffectsPreference } from '@/state/effectsPreference';
import './DesktopApps.css';

interface TelemetrySnapshot {
  coherence: number;
  bufferLoad: number;
  driftMs: number;
  phantomThreads: number;
  history: number[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function nextTelemetry(prev: TelemetrySnapshot): TelemetrySnapshot {
  const coherence = clamp(Math.round(prev.coherence + (Math.random() - 0.52) * 8), 38, 96);
  const bufferLoad = clamp(Math.round(prev.bufferLoad + (Math.random() - 0.48) * 10), 18, 92);
  const driftMs = Number(clamp(prev.driftMs + (Math.random() - 0.48) * 9, 4, 88).toFixed(1));
  const phantomThreads = clamp(prev.phantomThreads + Math.round((Math.random() - 0.5) * 2), 2, 19);
  const history = [...prev.history.slice(1), coherence];
  return { coherence, bufferLoad, driftMs, phantomThreads, history };
}

export function SystemMonitorApp() {
  const { reducedFx } = useEffectsPreference();
  const [paused, setPaused] = useState(false);
  const [sample, setSample] = useState<TelemetrySnapshot>({
    coherence: 74,
    bufferLoad: 46,
    driftMs: 19.4,
    phantomThreads: 7,
    history: [72, 76, 68, 74, 79, 71, 65, 73, 75, 70, 74, 74],
  });

  useEffect(() => {
    if (paused || reducedFx) return;
    const id = window.setInterval(() => {
      setSample((prev) => nextTelemetry(prev));
    }, 1500);
    return () => window.clearInterval(id);
  }, [paused, reducedFx]);

  const points = sample.history
    .map((val, idx) => {
      const x = (idx / Math.max(sample.history.length - 1, 1)) * 280;
      const y = 50 - ((val - 30) / 70) * 44;
      return `${x.toFixed(1)},${clamp(y, 3, 49).toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="app-pane">
      <div className="app-toolbar">
        <span className="app-badge app-badge--warn">FICTIONAL PROTOCOL TELEMETRY</span>
        <div className="app-toolbar__group">
          <button
            type="button"
            className={`app-btn notch-toggle ${paused ? 'app-btn--active' : ''}`}
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? 'RESUME' : 'FREEZE'}
          </button>
          <button type="button" className="app-btn" onClick={() => setSample((p) => nextTelemetry(p))}>
            POLL NOW
          </button>
        </div>
      </div>

      <div className="mon-gauges">
        <RadialGauge
          label="SIGNAL COHERENCE"
          value={sample.coherence}
          min={0}
          max={100}
          unit="%"
          tone={sample.coherence < 55 ? 'warn' : 'phosphor'}
          ariaLabel="Fictional signal coherence"
        />
        <RadialGauge
          label="PHOSPHOR BUFFER"
          value={sample.bufferLoad}
          min={0}
          max={100}
          unit="%"
          tone={sample.bufferLoad > 78 ? 'warn' : 'phosphor'}
          ariaLabel="Fictional phosphor buffer load"
        />
      </div>

      <div className="mon-grid">
        <div className="mon-cell">
          <span className="mon-cell__label">SIGNAL COHERENCE</span>
          <strong className="mon-cell__value">{sample.coherence}%</strong>
          <div className="mon-bar">
            <div
              className={`mon-bar__fill ${sample.coherence < 55 ? 'mon-bar__fill--warn' : ''}`}
              style={{ width: `${sample.coherence}%` }}
            />
          </div>
        </div>

        <div className="mon-cell">
          <span className="mon-cell__label">PHOSPHOR BUFFER</span>
          <strong className="mon-cell__value">{sample.bufferLoad}%</strong>
          <div className="mon-bar">
            <div
              className={`mon-bar__fill ${sample.bufferLoad > 78 ? 'mon-bar__fill--warn' : ''}`}
              style={{ width: `${sample.bufferLoad}%` }}
            />
          </div>
        </div>

        <div className="mon-cell">
          <span className="mon-cell__label">CARRIER DRIFT</span>
          <strong className="mon-cell__value">+{sample.driftMs} ms</strong>
        </div>

        <div className="mon-cell">
          <span className="mon-cell__label">PHANTOM THREADS</span>
          <strong className="mon-cell__value">{sample.phantomThreads} ACTIVE</strong>
        </div>
      </div>

      <div className="mon-wave" aria-hidden="true">
        <svg viewBox="0 0 280 54" preserveAspectRatio="none">
          <polyline fill="none" stroke="rgba(71, 230, 139, 0.85)" strokeWidth="1.5" points={points} />
        </svg>
      </div>
    </div>
  );
}

