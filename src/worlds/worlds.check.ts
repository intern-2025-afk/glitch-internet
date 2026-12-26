import { createDiscoveryEngine } from '../engines/discoveryEngineImpl.ts';
import type { ClientStorage } from '../engines/storage.ts';
import { ARCHIVE_DOCUMENTS } from './archive/archiveData.ts';
import { ARCHIVE_PUZZLES, validateArchivePuzzle } from './archive/archivePuzzles.ts';
import { LOST_DIRECTORY } from './lost/lostDirectory.ts';
import { computeSignalStrength, SIGNAL_TRANSMISSIONS } from './signal/signalData.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`worlds.check failed: ${msg}`);
}

function createMemoryStorage(): ClientStorage {
  const map = new Map<string, string>();
  return {
    read<T>(key: string, fallback: T): T {
      const raw = map.get(key);
      return raw === undefined ? fallback : (JSON.parse(raw) as T);
    },
    write<T>(key: string, value: T): boolean {
      map.set(key, JSON.stringify(value));
      return true;
    },
    remove(key: string): void {
      map.delete(key);
    },
  };
}

assert(LOST_DIRECTORY.length >= 20, 'LOST directory should contain at least 20 entries');
assert(
  LOST_DIRECTORY.some((e) => e.unexpectedDestination),
  'LOST directory should include unexpected cross-world redirects',
);

assert(ARCHIVE_DOCUMENTS.length >= 12, 'ARCHIVE should contain at least 12 documents');
assert(ARCHIVE_PUZZLES.length >= 3, 'ARCHIVE should contain at least 3 puzzles');

assert(validateArchivePuzzle('puzzle-cipher', 'PORT_00_ECHO'), 'puzzle-cipher accepts PORT_00_ECHO');
assert(!validateArchivePuzzle('puzzle-cipher', 'WRONG'), 'puzzle-cipher rejects WRONG');
assert(validateArchivePuzzle('puzzle-hex', 'glitch'), 'puzzle-hex accepts glitch');
assert(validateArchivePuzzle('puzzle-vault', '1997-04'), 'puzzle-vault accepts 1997-04');

assert(SIGNAL_TRANSMISSIONS.length >= 6, 'SIGNAL should include at least 6 transmissions');
const lockCheck = computeSignalStrength(3.14);
assert(lockCheck.locked && lockCheck.strength === 100, 'SIGNAL locks at 3.14 MHz');
const noiseCheck = computeSignalStrength(11.5);
assert(!noiseCheck.locked && noiseCheck.strength === 0, 'SIGNAL unlocks away from carriers');

const discovery = createDiscoveryEngine(createMemoryStorage());
discovery.init();
discovery.markDiscovered({ id: 'test-node', uri: 'void://monolith', depth: 1 });
discovery.markDiscovered({ id: 'test-node', uri: 'void://monolith', depth: 1 });
assert(discovery.hasDiscovered('test-node'), 'discovery records node');
assert(discovery.getSnapshot().records.length === 1, 'discovery deduplicates records');
discovery.dispose();

console.log('worlds.check.ts: all assertions passed');

