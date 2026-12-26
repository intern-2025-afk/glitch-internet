import type { EventEngine } from '../engines/EventEngine.ts';
import type { RandomEventDescriptor } from '../engines/RandomEventEngine.ts';

/**
 * Unified anomaly catalog connecting SIGNAL, SYSTEM, WORLD, and SECRET events
 * into the existing EventEngine, DiscoveryEngine, and NarrativeEngine systems.
 */
export function buildAnomalyCatalog(eventEngine: EventEngine): RandomEventDescriptor[] {
  return [
    // ==================== SIGNAL ANOMALIES ====================
    {
      id: 'sig-anom-0314',
      title: 'PORT 00 HARMONIC ECHO',
      category: 'signal',
      triggerKind: 'random',
      weight: 3,
      priority: 2,
      cooldownMs: 42000,
      durationMs: 12000,
      severity: 0.45,
      onTrigger: () => {
        const expiresAt = Date.now() + 12000;
        eventEngine.emit('signal:anomaly', {
          freqMhz: 3.14,
          callsign: 'PORT_00_ECHO',
          fragment: 'UNSCHEDULED BURST // 03:14:09Z CARRIER ACTIVE',
          expiresAt,
        });
        eventEngine.emit('connection:log', {
          direction: 'IN',
          target: '03.14MHz // port-00.local',
          status: 'ECHO',
        });
      },
    },
    {
      id: 'sig-anom-ghost-band',
      title: 'TRANSIENT CARRIER (14.09 MHz)',
      category: 'signal',
      triggerKind: 'location',
      worldScope: ['signal'],
      weight: 4,
      priority: 3,
      cooldownMs: 38000,
      durationMs: 15000,
      severity: 0.55,
      onTrigger: () => {
        const expiresAt = Date.now() + 15000;
        eventEngine.emit('signal:anomaly', {
          freqMhz: 14.09,
          callsign: 'KESTREL_SYNC',
          fragment: 'SHORT-LIVED CARRIER: "Vault 04 clock offset holds at 1997-04."',
          expiresAt,
        });
      },
    },
    {
      id: 'sig-anom-subsurface',
      title: 'SUB-SURFACE CHORUS (88.88 MHz)',
      category: 'signal',
      triggerKind: 'secret',
      weight: 1,
      priority: 4,
      cooldownMs: 90000,
      durationMs: 14000,
      minDiscoveryCount: 2,
      minMysteryLayer: 2,
      followUpEventId: 'sys-anom-clock-skew',
      followUpDelayMs: 1600,
      severity: 0.7,
      onTrigger: () => {
        const expiresAt = Date.now() + 14000;
        eventEngine.emit('signal:anomaly', {
          freqMhz: 88.88,
          callsign: 'MERIDIEN_CHORUS',
          fragment: 'DISTORTED CARRIER: "All seven protocols share one origin."',
          expiresAt,
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'phosphor',
          text: '[signal] unindexed burst detected at 88.88 MHz -> signal://',
          linkUri: 'signal://',
        });
      },
    },
    {
      id: 'sig-anom-1997-mirror',
      title: 'MIRROR 07 CARRIER DRIFT (19.97 MHz)',
      category: 'signal',
      triggerKind: 'discovery',
      onClueIds: ['clue-mirror-desync'],
      prerequisiteClues: ['clue-lost-ring'],
      persistOnce: true,
      weight: 5,
      priority: 6,
      cooldownMs: 75000,
      durationMs: 14000,
      followUpEventId: 'nar-anom-kestrel-broadcast',
      followUpDelayMs: 900,
      severity: 0.65,
      onTrigger: () => {
        const expiresAt = Date.now() + 14000;
        eventEngine.emit('signal:anomaly', {
          freqMhz: 19.97,
          callsign: 'MIRROR_07_SYNC',
          fragment: 'NEGATIVE LATENCY ECHO (-912ms) RECEIVED FROM 19.97 MHz',
          expiresAt,
        });
        eventEngine.emit('connection:log', {
          direction: 'IN',
          target: 'mirror-07.ghost:1997',
          status: 'ECHO',
        });
      },
    },
    {
      id: 'sig-anom-404-bleed',
      title: 'FAULT HARMONIC BLEED (40.40 MHz)',
      category: 'signal',
      triggerKind: 'location',
      worldScope: ['error', 'signal'],
      minDiscoveryCount: 1,
      weight: 3,
      priority: 3,
      cooldownMs: 44000,
      durationMs: 13000,
      severity: 0.55,
      onTrigger: () => {
        const expiresAt = Date.now() + 13000;
        eventEngine.emit('signal:anomaly', {
          freqMhz: 40.4,
          callsign: 'FAULT_HARMONIC',
          fragment: 'ERROR REGISTER LEAKING INTO 40.40 MHz BAND',
          expiresAt,
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'warn',
          text: '[signal] harmonic bleed detected near 40.40 MHz -> signal://',
          linkUri: 'signal://',
        });
      },
    },

    // ==================== SYSTEM ANOMALIES ====================
    {
      id: 'sys-anom-clock-skew',
      title: '1997 CLOCK REGRESSION',
      category: 'system',
      triggerKind: 'chain',
      weight: 2,
      priority: 2,
      cooldownMs: 48000,
      durationMs: 9000,
      severity: 0.4,
      onTrigger: () => {
        const expiresAt = Date.now() + 9000;
        eventEngine.emit('system:status', {
          code: 'CLK-97',
          label: 'CLOCK DRIFT: 1997-11-04 (-912ms)',
          tone: 'amber',
          expiresAt,
        });
      },
    },
    {
      id: 'sys-anom-orphan-proc',
      title: 'ORPHANED SOCKET LEAK',
      category: 'system',
      triggerKind: 'scheduled',
      weight: 3,
      priority: 1,
      cooldownMs: 32000,
      durationMs: 8000,
      severity: 0.35,
      onTrigger: () => {
        eventEngine.emit('connection:log', {
          direction: 'IN',
          target: '192.0.2.0:00 -> sector-04.leak',
          status: 'LEAK',
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'warn',
          text: '[proc:00] unallocated socket leak observed on sector 04',
        });
      },
    },
    {
      id: 'sys-anom-vault-echo',
      title: 'SECTOR 04 SEAL ECHO',
      category: 'system',
      triggerKind: 'discovery',
      onClueIds: ['clue-vault-seal'],
      persistOnce: true,
      weight: 5,
      priority: 5,
      cooldownMs: 60000,
      durationMs: 11000,
      severity: 0.65,
      onTrigger: () => {
        const expiresAt = Date.now() + 11000;
        eventEngine.emit('system:status', {
          code: 'SEC-04',
          label: 'VAULT 04 UNSEALED // KESTREL LOG ACTIVE',
          tone: 'phosphor',
          expiresAt,
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'phosphor',
          text: '[archive] CLASS-04 restored inside archive://',
          linkUri: 'archive://',
        });
      },
    },
    {
      id: 'sys-anom-microtear',
      title: 'OPTICAL CARRIER TEAR',
      category: 'system',
      triggerKind: 'random',
      weight: 2,
      priority: 1,
      cooldownMs: 45000,
      durationMs: 260,
      severity: 0.5,
      onTrigger: (ctx) => {
        if (!ctx.reducedFx) {
          eventEngine.emit('glitch:burst', { intensity: 0.55, durationMs: 220 });
        }
      },
    },
    {
      id: 'sys-anom-port00-probe',
      title: 'PORT 00 SHELL POLLING',
      category: 'system',
      triggerKind: 'location',
      worldScope: ['terminal', 'lab'],
      weight: 3,
      priority: 3,
      cooldownMs: 40000,
      durationMs: 10000,
      severity: 0.45,
      onTrigger: () => {
        const expiresAt = Date.now() + 10000;
        eventEngine.emit('connection:log', {
          direction: 'OUT',
          target: 'port-00.local -> terminal',
          status: 'ECHO',
        });
        eventEngine.emit('system:status', {
          code: 'PRT-00',
          label: 'PORT 00 POLLING LOCAL SHELL',
          tone: 'amber',
          expiresAt,
        });
      },
    },
    {
      id: 'sys-anom-cache-drift',
      title: 'LOCAL CACHE CHECKSUM DRIFT',
      category: 'system',
      triggerKind: 'random',
      minDiscoveryCount: 3,
      weight: 2,
      priority: 3,
      cooldownMs: 52000,
      durationMs: 9500,
      followUpEventId: 'sys-anom-orphan-proc',
      followUpDelayMs: 1200,
      severity: 0.5,
      onTrigger: () => {
        const expiresAt = Date.now() + 9500;
        eventEngine.emit('system:status', {
          code: 'MEM-04',
          label: 'CACHE INTEGRITY: -912ms OFFSET',
          tone: 'red',
          expiresAt,
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'warn',
          text: '[cache] localStorage checksum drifted -912ms',
        });
      },
    },

    // ==================== WORLD ANOMALIES ====================
    {
      id: 'world-anom-void-shift',
      title: 'VOID COORDINATE SHIFT',
      category: 'world',
      triggerKind: 'location',
      worldScope: ['void'],
      weight: 4,
      priority: 3,
      cooldownMs: 36000,
      durationMs: 12000,
      severity: 0.5,
      onTrigger: (ctx) => {
        const expiresAt = Date.now() + 12000;
        if (!ctx.reducedFx) {
          eventEngine.emit('glitch:burst', { intensity: 0.45, durationMs: 180 });
        }
        eventEngine.emit('world:anomaly', {
          world: 'void',
          alteredState: 'COORDINATE_DRIFT',
          message: 'SPATIAL ANOMALY: Monolith anchor shifted +0.02 rad toward void://monolith.',
          expiresAt,
        });
      },
    },
    {
      id: 'world-anom-lost-ghost',
      title: 'LOST:// UNLISTED ENTRY',
      category: 'world',
      triggerKind: 'location',
      worldScope: ['lost'],
      weight: 4,
      priority: 3,
      cooldownMs: 40000,
      durationMs: 16000,
      severity: 0.55,
      onTrigger: () => {
        const expiresAt = Date.now() + 16000;
        eventEngine.emit('world:anomaly', {
          world: 'lost',
          alteredState: 'PHANTOM_LISTING',
          message: 'PHANTOM DIRECTORY ENTRY: meridien-root.unlisted surfaced temporarily.',
          expiresAt,
        });
      },
    },
    {
      id: 'world-anom-archive-flicker',
      title: 'ARCHIVE TIMESTAMP REVERSION',
      category: 'world',
      triggerKind: 'location',
      worldScope: ['archive'],
      weight: 3,
      priority: 3,
      cooldownMs: 42000,
      durationMs: 12000,
      severity: 0.45,
      onTrigger: () => {
        const expiresAt = Date.now() + 12000;
        eventEngine.emit('world:anomaly', {
          world: 'archive',
          alteredState: 'HEADER_REVERT',
          message: 'INDEX INTEGRITY NOTICE: Metadata reverted to 1997-11-04T03:14:09Z.',
          expiresAt,
        });
      },
    },
    {
      id: 'world-anom-dream-inversion',
      title: 'DREAM ARCHITECTURE SHIFT',
      category: 'world',
      triggerKind: 'location',
      worldScope: ['dream'],
      weight: 4,
      priority: 3,
      cooldownMs: 38000,
      durationMs: 12000,
      severity: 0.6,
      onTrigger: () => {
        const expiresAt = Date.now() + 12000;
        eventEngine.emit('world:anomaly', {
          world: 'dream',
          alteredState: 'CEILING_INVERSION',
          message: 'SPATIAL INVERSION: Stairwell reflections decoupled from camera.',
          expiresAt,
        });
      },
    },
    {
      id: 'world-anom-error-bleed',
      title: 'FAULT REGISTER LEAK',
      category: 'world',
      triggerKind: 'location',
      worldScope: ['error'],
      weight: 4,
      priority: 3,
      cooldownMs: 35000,
      durationMs: 11000,
      severity: 0.65,
      onTrigger: () => {
        const expiresAt = Date.now() + 11000;
        eventEngine.emit('world:anomaly', {
          world: 'error',
          alteredState: 'CARRIER_BLEED',
          message: 'FAULT BLEED: Suppressed port 00 packet visible inside register.',
          expiresAt,
        });
      },
    },
    {
      id: 'world-anom-lab-scramble',
      title: 'LAB OPTICAL MASK TRACE',
      category: 'world',
      triggerKind: 'location',
      worldScope: ['lab'],
      weight: 4,
      priority: 3,
      cooldownMs: 36000,
      durationMs: 11000,
      severity: 0.5,
      onTrigger: (ctx) => {
        const expiresAt = Date.now() + 11000;
        if (!ctx.reducedFx) {
          eventEngine.emit('glitch:burst', { intensity: 0.4, durationMs: 160 });
        }
        eventEngine.emit('world:anomaly', {
          world: 'lab',
          alteredState: 'OPTICAL_MASK_TRACE',
          message: 'KESTREL MASK DETECTED: Optical scramble matches 1997 index cipher.',
          expiresAt,
        });
      },
    },

    // ==================== NARRATIVE ANOMALIES ====================
    {
      id: 'nar-anom-cipher-resonance',
      title: 'ENC-01 CIPHER RESONANCE',
      category: 'narrative',
      triggerKind: 'discovery',
      onClueIds: ['clue-archive-cipher'],
      persistOnce: true,
      weight: 6,
      priority: 6,
      cooldownMs: 60000,
      durationMs: 12000,
      followUpEventId: 'nar-anom-signal-invitation',
      followUpDelayMs: 1400,
      severity: 0.6,
      onTrigger: () => {
        const expiresAt = Date.now() + 12000;
        eventEngine.emit('system:status', {
          code: 'ARC-01',
          label: 'CIPHER RESOLVED -> 03.14 MHz',
          tone: 'phosphor',
          expiresAt,
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'phosphor',
          text: '[archive] PORT_00_ECHO matches carrier 03.14 MHz inside signal://',
          linkUri: 'signal://',
        });
      },
    },
    {
      id: 'nar-anom-signal-invitation',
      title: 'PORT 00 RECEIVER INVITATION',
      category: 'narrative',
      triggerKind: 'chain',
      prerequisiteClues: ['clue-archive-cipher'],
      weight: 4,
      priority: 5,
      cooldownMs: 60000,
      durationMs: 10000,
      severity: 0.55,
      onTrigger: () => {
        const expiresAt = Date.now() + 10000;
        eventEngine.emit('connection:log', {
          direction: 'IN',
          target: '03.14MHz -> archive://enc-01',
          status: 'ECHO',
        });
        eventEngine.emit('world:anomaly', {
          world: 'signal',
          alteredState: 'CIPHER_BEACON',
          message: 'BEACON READY: PORT_00_ECHO broadcasting at 03.14 MHz.',
          expiresAt,
        });
      },
    },
    {
      id: 'nar-anom-kestrel-broadcast',
      title: 'KESTREL PATTERN INTERCEPT',
      category: 'narrative',
      triggerKind: 'chain',
      prerequisiteClues: ['clue-mirror-desync'],
      minMysteryLayer: 2,
      weight: 4,
      priority: 7,
      cooldownMs: 90000,
      durationMs: 14000,
      severity: 0.75,
      onTrigger: () => {
        const expiresAt = Date.now() + 14000;
        eventEngine.emit('system:status', {
          code: 'KST-97',
          label: 'KESTREL TRACE: MERIDIEN PATTERN',
          tone: 'phosphor',
          expiresAt,
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'phosphor',
          text: '[kestrel] Mirror 07 reads from the seventh root. Cross-check MONOLITH and VAULT-04.',
          linkUri: 'glitch://journal',
        });
      },
    },

    // ==================== RARE SECRET EVENTS ====================
    {
      id: 'secret-anom-zero-choir',
      title: 'ECHO-WELL ACKNOWLEDGMENT',
      category: 'secret',
      triggerKind: 'secret',
      prerequisiteClues: ['clue-opt-knock', 'clue-opt-supervisor'],
      minMysteryLayer: 2,
      persistOnce: true,
      weight: 1,
      priority: 8,
      cooldownMs: 120000,
      durationMs: 15000,
      severity: 0.85,
      onTrigger: () => {
        const expiresAt = Date.now() + 15000;
        eventEngine.emit('connection:log', {
          direction: 'IN',
          target: 'echo-well.void:00',
          status: 'ECHO',
        });
        eventEngine.emit('world:anomaly', {
          world: 'void',
          alteredState: 'ECHO_CHOIR',
          message: 'ACOUSTIC WELL RESONATING: Three knocks acknowledged across Port 00.',
          expiresAt,
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'corrupt',
          text: '[0x0000] Three knocks echoed inside void://echo-well — decoy bypassed.',
          linkUri: 'void://echo-well',
        });
      },
    },

    // ==================== RARE SECRET EVENT ====================
    {
      id: 'secret-anom-meridien-awake',
      title: 'SEVENTH ROOT SYNCHRONIZED',
      category: 'secret',
      triggerKind: 'discovery',
      onClueIds: ['clue-truth-meridien'],
      persistOnce: true,
      minMysteryLayer: 3,
      weight: 10,
      priority: 10,
      cooldownMs: 120000,
      durationMs: 16000,
      severity: 0.9,
      onTrigger: () => {
        const expiresAt = Date.now() + 16000;
        eventEngine.emit('system:status', {
          code: 'MRD-07',
          label: 'SEVENTH ROOT SYNCHRONIZED // MERIDIEN',
          tone: 'phosphor',
          expiresAt,
        });
        eventEngine.emit('connection:log', {
          direction: 'IN',
          target: 'meridien://seventh-root',
          status: 'ECHO',
        });
        eventEngine.emit('terminal:whisper', {
          kind: 'phosphor',
          text: '[meridien] Seventh Root synchronized. Secret command `meridien` is now active.',
          linkUri: 'glitch://journal',
        });
      },
    },
  ];
}

