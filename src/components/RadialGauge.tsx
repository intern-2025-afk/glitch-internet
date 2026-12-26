import { normalizeGaugeValue } from '@/utils/instrumentMath';
import './RadialGauge.css';

export type RadialGaugeTone = 'phosphor' | 'warn' | 'red';

interface RadialGaugeProps {
  label: string;
  value: number | null | undefined;
  min?: number;
  max?: number;
  unit?: string;
  decimals?: number;
  tone?: RadialGaugeTone;
  ariaLabel?: string;
  compact?: boolean;
}

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const ARC_SPAN_DEG = 240;
const ARC_LEN = (ARC_SPAN_DEG / 360) * CIRCUMFERENCE;

/**
 * Calibrated 240-degree SVG radial telemetry instrument for analog-damaged digital readouts.
 */
export function RadialGauge({
  label,
  value,
  min = 0,
  max = 100,
  unit = '',
  decimals = 0,
  tone = 'phosphor',
  ariaLabel,
  compact = false,
}: RadialGaugeProps) {
  const norm = normalizeGaugeValue(value, min, max, decimals);
  const dashOffset = ARC_LEN * (1 - norm.ratio);
  const needleAngle = -210 + norm.ratio * ARC_SPAN_DEG;
  const valueText = norm.valid ? `${norm.display}${unit}` : 'UNAVAILABLE';

  return (
    <div
      className={`radial-gauge radial-gauge--${tone} ${compact ? 'radial-gauge--compact' : ''}`}
      role="meter"
      aria-label={ariaLabel ?? label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={norm.valid ? norm.clamped : undefined}
      aria-valuetext={valueText}
    >
      <svg className="radial-gauge__svg" viewBox="0 0 120 104" aria-hidden="true">
        {/* Outer fine calibration ticks */}
        <circle
          className="radial-gauge__ticks"
          cx="60"
          cy="56"
          r={RADIUS + 7}
          fill="none"
          strokeDasharray="1.25 6.4"
        />

        {/* Track arc spanning 240deg (-210deg to +30deg) */}
        <circle
          className="radial-gauge__track"
          cx="60"
          cy="56"
          r={RADIUS}
          fill="none"
          strokeDasharray={`${ARC_LEN.toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`}
          transform="rotate(150 60 56)"
        />

        {/* Value arc */}
        <circle
          className="radial-gauge__arc"
          cx="60"
          cy="56"
          r={RADIUS}
          fill="none"
          strokeDasharray={`${ARC_LEN.toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`}
          strokeDashoffset={dashOffset.toFixed(2)}
          transform="rotate(150 60 56)"
        />

        {/* Calibrated tip reticle */}
        {norm.valid && (
          <g className="radial-gauge__needle" transform={`rotate(${needleAngle.toFixed(1)} 60 56)`}>
            <line x1="94" y1="56" x2="103" y2="56" className="radial-gauge__pointer" />
          </g>
        )}

        {/* Center digital readout */}
        <text x="60" y="55" textAnchor="middle" className="radial-gauge__num">
          {norm.display}
        </text>
        {unit && (
          <text x="60" y="69" textAnchor="middle" className="radial-gauge__unit">
            {unit.trim()}
          </text>
        )}

        {/* Min / Max endpoint calibration */}
        <text x="20" y="96" textAnchor="start" className="radial-gauge__bound">
          {min}
        </text>
        <text x="100" y="96" textAnchor="end" className="radial-gauge__bound">
          {max}
        </text>
      </svg>

      <span className="radial-gauge__label">{label}</span>
    </div>
  );
}

