import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { computeHoldProgress } from '@/utils/instrumentMath';
import './DitherHoldButton.css';

interface DitherHoldButtonProps {
  label: string;
  holdingLabel?: string;
  armedLabel?: string;
  ariaLabel?: string;
  holdDurationMs?: number;
  disabled?: boolean;
  className?: string;
  onConfirm: () => void;
}

/**
 * Tactile dithered press-and-hold control for high-impact / destructive actions.
 * Pointer users hold for `holdDurationMs` (releasing early cancels with immediate feedback).
 * Keyboard and assistive-tech users can either hold Space/Enter or press twice cleanly to confirm.
 */
export function DitherHoldButton({
  label,
  holdingLabel = 'HOLDING...',
  armedLabel = 'CONFIRM?',
  ariaLabel,
  holdDurationMs = 650,
  disabled = false,
  className = '',
  onConfirm,
}: DitherHoldButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const firedRef = useRef<boolean>(false);
  const pointerDownRef = useRef<boolean>(false);
  const suppressNextClickRef = useRef<boolean>(false);
  const statusTimerRef = useRef<number>(0);
  const armTimerRef = useRef<number>(0);

  const [holding, setHolding] = useState(false);
  const [armed, setArmed] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  const clearProgress = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    btnRef.current?.style.setProperty('--hold-pct', '0%');
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
      if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
    };
  }, []);

  const flashCancelled = useCallback(() => {
    setCancelled(true);
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setCancelled(false), 900);
  }, []);

  const triggerConfirmed = useCallback(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    pointerDownRef.current = false;
    setHolding(false);
    setArmed(false);
    setCancelled(false);
    clearProgress();
    onConfirm();
  }, [clearProgress, onConfirm]);

  const startHold = useCallback(() => {
    if (disabled) return;
    firedRef.current = false;
    setCancelled(false);
    setHolding(true);
    startRef.current = performance.now();

    const step = (now: number) => {
      const ratio = computeHoldProgress(now - startRef.current, holdDurationMs);
      btnRef.current?.style.setProperty('--hold-pct', `${(ratio * 100).toFixed(1)}%`);
      if (ratio >= 1) {
        suppressNextClickRef.current = true;
        triggerConfirmed();
        return;
      }
      rafRef.current = window.requestAnimationFrame(step);
    };
    rafRef.current = window.requestAnimationFrame(step);
  }, [disabled, holdDurationMs, triggerConfirmed]);

  const cancelHold = useCallback(
    (wasShortRelease: boolean) => {
      if (!pointerDownRef.current && !holding) return;
      pointerDownRef.current = false;
      setHolding(false);
      clearProgress();
      if (wasShortRelease && !firedRef.current) {
        flashCancelled();
      }
    },
    [clearProgress, flashCancelled, holding],
  );

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || (e.button !== 0 && e.pointerType === 'mouse')) return;
    pointerDownRef.current = true;
    suppressNextClickRef.current = false;
    startHold();
  };

  const handlePointerUp = () => {
    if (!pointerDownRef.current) return;
    const elapsed = performance.now() - startRef.current;
    const shortRelease = elapsed >= 60 && elapsed < holdDurationMs && !firedRef.current;
    if (elapsed >= 60) {
      // Real pointer release shouldn't trigger keyboard double-press arming
      suppressNextClickRef.current = true;
    }
    cancelHold(shortRelease);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'Escape' && armed) {
      e.preventDefault();
      setArmed(false);
      flashCancelled();
    }
  };

  const handleClick = () => {
    if (disabled) return;
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (armed) {
      if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
      firedRef.current = false;
      triggerConfirmed();
      return;
    }
    setArmed(true);
    setCancelled(false);
    if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
    armTimerRef.current = window.setTimeout(() => setArmed(false), 3200);
  };

  const displayText = holding
    ? holdingLabel
    : armed
      ? armedLabel
      : cancelled
        ? 'ABORTED'
        : label;

  return (
    <button
      ref={btnRef}
      type="button"
      disabled={disabled}
      className={`app-btn dither-hold-btn ${holding ? 'dither-hold-btn--holding' : ''} ${
        armed ? 'dither-hold-btn--armed' : ''
      } ${cancelled ? 'dither-hold-btn--cancelled' : ''} ${className}`.trim()}
      aria-label={
        ariaLabel ??
        `${label} (hold pointer for ${(holdDurationMs / 1000).toFixed(1)}s, or press twice to confirm)`
      }
      aria-live="polite"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => cancelHold(true)}
      onPointerCancel={() => cancelHold(false)}
      onKeyDown={handleKeyDown}
      onBlur={() => {
        cancelHold(false);
        setArmed(false);
      }}
      onClick={handleClick}
    >
      <span className="dither-hold-btn__text">{displayText}</span>
      <span className="dither-hold-btn__bar" aria-hidden="true" />
    </button>
  );
}
