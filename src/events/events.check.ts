import { createEventEngine } from '../engines/eventEngineImpl.ts';
import { createRandomEventEngine } from '../engines/randomEventEngineImpl.ts';
import type { ClientStorage } from '../engines/storage.ts';
import { buildAnomalyCatalog } from './AnomalyCatalog.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`events.check failed: ${msg}`);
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

// 1. EventEngine basic emit / once / isolation
const bus = createEventEngine();
bus.init();
let onceCount = 0;
bus.once('glitch:burst', () => {
  onceCount += 1;
});
bus.emit('glitch:burst', { intensity: 0.5, durationMs: 100 });
bus.emit('glitch:burst', { intensity: 0.5, durationMs: 100 });
assert(onceCount === 1, 'once listener fires exactly once');

// 2. Catalog completeness (>= 20 unique definitions, all 13 original IDs preserved, all 5 categories)
const catalog = buildAnomalyCatalog(bus);
assert(catalog.length >= 20, `expected >= 20 event definitions, got ${catalog.length}`);

const uniqueIds = new Set(catalog.map((d) => d.id));
assert(uniqueIds.size === catalog.length, 'all event IDs are unique');

const originalIds = [
  'sig-anom-0314',
  'sig-anom-ghost-band',
  'sig-anom-subsurface',
  'sys-anom-clock-skew',
  'sys-anom-orphan-proc',
  'sys-anom-vault-echo',
  'sys-anom-microtear',
  'world-anom-void-shift',
  'world-anom-lost-ghost',
  'world-anom-archive-flicker',
  'world-anom-dream-inversion',
  'world-anom-error-bleed',
  'secret-anom-meridien-awake',
];
for (const origId of originalIds) {
  assert(uniqueIds.has(origId), `preserved original event ${origId}`);
}

for (const category of ['signal', 'system', 'world', 'narrative', 'secret'] as const) {
  assert(catalog.some((e) => e.category === category), `has ${category} anomalies`);
}

for (const desc of catalog) {
  assert(desc.id.trim().length > 0, 'non-empty event id');
  assert(desc.cooldownMs > 0, `${desc.id} has valid cooldown`);
  assert((desc.durationMs ?? 0) > 0, `${desc.id} has valid expiration duration`);
  assert(typeof desc.onTrigger === 'function', `${desc.id} has consequence handler`);
}

// 3. Corrupted storage resilience & engine initialization
const storage = createMemoryStorage();
storage.write('events:state:v1', { lastTriggeredAt: { bad: 'nope' }, completedOneShots: [123, 'ok'] });

const randomEngine = createRandomEventEngine({
  eventEngine: bus,
  storage,
  globalMinGapMs: 0,
  rng: () => 0.95,
});
randomEngine.init();
catalog.forEach((d) => randomEngine.register(d));

// Track consequences across subsystems
const triggeredIds: string[] = [];
const expiredIds: string[] = [];
const statusEvents: Array<{ code: string; label: string }> = [];
const signalEvents: Array<{ freqMhz: number; callsign: string }> = [];
const worldEvents: Array<{ world: string; alteredState: string }> = [];
const logEvents: Array<{ target: string }> = [];
const terminalWhispers: Array<{ text: string }> = [];

bus.on('anomaly:triggered', (p) => triggeredIds.push(p.anomalyId));
bus.on('anomaly:expired', (p) => expiredIds.push(p.anomalyId));
bus.on('system:status', (p) => statusEvents.push({ code: p.code, label: p.label }));
bus.on('signal:anomaly', (p) => signalEvents.push({ freqMhz: p.freqMhz, callsign: p.callsign }));
bus.on('world:anomaly', (p) => worldEvents.push({ world: p.world, alteredState: p.alteredState }));
bus.on('connection:log', (p) => logEvents.push({ target: p.target }));
bus.on('terminal:whisper', (p) => terminalWhispers.push({ text: p.text }));

// 4. Discovery-triggered & persistOnce enforcement (existing + new narrative resonance)
randomEngine.notifyCluesUnlocked(['clue-vault-seal']);
assert(triggeredIds.includes('sys-anom-vault-echo'), 'discovery-triggered anomaly fires');
randomEngine.notifyCluesUnlocked(['clue-vault-seal']);
assert(
  triggeredIds.filter((id) => id === 'sys-anom-vault-echo').length === 1,
  'persistOnce prevents duplicate firing',
);

// New narrative discovery trigger + consequences
randomEngine.setContext({
  discoveredClues: { 'clue-archive-cipher': Date.now() },
});
randomEngine.notifyCluesUnlocked(['clue-archive-cipher']);
assert(triggeredIds.includes('nar-anom-cipher-resonance'), 'nar-anom-cipher-resonance fires');
assert(statusEvents.some((s) => s.code === 'ARC-01'), 'nar-anom-cipher-resonance updates SystemStatus');
assert(terminalWhispers.some((w) => w.text.includes('PORT_00_ECHO')), 'nar-anom-cipher-resonance whispers to Terminal');

// New signal discovery trigger gated by prerequisiteClues
assert(
  randomEngine.triggerNow('sig-anom-1997-mirror') === null,
  'sig-anom-1997-mirror blocked until prerequisite clue-lost-ring is met',
);
randomEngine.setContext({
  discoveredClues: {
    'clue-archive-cipher': Date.now(),
    'clue-lost-ring': Date.now(),
    'clue-mirror-desync': Date.now(),
  },
  mysteryLayer: 2,
});
randomEngine.notifyCluesUnlocked(['clue-mirror-desync']);
assert(triggeredIds.includes('sig-anom-1997-mirror'), 'sig-anom-1997-mirror fires once prerequisite met');
assert(signalEvents.some((s) => s.callsign === 'MIRROR_07_SYNC'), 'sig-anom-1997-mirror emits 19.97 MHz anomaly');

// New rare secret event gated by optional secret prerequisites
assert(
  randomEngine.triggerNow('secret-anom-zero-choir') === null,
  'secret-anom-zero-choir blocked without optional prerequisites',
);
randomEngine.setContext({
  discoveredClues: {
    'clue-archive-cipher': Date.now(),
    'clue-lost-ring': Date.now(),
    'clue-mirror-desync': Date.now(),
    'clue-opt-knock': Date.now(),
    'clue-opt-supervisor': Date.now(),
  },
  discoveryCount: 5,
  mysteryLayer: 2,
});
assert(
  randomEngine.triggerNow('secret-anom-zero-choir') !== null,
  'secret-anom-zero-choir fires when prerequisites met',
);
assert(
  worldEvents.some((w) => w.world === 'void' && w.alteredState === 'ECHO_CHOIR'),
  'secret-anom-zero-choir alters void world state',
);
assert(logEvents.some((l) => l.target.includes('echo-well')), 'secret-anom-zero-choir logs connection entry');

// Reload persistence check
const reloaded = createRandomEventEngine({ eventEngine: bus, storage, globalMinGapMs: 0 });
reloaded.init();
catalog.forEach((d) => reloaded.register(d));
reloaded.notifyCluesUnlocked(['clue-vault-seal']);
assert(
  triggeredIds.filter((id) => id === 'sys-anom-vault-echo').length === 1,
  'persistOnce survives reload',
);

// 5. Location & reducedFx checks (new world-anom-lab-scramble + sig-anom-404-bleed)
randomEngine.setContext({ activeWorld: 'lab', activeUri: 'glitch://lab', reducedFx: true });
let burstCount = 0;
bus.on('glitch:burst', () => {
  burstCount += 1;
});
assert(randomEngine.triggerNow('world-anom-lab-scramble') !== null, 'world-anom-lab-scramble triggers');
assert(
  worldEvents.some((w) => w.world === 'lab' && w.alteredState === 'OPTICAL_MASK_TRACE'),
  'world-anom-lab-scramble emits lab anomaly',
);
randomEngine.triggerNow('sys-anom-microtear');
assert(burstCount === 0, 'reducedFx suppresses glitch:burst');

// 6. Multi-stage chain check
randomEngine.register({
  id: 'chain-parent-test',
  category: 'signal',
  triggerKind: 'random',
  weight: 1,
  cooldownMs: 1000,
  durationMs: 2000,
  followUpEventId: 'chain-child-test',
  followUpDelayMs: 0,
});
randomEngine.register({
  id: 'chain-child-test',
  category: 'system',
  triggerKind: 'chain',
  weight: 1,
  cooldownMs: 1000,
  durationMs: 2000,
});
randomEngine.triggerNow('chain-parent-test');
assert(triggeredIds.includes('chain-child-test'), 'sequential chain follow-up fires');

// 7. Expiration behavior
assert(randomEngine.getActiveAnomalies().length > 0, 'has active anomalies before tick');
randomEngine.tick(Date.now() + 200000);
assert(randomEngine.getActiveAnomalies().length === 0, 'tick expires old anomalies');
assert(expiredIds.length > 0, 'emits anomaly:expired on expiration');

reloaded.dispose();
randomEngine.dispose();
bus.dispose();
console.log(`events.check.ts: all assertions passed (${catalog.length} catalog definitions verified)`);
