import { createNamespacedStorage, type ClientStorage } from '../engines/storage.ts';
import type { DiscoveryEngine } from '../engines/DiscoveryEngine.ts';
import { validateArchivePuzzle } from '../worlds/archive/archivePuzzles.ts';

export type TerminalPuzzleId = 'puz-port00' | 'puz-cipher' | 'puz-lastdoor';

export interface TerminalPuzzleState {
  solved: Record<TerminalPuzzleId, boolean>;
  knockCount: number;
}

export interface TerminalPuzzleEngine {
  isSolved(id: TerminalPuzzleId): boolean;
  getSolvedIds(): TerminalPuzzleId[];
  getKnockCount(): number;
  incrementKnock(): number;
  attemptPortLock(freqInput: string, discovery: DiscoveryEngine): { solved: boolean; message: string; unlockUri?: string };
  attemptCipherDecode(answer: string, discovery: DiscoveryEngine): { solved: boolean; message: string; unlockUri?: string };
  attemptLastDoor(keyInput: string, discovery: DiscoveryEngine): { solved: boolean; message: string; unlockUri?: string };
}

const PUZZLE_KEY = 'terminal:puzzles';

export function createTerminalPuzzleEngine(
  storage: ClientStorage = createNamespacedStorage('glitch://'),
): TerminalPuzzleEngine {
  const initial = storage.read<TerminalPuzzleState>(PUZZLE_KEY, {
    solved: {
      'puz-port00': false,
      'puz-cipher': false,
      'puz-lastdoor': false,
    },
    knockCount: 0,
  });

  let state: TerminalPuzzleState = {
    solved: {
      'puz-port00': Boolean(initial.solved?.['puz-port00']),
      'puz-cipher': Boolean(initial.solved?.['puz-cipher']),
      'puz-lastdoor': Boolean(initial.solved?.['puz-lastdoor']),
    },
    knockCount: Number(initial.knockCount) || 0,
  };

  const persist = () => {
    storage.write(PUZZLE_KEY, state);
  };

  return {
    isSolved(id) {
      return state.solved[id];
    },

    getSolvedIds() {
      return (Object.keys(state.solved) as TerminalPuzzleId[]).filter((k) => state.solved[k]);
    },

    getKnockCount() {
      return state.knockCount;
    },

    incrementKnock() {
      state = { ...state, knockCount: state.knockCount + 1 };
      persist();
      return state.knockCount;
    },

    attemptPortLock(freqInput, discovery) {
      const clean = freqInput.trim().toLowerCase().replace(/mhz/g, '').trim();
      const num = Number(clean);
      if (Number.isFinite(num) && Math.abs(num - 3.14) < 0.02) {
        state = { ...state, solved: { ...state.solved, 'puz-port00': true } };
        persist();
        discovery.markDiscovered({ id: 'terminal:puzzle:port00', uri: 'signal://port-00', depth: 2 });
        discovery.markDiscovered({ id: 'signal:sig-port00', uri: 'signal://port-00', depth: 2 });
        return {
          solved: true,
          message: 'CARRIER LOCKED AT 03.14 MHz. Sub-surface beacon signal://port-00 unlocked.',
          unlockUri: 'signal://port-00',
        };
      }
      return {
        solved: false,
        message: 'NO CARRIER LOCK. Check SIGNAL:// or ARCHIVE TXT-03 for the sub-surface MHz frequency.',
      };
    },

    attemptCipherDecode(answer, discovery) {
      const clean = answer.trim().toUpperCase();
      if (validateArchivePuzzle('puzzle-cipher', clean) || clean === 'CBEG_00_RPUB') {
        state = { ...state, solved: { ...state.solved, 'puz-cipher': true } };
        persist();
        discovery.markDiscovered({ id: 'archive:puzzle-cipher', uri: 'signal://port-00', depth: 2 });
        discovery.markDiscovered({ id: 'terminal:puzzle:cipher', uri: 'archive://', depth: 2 });
        return {
          solved: true,
          message: 'ROT-13 DECRYPTED -> PORT_00_ECHO. Archive cipher puzzle #1 verified.',
          unlockUri: 'signal://port-00',
        };
      }
      if (validateArchivePuzzle('puzzle-hex', clean)) {
        state = { ...state, solved: { ...state.solved, 'puz-cipher': true } };
        persist();
        discovery.markDiscovered({ id: 'archive:puzzle-hex', uri: 'void://monolith', depth: 2 });
        discovery.markDiscovered({ id: 'terminal:puzzle:cipher', uri: 'void://monolith', depth: 2 });
        return {
          solved: true,
          message: 'HEX HEADER VERIFIED -> GLITCH. Route void://monolith unlocked.',
          unlockUri: 'void://monolith',
        };
      }
      return {
        solved: false,
        message: 'DECRYPTION REJECTED. Try ROT-13 from ENC-01 or hex tag from COR-01.',
      };
    },

    attemptLastDoor(keyInput, discovery) {
      const clean = keyInput.trim().toUpperCase();
      if (validateArchivePuzzle('puzzle-vault', clean) || clean === '1997-04@03.14') {
        state = { ...state, solved: { ...state.solved, 'puz-lastdoor': true } };
        persist();
        discovery.markDiscovered({ id: 'archive:puzzle-vault', uri: 'archive://vault-04', depth: 3 });
        discovery.markDiscovered({ id: 'terminal:puzzle:lastdoor', uri: 'archive://vault-04', depth: 3 });
        return {
          solved: true,
          message: 'SEAL BROKEN. Partition key verified -> archive://vault-04 unlocked.',
          unlockUri: 'archive://vault-04',
        };
      }
      return {
        solved: false,
        message: 'SEAL HELD. Combine incident year + sector partition (YYYY-PP) from ARCHIVE://.',
      };
    },
  };
}

