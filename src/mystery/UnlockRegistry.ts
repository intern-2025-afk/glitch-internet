export type UnlockKind =
  | 'archive-document'
  | 'signal-transmission'
  | 'terminal-command'
  | 'world-state'
  | 'lab-note';

export interface UnlockDefinition {
  id: string;
  title: string;
  kind: UnlockKind;
  target: string;
  description: string;
}

export const UNLOCK_REGISTRY: readonly UnlockDefinition[] = [
  {
    id: 'unlock-void-beacon',
    title: 'MONOLITH DECODED INSCRIPTION',
    kind: 'world-state',
    target: 'void://monolith',
    description: 'Reveals Kestrel’s unredacted engraving inside void://monolith.',
  },
  {
    id: 'unlock-vault-addendum',
    title: 'ARCHIVE DOCUMENT: CLASS-04',
    kind: 'archive-document',
    target: 'archive://',
    description: 'Restores classified document CLASS-04 (KESTREL HANDOFF) inside ARCHIVE://.',
  },
  {
    id: 'unlock-signal-kestrel',
    title: 'HIDDEN CARRIER: 11.04 MHz',
    kind: 'signal-transmission',
    target: 'signal://',
    description: 'Exposes the hidden 11.04 MHz KESTREL_REFUGE carrier inside SIGNAL://.',
  },
  {
    id: 'unlock-meridien-archive',
    title: 'ARCHIVE DOCUMENT: CLASS-05',
    kind: 'archive-document',
    target: 'archive://',
    description: 'Unseals final dossier CLASS-05 (PROJECT MERIDIEN) inside ARCHIVE://.',
  },
  {
    id: 'unlock-secret-command-meridien',
    title: 'TERMINAL COMMAND: `meridien`',
    kind: 'terminal-command',
    target: 'glitch://terminal',
    description: 'Activates the hidden `meridien` dossier command inside GLITCH://TERMINAL.',
  },
  {
    id: 'unlock-lab-camouflage',
    title: 'LAB OPTICAL ARCHIVE NOTE',
    kind: 'lab-note',
    target: 'glitch://lab',
    description: 'Records Kestrel’s optical-scramble camouflage protocol in the journal.',
  },
];

export function getUnlockById(id: string): UnlockDefinition | undefined {
  return UNLOCK_REGISTRY.find((u) => u.id === id);
}

