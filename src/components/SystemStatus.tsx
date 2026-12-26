import { useEffect, useState } from 'react';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';

interface StatusEntry {
  code: string;
  label: string;
  tone: 'phosphor' | 'amber' | 'red';
}

const STATUS_SEQUENCE: readonly StatusEntry[] = [
  { code: 'SIG-01', label: 'CARRIER: SUB-SURFACE', tone: 'phosphor' },
  { code: 'CHK-42', label: 'CHECKSUM DRIFT: +0.019s', tone: 'amber' },
  { code: 'IDX-09', label: 'INDEXING UNMAPPED SECTORS', tone: 'phosphor' },
  { code: 'PRT-00', label: 'HANDSHAKE: UNSTABLE', tone: 'red' },
  { code: 'MEM-17', label: 'ORPHANED NODES DETECTED', tone: 'amber' },
  { code: 'NET-88', label: 'PROTOCOL LISTENING', tone: 'phosphor' },
];

interface SystemStatusProps {
  overrideLabel?: string | null;
}

/**
 * Isolated cycling system-status display.
 * Keeps status state local so parent homepage does not re-render on each tick.
 */
export function SystemStatus({ overrideLabel }: SystemStatusProps) {
  const { reducedFx } = useEffectsPreference();
  const { statusOverride } = useEvents();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (overrideLabel || reducedFx) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % STATUS_SEQUENCE.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, [overrideLabel, reducedFx]);

  const current = STATUS_SEQUENCE[index] ?? STATUS_SEQUENCE[0]!;
  const label = overrideLabel ?? statusOverride?.label ?? current.label;
  const code = overrideLabel ? 'SYS' : statusOverride?.code ?? current.code;
  const tone = overrideLabel ? 'phosphor' : statusOverride?.tone ?? current.tone;

  return (
    <div className="sys-status" aria-live="polite">
      <span className={`sys-status__dot sys-status__dot--${tone}`} aria-hidden="true" />
      <span className="sys-status__code">{code}</span>
      <span className="sys-status__text">{label}</span>
    </div>
  );
}

