import './UplinkLoader.css';

interface UplinkLoaderProps {
  label: string;
  compact?: boolean;
}

const TICK_COUNT = 8;

/**
 * Stepped telemetry uplink indicator inspired by brutalist CRT handshake meters.
 * Never fabricates numeric percentages when real load progress is unavailable.
 */
export function UplinkLoader({ label, compact = false }: UplinkLoaderProps) {
  return (
    <div
      className={`uplink-loader ${compact ? 'uplink-loader--compact' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="uplink-loader__corner uplink-loader__corner--tl" aria-hidden="true" />
      <span className="uplink-loader__corner uplink-loader__corner--tr" aria-hidden="true" />
      <span className="uplink-loader__corner uplink-loader__corner--bl" aria-hidden="true" />
      <span className="uplink-loader__corner uplink-loader__corner--br" aria-hidden="true" />

      <div className="uplink-loader__ticks" aria-hidden="true">
        {Array.from({ length: TICK_COUNT }, (_, idx) => (
          <span
            key={idx}
            className="uplink-loader__tick"
            style={{ animationDelay: `${idx * 75}ms` }}
          />
        ))}
      </div>

      <span className="uplink-loader__label">{label}</span>
    </div>
  );
}

