import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useAudio } from '@/state/audioContext';
import { computeSliderPercent } from '@/utils/instrumentMath';
import './AudioControls.css';

interface AudioControlsProps {
  compactClassName?: string;
}

/**
 * Compact persistent audio control popover for volume, mute, and ambient toggle.
 * Unlocks Web Audio cleanly on explicit toggle interaction.
 */
export function AudioControls({ compactClassName = 'dock-util-btn' }: AudioControlsProps) {
  const { engine, snapshot } = useAudio();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const { prefs, status, supported, scope } = snapshot;
  const label = !supported
    ? 'AUD:N/A'
    : prefs.muted
      ? 'AUD:MUTED'
      : status === 'running'
        ? 'AUD:ON'
        : 'AUD:IDLE';

  return (
    <div ref={wrapRef} className="audio-ctl">
      <button
        ref={triggerRef}
        type="button"
        className={compactClassName}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Audio controls"
        onClick={() => {
          void engine.unlockFromGesture();
          setOpen((v) => !v);
        }}
      >
        {label}
      </button>

      {open && (
        <div className="audio-ctl__popover" role="dialog" aria-label="Procedural audio settings">
          <div className="audio-ctl__head">
            <span className="app-badge app-badge--phosphor">
              AUDIO // {scope.toUpperCase()}
            </span>
            <span className="gb-muted" aria-live="polite">{status.toUpperCase()}</span>
          </div>

          <div className="audio-ctl__row">
            <button
              type="button"
              className={`app-btn notch-toggle ${prefs.muted ? 'app-btn--active' : ''}`}
              aria-pressed={prefs.muted}
              onClick={() => {
                void engine.unlockFromGesture();
                engine.toggleMute();
              }}
            >
              {prefs.muted ? 'UNMUTE' : 'MUTE'}
            </button>
            <button
              type="button"
              className={`app-btn notch-toggle ${prefs.ambientEnabled ? 'app-btn--active' : ''}`}
              aria-pressed={prefs.ambientEnabled}
              onClick={() => {
                void engine.unlockFromGesture();
                engine.toggleAmbient();
              }}
            >
              AMBIENT: {prefs.ambientEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <label className="audio-ctl__slider">
            <span>MASTER {Math.round(prefs.masterVolume * 100)}%</span>
            <input
              type="range"
              className="inst-range"
              style={{ '--slider-pct': computeSliderPercent(prefs.masterVolume, 0, 1) } as CSSProperties}
              min={0}
              max={1}
              step={0.05}
              aria-label="Master volume"
              aria-valuetext={`${Math.round(prefs.masterVolume * 100)} percent`}
              value={prefs.masterVolume}
              onChange={(e) => engine.updatePreferences({ masterVolume: Number(e.target.value) })}
            />
          </label>

          <label className="audio-ctl__slider">
            <span>AMBIENT {Math.round(prefs.ambientVolume * 100)}%</span>
            <input
              type="range"
              className="inst-range"
              style={{ '--slider-pct': computeSliderPercent(prefs.ambientVolume, 0, 1) } as CSSProperties}
              min={0}
              max={1}
              step={0.05}
              aria-label="Ambient volume"
              aria-valuetext={`${Math.round(prefs.ambientVolume * 100)} percent`}
              value={prefs.ambientVolume}
              onChange={(e) => engine.updatePreferences({ ambientVolume: Number(e.target.value) })}
            />
          </label>

          <label className="audio-ctl__slider">
            <span>EFFECTS {Math.round(prefs.effectsVolume * 100)}%</span>
            <input
              type="range"
              className="inst-range"
              style={{ '--slider-pct': computeSliderPercent(prefs.effectsVolume, 0, 1) } as CSSProperties}
              min={0}
              max={1}
              step={0.05}
              aria-label="Effects volume"
              aria-valuetext={`${Math.round(prefs.effectsVolume * 100)} percent`}
              value={prefs.effectsVolume}
              onChange={(e) => engine.updatePreferences({ effectsVolume: Number(e.target.value) })}
            />
          </label>

          <label className="audio-ctl__slider">
            <span>WORLD {Math.round(prefs.worldIntensity * 100)}%</span>
            <input
              type="range"
              className="inst-range"
              style={{ '--slider-pct': computeSliderPercent(prefs.worldIntensity, 0, 1) } as CSSProperties}
              min={0}
              max={1}
              step={0.05}
              aria-label="World audio intensity"
              aria-valuetext={`${Math.round(prefs.worldIntensity * 100)} percent`}
              value={prefs.worldIntensity}
              onChange={(e) => engine.updatePreferences({ worldIntensity: Number(e.target.value) })}
            />
          </label>
        </div>
      )}
    </div>
  );
}

