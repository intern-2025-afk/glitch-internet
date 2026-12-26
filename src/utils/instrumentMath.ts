export interface NormalizedGaugeValue {
  valid: boolean;
  clamped: number;
  ratio: number;
  display: string;
}

/**
 * Normalizes a numeric gauge reading against [min, max] safely, handling NaN,
 * non-finite values, or degenerate ranges without producing invalid SVG math.
 */
export function normalizeGaugeValue(
  value: number | null | undefined,
  min: number,
  max: number,
  decimals = 0,
): NormalizedGaugeValue {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    !Number.isFinite(min) ||
    !Number.isFinite(max) ||
    max <= min
  ) {
    return { valid: false, clamped: min, ratio: 0, display: '--' };
  }

  const clamped = Math.min(max, Math.max(min, value));
  const ratio = (clamped - min) / (max - min);
  const display = decimals > 0 ? clamped.toFixed(decimals) : String(Math.round(clamped));
  return { valid: true, clamped, ratio, display };
}

/**
 * Computes percentage string ("0%".."100%") for CSS calibrated range progress.
 */
export function computeSliderPercent(value: number, min: number, max: number): string {
  const { valid, ratio } = normalizeGaugeValue(value, min, max, 2);
  return `${(valid ? ratio * 100 : 0).toFixed(2)}%`;
}

/**
 * Pure progress ratio helper clamped to [0, 1] for press-and-hold timing.
 */
export function computeHoldProgress(elapsedMs: number, durationMs: number): number {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(durationMs) || durationMs <= 0) {
    return 1;
  }
  return Math.min(1, Math.max(0, elapsedMs / durationMs));
}

