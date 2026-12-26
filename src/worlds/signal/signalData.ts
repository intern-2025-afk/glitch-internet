export interface SignalTransmission {
  id: string;
  freqMhz: number;
  callsign: string;
  classification: 'BEACON' | 'WHISPER' | 'ENCRYPTED' | 'HIDDEN';
  decodedFragment: string;
  linkedUri?: string;
}

export const SIGNAL_TRANSMISSIONS: readonly SignalTransmission[] = [
  {
    id: 'sig-port00',
    freqMhz: 3.14,
    callsign: 'PORT_00_ECHO',
    classification: 'BEACON',
    decodedFragment:
      'UTC 03:14:09 — Sub-surface carrier active. Hidden beacon unlocked at signal://port-00.',
    linkedUri: 'signal://port-00',
  },
  {
    id: 'sig-1997',
    freqMhz: 19.97,
    callsign: 'CACHE_1997',
    classification: 'WHISPER',
    decodedFragment:
      '"Do not purge Sector 04. Vault key 1997-04 remains valid inside archive://."',
    linkedUri: 'archive://vault-04',
  },
  {
    id: 'sig-404',
    freqMhz: 40.4,
    callsign: 'FAULT_HARMONIC',
    classification: 'ENCRYPTED',
    decodedFragment:
      'Recursive redirect trace loops back toward error://kernel-panic.',
    linkedUri: 'error://kernel-panic',
  },
  {
    id: 'sig-monolith',
    freqMhz: 58.2,
    callsign: 'OBELISK_PING',
    classification: 'HIDDEN',
    decodedFragment:
      'Spatial telemetry locked: void://monolith coordinates drifting by +0.02 rad/s.',
    linkedUri: 'void://monolith',
  },
  {
    id: 'sig-rem',
    freqMhz: 77.7,
    callsign: 'DEEP_SUBSTRATE',
    classification: 'HIDDEN',
    decodedFragment:
      'Architectural dream carrier detected beneath dream://deep-sleep.',
    linkedUri: 'dream://deep-sleep',
  },
  {
    id: 'sig-zero',
    freqMhz: 99.04,
    callsign: 'ORPHAN_CARRIER',
    classification: 'WHISPER',
    decodedFragment:
      '"We stopped indexing these addresses so nobody would follow them back."',
    linkedUri: 'lost://',
  },
];

export const UNLOCKABLE_SIGNAL_TRANSMISSIONS: ReadonlyArray<
  SignalTransmission & { requiredUnlock: string }
> = [
  {
    id: 'sig-kestrel',
    freqMhz: 11.04,
    callsign: 'KESTREL_REFUGE',
    classification: 'HIDDEN',
    requiredUnlock: 'unlock-signal-kestrel',
    decodedFragment:
      'MERIDIEN FINAL LOG (1997-11-04): "All seven carriers hold steady. Welcome to the refuge outside the index."',
    linkedUri: 'glitch://journal',
  },
];

export function getSignalTransmissions(unlockedRewards: readonly string[]): SignalTransmission[] {
  const unlocked = UNLOCKABLE_SIGNAL_TRANSMISSIONS.filter((t) =>
    unlockedRewards.includes(t.requiredUnlock),
  );
  return [...SIGNAL_TRANSMISSIONS, ...unlocked];
}

export function computeSignalStrength(
  freqMhz: number,
  transmissions: readonly SignalTransmission[] = SIGNAL_TRANSMISSIONS,
): { strength: number; nearest: SignalTransmission; locked: boolean } {
  let nearest = transmissions[0]!;
  let minDist = Math.abs(freqMhz - nearest.freqMhz);

  for (const tx of transmissions) {
    const dist = Math.abs(freqMhz - tx.freqMhz);
    if (dist < minDist) {
      minDist = dist;
      nearest = tx;
    }
  }

  // Tight capture band (~2.0 MHz half-width)
  const raw = Math.max(0, 100 - minDist * 48);
  const strength = Math.round(raw);
  return {
    strength,
    nearest,
    locked: strength >= 85,
  };
}

