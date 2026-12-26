export interface ArchivePuzzle {
  id: 'puzzle-cipher' | 'puzzle-hex' | 'puzzle-vault';
  title: string;
  prompt: string;
  hint: string;
  rewardText: string;
  rewardUri: string;
}

export const ARCHIVE_PUZZLES: readonly ArchivePuzzle[] = [
  {
    id: 'puzzle-cipher',
    title: 'PUZZLE 01 // ROT-13 CALLSIGN (ENC-01)',
    prompt: 'Decode ROT-13 ciphertext "CBEG_00_RPUB" from document ENC-01.',
    hint: 'ROT-13 maps C->P, B->O, E->R, G->T...',
    rewardText: 'CALLSIGN VERIFIED: PORT_00_ECHO unlocked. Route signal://port-00 confirmed.',
    rewardUri: 'signal://port-00',
  },
  {
    id: 'puzzle-hex',
    title: 'PUZZLE 02 // HEX HEADER (COR-01)',
    prompt: 'Convert hex sequence "47 4C 49 54 43 48" from COR-01 into its 6-letter ASCII protocol tag.',
    hint: '0x47 = G, 0x4C = L, 0x49 = I...',
    rewardText: 'HEADER RESTORED: GLITCH protocol signature confirmed in sector footer.',
    rewardUri: 'void://monolith',
  },
  {
    id: 'puzzle-vault',
    title: 'PUZZLE 03 // VAULT PARTITION KEY (CLASS-02 + TXT-01)',
    prompt: 'Enter the YYYY-PP vault key from incident year (CLASS-02) and sector partition (TXT-01).',
    hint: 'Year 1997, partition 04 -> 1997-04',
    rewardText: 'PARTITION 04 UNLOCKED: Access granted to archive://vault-04.',
    rewardUri: 'archive://vault-04',
  },
];

export function validateArchivePuzzle(puzzleId: ArchivePuzzle['id'], rawAnswer: string): boolean {
  const clean = rawAnswer.trim().toUpperCase();
  switch (puzzleId) {
    case 'puzzle-cipher':
      return clean === 'PORT_00_ECHO' || clean === 'PORT 00 ECHO';
    case 'puzzle-hex':
      return clean === 'GLITCH';
    case 'puzzle-vault':
      return clean === '1997-04';
    default:
      return false;
  }
}
