export type MysteryLayer = 1 | 2 | 3;

export type ClueOriginWorld =
  | 'LOST'
  | 'ARCHIVE'
  | 'SIGNAL'
  | 'VOID'
  | 'DREAM'
  | 'ERROR'
  | 'LAB'
  | 'TERMINAL';

export interface ClueTriggerRule {
  /** Any matching DiscoveryEngine record ID satisfies this trigger. */
  discoveryIds?: readonly string[];
  /** Any visited URI matching one of these satisfies this trigger. */
  visitedUris?: readonly string[];
  /** Explicit clue IDs that automatically unlock this clue once prerequisites are met. */
  autoWhenPrerequisitesMet?: boolean;
}

export interface ClueDefinition {
  id: string;
  code: string;
  title: string;
  layer: MysteryLayer;
  originWorld: ClueOriginWorld;
  fragment: string;
  redactedHint: string;
  prerequisites: readonly string[];
  relatedClues: readonly string[];
  unlockRewards: readonly string[];
  trigger: ClueTriggerRule;
  optional?: boolean;
  metadata?: Record<string, string>;
}

/**
 * Unified 15-clue narrative graph spanning every world and tool in GLITCH://INTERNET.
 * Layers progress from Surface Corruption (1) -> The Pattern (2) -> Project Meridien Truth (3).
 */
export const CLUE_GRAPH: readonly ClueDefinition[] = [
  // ================= LAYER 1: THE CORRUPTION =================
  {
    id: 'clue-lost-ring',
    code: 'CL-01',
    title: 'DELISTED IN 1997',
    layer: 1,
    originWorld: 'LOST',
    fragment:
      'Twenty-two domains were scrubbed from public DNS on 1997-11-04. None of them were offline—their routes were manually severed from the public root.',
    redactedHint: 'Explore abandoned hosts inside lost://.',
    prerequisites: [],
    relatedClues: ['clue-archive-cipher', 'clue-mirror-desync'],
    unlockRewards: [],
    trigger: {
      visitedUris: ['lost://'],
      discoveryIds: ['lost:orphan-dns-root', 'lost:null-library', 'lost:echo-exchange'],
    },
    metadata: { date: '1997-11-04', sector: 'LOST_RING' },
  },
  {
    id: 'clue-archive-cipher',
    code: 'CL-02',
    title: 'UNALLOCATED CALLSIGN',
    layer: 1,
    originWorld: 'ARCHIVE',
    fragment:
      'Intercepted cipher ENC-01 decodes to PORT_00_ECHO. Public manuals insist Port 00 cannot bind, yet archive logs show nightly transmissions on 03.14 MHz.',
    redactedHint: 'Decrypt ENC-01 inside archive:// or terminal.',
    prerequisites: [],
    relatedClues: ['clue-lost-ring', 'clue-signal-port00'],
    unlockRewards: [],
    trigger: {
      discoveryIds: ['archive:puzzle-cipher', 'terminal:puzzle:cipher'],
    },
    metadata: { doc: 'ENC-01', cipher: 'ROT-13' },
  },
  {
    id: 'clue-error-decay',
    code: 'CL-03',
    title: 'SUPPRESSED FAULT REGISTER',
    layer: 1,
    originWorld: 'ERROR',
    fragment:
      'The error:// handler is not failing randomly. Checksum decay in error://checksum-rot leaves behind six clean ASCII bytes: 47 4C 49 54 43 48 ("GLITCH").',
    redactedHint: 'Inspect fault states inside error://.',
    prerequisites: [],
    relatedClues: ['clue-hex-signature'],
    unlockRewards: [],
    trigger: {
      visitedUris: ['error://checksum-rot', 'error://kernel-panic'],
      discoveryIds: ['error:panic', 'error:repair-jump'],
    },
    metadata: { fault: '0xC4', bytes: '47 4C 49 54 43 48' },
  },
  {
    id: 'clue-dream-seam',
    code: 'CL-04',
    title: 'LATENT ARCHITECTURAL SEAM',
    layer: 1,
    originWorld: 'DREAM',
    fragment:
      'Beneath the repeating stairwell in dream:// lies a quiescent buffer (dream://deep-sleep). Its wall seams bend around a -912ms clock offset.',
    redactedHint: 'Trigger an environmental seam inside dream://.',
    prerequisites: [],
    relatedClues: ['clue-mirror-desync'],
    unlockRewards: [],
    trigger: {
      visitedUris: ['dream://deep-sleep'],
      discoveryIds: ['dream-seam', 'dream-deep-sleep', 'terminal:secret:wake'],
    },
    metadata: { drift: '-912ms', sector: 'DREAM_CACHE' },
  },
  {
    id: 'clue-void-drift',
    code: 'CL-05',
    title: 'TETHERED VOID FRAGMENTS',
    layer: 1,
    originWorld: 'VOID',
    fragment:
      'The geometric shells inside void:// are not random debris—they orbit fixed sector coordinates anchored before the 1997 purge.',
    redactedHint: 'Inspect spatial objects inside void://.',
    prerequisites: [],
    relatedClues: ['clue-void-monolith'],
    unlockRewards: [],
    trigger: {
      discoveryIds: ['void-poly', 'void-echo', 'void-shard', 'void-deep-scan'],
    },
    metadata: { anchor: 'void://null-anchor' },
  },

  // ================= LAYER 2: THE PATTERN =================
  {
    id: 'clue-signal-port00',
    code: 'CL-06',
    title: '03.14 MHz CARRIER LOCK',
    layer: 2,
    originWorld: 'SIGNAL',
    fragment:
      'Port 00 is an active sub-surface beacon broadcasting at 03.14 MHz. Every timestamp across VOID, DREAM, and LOST synchronizes to this carrier—not UTC.',
    redactedHint: 'Requires CL-02 and locking 03.14 MHz in signal:// or `listen 03.14`.',
    prerequisites: ['clue-archive-cipher'],
    relatedClues: ['clue-archive-cipher', 'clue-vault-seal'],
    unlockRewards: [],
    trigger: {
      visitedUris: ['signal://port-00'],
      discoveryIds: ['signal:sig-port00', 'terminal:puzzle:port00'],
    },
    metadata: { frequency: '03.14 MHz', callsign: 'PORT_00_ECHO' },
  },
  {
    id: 'clue-hex-signature',
    code: 'CL-07',
    title: 'DELIBERATE SIGNATURE',
    layer: 2,
    originWorld: 'ARCHIVE',
    fragment:
      'Decoding COR-01 proves the "corruption" header spells GLITCH intentionally. The distortion was stamped onto packets as an obfuscation mask.',
    redactedHint: 'Requires CL-03 and solving COR-01 hex puzzle.',
    prerequisites: ['clue-error-decay'],
    relatedClues: ['clue-error-decay', 'clue-void-monolith'],
    unlockRewards: ['unlock-void-beacon'],
    trigger: {
      discoveryIds: ['archive:puzzle-hex'],
    },
    metadata: { doc: 'COR-01', decoded: 'GLITCH' },
  },
  {
    id: 'clue-vault-seal',
    code: 'CL-08',
    title: 'SEALED PARTITION 04',
    layer: 2,
    originWorld: 'ARCHIVE',
    fragment:
      'Vault key 1997-04 unseals CLASS-04: Operator M. Kestrel did not lose Sector 04 in an accident—she severed it to stop external indexers from erasing its contents.',
    redactedHint: 'Requires CL-06 and unsealing archive://vault-04 (1997-04).',
    prerequisites: ['clue-signal-port00'],
    relatedClues: ['clue-signal-port00', 'clue-truth-meridien'],
    unlockRewards: ['unlock-vault-addendum'],
    trigger: {
      discoveryIds: ['archive:puzzle-vault', 'terminal:puzzle:lastdoor'],
    },
    metadata: { key: '1997-04', target: 'archive://vault-04' },
  },
  {
    id: 'clue-void-monolith',
    code: 'CL-09',
    title: 'MONOLITH INSCRIPTION',
    layer: 2,
    originWorld: 'VOID',
    fragment:
      'Inside void://monolith, beneath the masked header, Kestrel engraved: "A deleted page only dies if the index forgets its coordinates."',
    redactedHint: 'Requires CL-07 and visiting void://monolith.',
    prerequisites: ['clue-hex-signature'],
    relatedClues: ['clue-hex-signature', 'clue-truth-meridien'],
    unlockRewards: [],
    trigger: {
      visitedUris: ['void://monolith'],
    },
    metadata: { location: 'void://monolith' },
  },
  {
    id: 'clue-mirror-desync',
    code: 'CL-10',
    title: 'NEGATIVE LATENCY (-912ms)',
    layer: 2,
    originWorld: 'LOST',
    fragment:
      'Mirror 07 was not lagging behind the network. Its -912ms offset was reading from Kestrel’s pre-cached seventh root before public routers dropped the packet.',
    redactedHint: 'Requires CL-01 + CL-04 and inspecting mirror-seven-node (`mirror` or lost://).',
    prerequisites: ['clue-lost-ring', 'clue-dream-seam'],
    relatedClues: ['clue-lost-ring', 'clue-dream-seam', 'clue-truth-meridien'],
    unlockRewards: [],
    trigger: {
      visitedUris: ['lost://entry/mirror-seven-node'],
      discoveryIds: ['lost:mirror-seven-node', 'terminal:secret:mirror'],
    },
    metadata: { drift: '-912ms', host: 'mirror07.ghost' },
  },
  {
    id: 'clue-signal-1997',
    code: 'CL-11',
    title: 'ARCHIVAL WHISPER (19.97 MHz)',
    layer: 2,
    originWorld: 'SIGNAL',
    fragment:
      'A secondary broadcast on 19.97 MHz repeats Kestrel’s final instruction: "Keep the seven carriers split. Reunite them only inside the Meridien ledger."',
    redactedHint: 'Decode the 19.97 MHz transmission in signal://.',
    prerequisites: ['clue-lost-ring'],
    relatedClues: ['clue-vault-seal', 'clue-truth-meridien'],
    unlockRewards: ['unlock-signal-kestrel'],
    trigger: {
      discoveryIds: ['signal:sig-1997'],
    },
    metadata: { frequency: '19.97 MHz' },
  },

  // ================= LAYER 3: THE TRUTH =================
  {
    id: 'clue-truth-meridien',
    code: 'CL-12',
    title: 'PROJECT MERIDIEN // THE SEVENTH ROOT',
    layer: 3,
    originWorld: 'ARCHIVE',
    fragment:
      'THE TRUTH: GLITCH://INTERNET is not a broken network. In November 1997, archivist M. Kestrel hid seven non-public protocols behind deliberate visual corruption so orphaned sites, unindexed dreams, and silenced records could survive outside public deletion.',
    redactedHint: 'Requires CL-08 (Vault Seal), CL-09 (Monolith), and CL-10 (Mirror Desync).',
    prerequisites: ['clue-vault-seal', 'clue-void-monolith', 'clue-mirror-desync'],
    relatedClues: ['clue-vault-seal', 'clue-void-monolith', 'clue-mirror-desync'],
    unlockRewards: [
      'unlock-meridien-archive',
      'unlock-secret-command-meridien',
      'unlock-signal-kestrel',
    ],
    trigger: {
      autoWhenPrerequisitesMet: true,
    },
    metadata: { architect: 'M. Kestrel', project: 'MERIDIEN', year: '1997' },
  },

  // ================= OPTIONAL SECRETS =================
  {
    id: 'clue-opt-lab',
    code: 'OPT-01',
    title: 'OPTICAL CAMOUFLAGE',
    layer: 2,
    originWorld: 'LAB',
    optional: true,
    fragment:
      'The shader filters in GLITCH://LAB replicate Kestrel’s 1997 optical scrambling—turning archival screenshots unreadable to automated index bots.',
    redactedHint: 'Optional: Visit or export a composition inside glitch://lab.',
    prerequisites: [],
    relatedClues: ['clue-hex-signature'],
    unlockRewards: ['unlock-lab-camouflage'],
    trigger: {
      discoveryIds: ['lab:exported', 'lab:visited'],
      visitedUris: ['glitch://lab'],
    },
    metadata: { tool: 'glitch://lab' },
  },
  {
    id: 'clue-opt-knock',
    code: 'OPT-02',
    title: 'THREE KNOCKS AT PORT 00',
    layer: 2,
    originWorld: 'TERMINAL',
    optional: true,
    fragment:
      'Three consecutive knocks on Port 00 wake the deep acoustic well inside void://echo-well—where dropped packets echo without expiring.',
    redactedHint: 'Optional: Knock repeatedly in glitch://terminal.',
    prerequisites: [],
    relatedClues: ['clue-signal-port00'],
    unlockRewards: [],
    trigger: {
      discoveryIds: ['terminal:secret:knock3'],
    },
    metadata: { command: 'knock x3' },
  },
  {
    id: 'clue-opt-supervisor',
    code: 'OPT-03',
    title: 'SUPERVISOR OVERRIDE LOG',
    layer: 2,
    originWorld: 'TERMINAL',
    optional: true,
    fragment:
      'The legacy supervisor process (`mother` / `0000`) was left as a decoy warning to scare curious operators away from Port 00.',
    redactedHint: 'Optional: Probe legacy supervisor commands in terminal.',
    prerequisites: [],
    relatedClues: ['clue-truth-meridien'],
    unlockRewards: [],
    trigger: {
      discoveryIds: ['terminal:secret:0000'],
    },
    metadata: { trap: '0x0000' },
  },
];

export function getClueById(id: string): ClueDefinition | undefined {
  return CLUE_GRAPH.find((c) => c.id === id);
}

