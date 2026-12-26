import { createDiscoveryEngine } from '../engines/discoveryEngineImpl.ts';
import type { ClientStorage } from '../engines/storage.ts';
import { resolveBrowserRoute } from '../router/routes.ts';
import { getArchiveDocuments } from '../worlds/archive/archiveData.ts';
import { getSignalTransmissions } from '../worlds/signal/signalData.ts';
import { CLUE_GRAPH, getClueById } from './ClueRegistry.ts';
import { createNarrativeEngine } from './NarrativeEngine.ts';
import { createProgressionEngine } from './ProgressionEngine.ts';
import { UNLOCK_REGISTRY } from './UnlockRegistry.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`narrative.check failed: ${msg}`);
}

function createMemoryStorage(): ClientStorage {
  const map = new Map<string, string>();
  return {
    read<T>(key: string, fallback: T): T {
      const raw = map.get(key);
      if (raw === undefined) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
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

// 1. Structural graph checks (>=12 clues, >=6 cross-world links, >=5 unlocks, >=2 optionals)
assert(CLUE_GRAPH.length >= 12, 'at least 12 clues');
assert(UNLOCK_REGISTRY.length >= 5, 'at least 5 unlocks');
assert(CLUE_GRAPH.filter((c) => c.optional).length >= 2, 'at least 2 optional clues');

let crossWorldEdges = 0;
for (const clue of CLUE_GRAPH) {
  for (const relId of clue.relatedClues) {
    const rel = getClueById(relId);
    assert(rel, `related clue ${relId} exists`);
    if (rel.originWorld !== clue.originWorld) crossWorldEdges += 1;
  }
}
assert(crossWorldEdges >= 6, 'at least 6 cross-world clue relationships');

// Journal route resolves cleanly
const journalRoute = resolveBrowserRoute('glitch://journal');
assert(journalRoute.status === 'indexed' && journalRoute.nodeId === 'journal', 'glitch://journal indexed');

// 2. Corrupted storage tolerance
const corruptStorage = createMemoryStorage();
corruptStorage.write('mystery:progression:v1', {
  version: 99,
  discoveredClues: { unknown_clue: 123, 'clue-lost-ring': 'not-a-number', 'clue-void-drift': -10 },
});
const corruptProg = createProgressionEngine(corruptStorage);
assert(Object.keys(corruptProg.getDiscoveredMap()).length === 0, 'sanitizes corrupted progression state');

// 3. Prerequisites enforcement & progression chains (without optional secrets!)
const storage = createMemoryStorage();
const discovery = createDiscoveryEngine(storage);
discovery.init();
const narrative = createNarrativeEngine(discovery, storage);
narrative.init();

assert(narrative.getSnapshot().currentLayer === 1, 'starts at Layer 1');

// Trying to trigger Layer 2 clue-signal-port00 before prerequisite clue-archive-cipher
discovery.recordVisit('signal://port-00');
assert(!narrative.hasClue('clue-signal-port00'), 'prerequisite enforced for clue-signal-port00');

// Satisfy prerequisite clue-archive-cipher -> both Layer 1 and chained Layer 2 unlock cleanly
discovery.markDiscovered({ id: 'archive:puzzle-cipher', uri: 'signal://port-00', depth: 2 });
assert(narrative.hasClue('clue-archive-cipher'), 'clue-archive-cipher unlocked');
assert(narrative.hasClue('clue-signal-port00'), 'clue-signal-port00 unlocked once prerequisite satisfied');
assert(narrative.getSnapshot().currentLayer === 2, 'promoted to Layer 2');

// Duplicate discovery idempotence
const firstTs = narrative.getSnapshot().discoveredClues['clue-archive-cipher'];
discovery.markDiscovered({ id: 'archive:puzzle-cipher', uri: 'signal://port-00', depth: 2 });
assert(
  narrative.getSnapshot().discoveredClues['clue-archive-cipher'] === firstTs,
  'duplicate discovery does not overwrite timestamp',
);

// Complete Chain A -> vault seal & CLASS-04 unlock
discovery.markDiscovered({ id: 'archive:puzzle-vault', uri: 'archive://vault-04', depth: 3 });
assert(narrative.hasClue('clue-vault-seal'), 'clue-vault-seal unlocked');
assert(narrative.hasUnlock('unlock-vault-addendum'), 'unlock-vault-addendum active');
assert(
  getArchiveDocuments(narrative.getSnapshot().unlockedRewards).some((d) => d.code === 'CLASS-04'),
  'CLASS-04 added to archive documents',
);

// Complete Chain B -> error decay -> hex -> void monolith
discovery.recordVisit('error://checksum-rot');
discovery.markDiscovered({ id: 'archive:puzzle-hex', uri: 'void://monolith', depth: 2 });
discovery.recordVisit('void://monolith');
assert(narrative.hasClue('clue-void-monolith'), 'clue-void-monolith unlocked');
assert(narrative.hasUnlock('unlock-void-beacon'), 'unlock-void-beacon active');

// Complete Chain C -> lost -> dream -> mirror -> triggers Layer 3 Truth WITHOUT optional secrets!
discovery.recordVisit('lost://');
discovery.markDiscovered({ id: 'dream-seam', uri: 'dream://deep-sleep', depth: 2 });
discovery.recordVisit('lost://entry/mirror-seven-node');
assert(narrative.hasClue('clue-mirror-desync'), 'clue-mirror-desync unlocked');
assert(narrative.hasClue('clue-truth-meridien'), 'Layer 3 Truth unlocked without optional secrets');
assert(narrative.getSnapshot().currentLayer === 3, 'promoted to Layer 3');

// Verify Layer 3 real unlocks
const rewards = narrative.getSnapshot().unlockedRewards;
assert(
  getArchiveDocuments(rewards).some((d) => d.code === 'CLASS-05'),
  'CLASS-05 added to archive documents',
);
assert(
  getSignalTransmissions(rewards).some((t) => t.callsign === 'KESTREL_REFUGE'),
  'KESTREL_REFUGE added to signal transmissions',
);
assert(narrative.hasUnlock('unlock-secret-command-meridien'), 'meridien command unlocked');

// Optional secrets still independently discoverable
discovery.markDiscovered({ id: 'lab:exported', uri: 'glitch://lab', depth: 2 });
discovery.markDiscovered({ id: 'terminal:secret:knock3', uri: 'void://echo-well', depth: 2 });
discovery.markDiscovered({ id: 'terminal:secret:0000', uri: 'error://kernel-panic', depth: 2 });
assert(narrative.getSnapshot().optionalDiscoveredCount === 3, 'all 3 optional secrets discoverable');

// Reload persistence check
const reloadedDiscovery = createDiscoveryEngine(storage);
reloadedDiscovery.init();
const reloadedNarrative = createNarrativeEngine(reloadedDiscovery, storage);
reloadedNarrative.init();
assert(reloadedNarrative.getSnapshot().currentLayer === 3, 'Layer 3 persists across reloads');
assert(reloadedNarrative.hasClue('clue-truth-meridien'), 'clues survive reload');

narrative.dispose();
reloadedNarrative.dispose();
discovery.dispose();
reloadedDiscovery.dispose();
console.log('narrative.check.ts: all assertions passed');

