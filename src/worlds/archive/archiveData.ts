export type ArchiveCategory = 'CLASSIFIED' | 'RECOVERED' | 'CORRUPTED' | 'REDACTED' | 'ENCRYPTED';

export interface ArchiveDocument {
  id: string;
  code: string;
  title: string;
  category: ArchiveCategory;
  date: string;
  sector: string;
  integrity: string;
  clearance: string;
  body: string;
}

export const ARCHIVE_DOCUMENTS: readonly ArchiveDocument[] = [
  {
    id: 'doc-01',
    code: 'CLASS-01',
    title: 'DIRECTIVE: PORT 00 CONTAINMENT',
    category: 'CLASSIFIED',
    date: '1997-11-02',
    sector: 'SECTOR_00',
    integrity: '96%',
    clearance: 'TIER-3',
    body: 'Port 00 is not to be bound by public web daemons. Any external host observing glitch:// traffic must be purged from public DNS.',
  },
  {
    id: 'doc-02',
    code: 'CLASS-02',
    title: 'PROJECT CARRIER HANDOFF',
    category: 'CLASSIFIED',
    date: '1997-11-04',
    sector: 'SECTOR_04',
    integrity: '88%',
    clearance: 'TIER-4',
    body: 'Final index partition sealed on year 1997, partition 04. Reference vault key format: YYYY-PP.',
  },
  {
    id: 'doc-03',
    code: 'CLASS-03',
    title: 'NON-EUCLIDEAN BUFFER NOTICE',
    category: 'CLASSIFIED',
    date: '1998-01-19',
    sector: 'DREAM_CACHE',
    integrity: '91%',
    clearance: 'TIER-3',
    body: 'Operators entering dream://stairwell reported looping geometry. Touching shifting seams bypasses the stairwell lock.',
  },
  {
    id: 'doc-04',
    code: 'TXT-01',
    title: 'OPERATOR LOG // NIGHT SHIFT',
    category: 'RECOVERED',
    date: '1997-11-04',
    sector: 'SECTOR_04',
    integrity: '84%',
    clearance: 'PUBLIC',
    body: '03:14 UTC — Sector 04 stopped answering ping requests, yet the partition meter kept climbing. Partition suffix remains 04.',
  },
  {
    id: 'doc-05',
    code: 'TXT-02',
    title: 'INDEX PURGE CHECKLIST',
    category: 'RECOVERED',
    date: '1997-11-06',
    sector: 'LOST_RING',
    integrity: '79%',
    clearance: 'PUBLIC',
    body: 'Twenty-two hosts removed from directory A. Backup ring retained under lost://.',
  },
  {
    id: 'doc-06',
    code: 'TXT-03',
    title: 'FREQUENCY CALIBRATION MEMO',
    category: 'RECOVERED',
    date: '1999-03-11',
    sector: 'SIGNAL_BAND',
    integrity: '93%',
    clearance: 'TIER-1',
    body: 'Strongest sub-surface transmission detected at 03.14 MHz. Secondary anomaly locks near 40.40 MHz.',
  },
  {
    id: 'doc-07',
    code: 'COR-01',
    title: 'HEADER HEX DUMP [PARTIAL]',
    category: 'CORRUPTED',
    date: '1997-11-04',
    sector: 'PORT_00',
    integrity: '41%',
    clearance: 'RESTRICTED',
    body: 'RAW BYTES: 47 4C 49 54 43 48\nDecode the 6-byte ASCII protocol header in Checksum Puzzle 02 to restore the missing footer.',
  },
  {
    id: 'doc-08',
    code: 'COR-02',
    title: 'MIRROR 07 DIFF TRACE',
    category: 'CORRUPTED',
    date: 'UNKNOWN',
    sector: 'MIRROR_07',
    integrity: '34%',
    clearance: 'RESTRICTED',
    body: '0x01: ▓▓▓▓ -> echo\n0x02: clock drift -912ms\n0x03: packet arrived before dispatch.',
  },
  {
    id: 'doc-09',
    code: 'RED-01',
    title: 'INCIDENT REPORT #0049',
    category: 'REDACTED',
    date: '1997-11-04',
    sector: 'SECTOR_04',
    integrity: '67%',
    clearance: 'TIER-4',
    body: 'Witness confirmed [REDACTED] answered on void://monolith at 03:14 UTC. Sealed in archive://vault-04.',
  },
  {
    id: 'doc-10',
    code: 'RED-02',
    title: 'EXTERNAL CRAWLER QUARANTINE',
    category: 'REDACTED',
    date: '2000-02-14',
    sector: 'PERIMETER',
    integrity: '72%',
    clearance: 'TIER-2',
    body: 'Inbound requests from [REDACTED] refused cleanly. External https:// carriers remain permanently severed.',
  },
  {
    id: 'doc-11',
    code: 'RED-03',
    title: 'TAPE ARCHIVE INVENTORY',
    category: 'REDACTED',
    date: '2001-03-18',
    sector: 'COLD_11',
    integrity: '80%',
    clearance: 'TIER-2',
    body: 'Reel #09 contains raw audio drone intended for [REDACTED]. Audio synthesizer module currently offline.',
  },
  {
    id: 'doc-12',
    code: 'ENC-01',
    title: 'INTERCEPTED ROT-13 STRING',
    category: 'ENCRYPTED',
    date: '1997-11-05',
    sector: 'PORT_00',
    integrity: '100%',
    clearance: 'CIPHER',
    body: 'CIPHERTEXT (ROT-13): CBEG_00_RPUB\nHint: Rotate each letter by 13 places (A<->N, B<->O, C<->P...) to recover the 12-character beacon callsign.',
  },
  {
    id: 'doc-13',
    code: 'ENC-02',
    title: 'SUB-HARMONIC KEY TABLE',
    category: 'ENCRYPTED',
    date: '1998-09-09',
    sector: 'SIGNAL_BAND',
    integrity: '77%',
    clearance: 'CIPHER',
    body: 'LOCK_BANDS: 03.14 / 19.97 / 40.40 / 58.20 / 77.70 / 99.04 MHz.',
  },
];

export const UNLOCKABLE_ARCHIVE_DOCUMENTS: ReadonlyArray<
  ArchiveDocument & { requiredUnlock: string }
> = [
  {
    id: 'doc-14',
    code: 'CLASS-04',
    title: 'KESTREL HANDOFF MEMORANDUM',
    category: 'CLASSIFIED',
    date: '1997-11-04',
    sector: 'VAULT_04',
    integrity: '100%',
    clearance: 'TIER-5',
    requiredUnlock: 'unlock-vault-addendum',
    body:
      'SIGNED: M. KESTREL — 1997-11-04T03:14:09Z\nSector 04 was not lost to hardware failure. We severed the public root deliberately before automated crawlers could purge the orphan domains.',
  },
  {
    id: 'doc-15',
    code: 'CLASS-05',
    title: 'PROJECT MERIDIEN // THE SEVENTH ROOT',
    category: 'CLASSIFIED',
    date: '1997-11-05',
    sector: 'MERIDIEN',
    integrity: '100%',
    clearance: 'ROOT',
    requiredUnlock: 'unlock-meridien-archive',
    body:
      'FINAL RECORD: GLITCH://INTERNET is the concealed seventh carrier root. Every distortion, fault register, and negative -912ms echo exists to shield unindexed human archives from deletion. Hidden carrier unlocked at 11.04 MHz (`signal://`) and `meridien` inside `glitch://terminal`.',
  },
];

export function getArchiveDocuments(unlockedRewards: readonly string[]): ArchiveDocument[] {
  const extras = UNLOCKABLE_ARCHIVE_DOCUMENTS.filter((doc) =>
    unlockedRewards.includes(doc.requiredUnlock),
  );
  return [...ARCHIVE_DOCUMENTS, ...extras];
}
