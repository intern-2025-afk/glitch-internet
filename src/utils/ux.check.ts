import { createBrowserBookmarks } from '../browser/BrowserBookmarks.ts';
import { createAudioEngine } from '../audio/AudioEngine.ts';
import { createDiscoveryEngine } from '../engines/discoveryEngineImpl.ts';
import type { ClientStorage } from '../engines/storage.ts';
import { createTransitionManager } from '../engines/TransitionManager.ts';
import { buildClueSchematicGraph } from '../journal/clueSchematicGraph.ts';
import { CLUE_GRAPH } from '../mystery/ClueRegistry.ts';
import { createProgressionEngine } from '../mystery/ProgressionEngine.ts';
import { createDebounceController } from './debouncedSearch.ts';
import {
  WIREFRAME_OCTAHEDRON,
  createPolygonRingMesh,
  drawWireframeMesh,
} from './canvasWireframe2d.ts';
import {
  computeHoldProgress,
  computeSliderPercent,
  normalizeGaugeValue,
} from './instrumentMath.ts';
import { commitOptimistic, createActionDeduper } from './optimisticState.ts';
import { classifyViewport, getResponsiveWindowBounds } from './responsiveLayout.ts';
import { splitMatchSegments } from './searchTrace.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ux.check failed: ${msg}`);
}

function createFailingWriteStorage(shouldFail: () => boolean): ClientStorage {
  const map = new Map<string, string>();
  return {
    read<T>(key: string, fallback: T): T {
      const raw = map.get(key);
      return raw === undefined ? fallback : (JSON.parse(raw) as T);
    },
    write<T>(key: string, value: T): boolean {
      if (shouldFail()) return false;
      map.set(key, JSON.stringify(value));
      return true;
    },
    remove(key: string): void {
      map.delete(key);
    },
  };
}

// 1. Debounced search timing, cancellation, and stale prevention
const ctrl = createDebounceController<string>(25);
const flushed: string[] = [];
ctrl.schedule('a', (v) => flushed.push(v));
ctrl.schedule('ab', (v) => flushed.push(v));
const latestToken = ctrl.schedule('abc', (v, tok) => {
  if (tok === ctrl.getLatestToken()) flushed.push(v);
});
assert(ctrl.isPending() === true, 'debounce should be pending before timer');
await new Promise((r) => setTimeout(r, 55));
assert(flushed.length === 1 && flushed[0] === 'abc' && latestToken === ctrl.getLatestToken(), 'only latest query flushes');

// Cancelled schedule never fires
ctrl.schedule('cancelled', (v) => flushed.push(v));
ctrl.cancel();
await new Promise((r) => setTimeout(r, 45));
assert(flushed.length === 1 && !ctrl.isPending(), 'cancelled search never resolves');

// Flush triggers immediate execution
ctrl.schedule('now', (v) => flushed.push(v));
assert(ctrl.flush() === true && flushed[1] === 'now', 'flush delivers latest query immediately');

// 2. Optimistic commit + storage failure rollback across engines
let value = 10;
const failRes = commitOptimistic({
  snapshotPrev: () => value,
  apply: () => {
    value = 99;
  },
  persist: () => false,
  rollback: (prev) => {
    value = prev;
  },
});
assert(failRes.committed === false && failRes.rolledBack === true && value === 10, 'commitOptimistic rolls back on persist failure');

const dedupe = createActionDeduper(200);
assert(dedupe('bookmark:add') === true, 'first action accepted');
assert(dedupe('bookmark:add') === false, 'duplicate rapid action suppressed');

let failWrites = false;
const storage = createFailingWriteStorage(() => failWrites);

// Discovery rollback
const discovery = createDiscoveryEngine(storage);
discovery.markDiscovered({ id: 'test:ok', uri: 'void://', depth: 1 });
assert(discovery.hasDiscovered('test:ok') === true, 'discovery persists when storage works');
failWrites = true;
discovery.markDiscovered({ id: 'test:rollback', uri: 'lost://', depth: 1 });
assert(discovery.hasDiscovered('test:rollback') === false, 'discovery rolls back when storage write fails');

// Bookmarks rollback
failWrites = false;
const bookmarks = createBrowserBookmarks(storage);
const countBeforeFail = bookmarks.list().length;
failWrites = true;
bookmarks.add('void://', 'VOID');
assert(bookmarks.list().length === countBeforeFail && !bookmarks.has('void://'), 'bookmark add rolls back when storage fails');

// Audio preferences rollback
const audio = createAudioEngine({ storage });
const volBefore = audio.getSnapshot().prefs.masterVolume;
audio.updatePreferences({ masterVolume: 0.2 });
assert(audio.getSnapshot().prefs.masterVolume === volBefore, 'audio prefs roll back when storage fails');
failWrites = false;
audio.updatePreferences({ masterVolume: 0.2 });
assert(audio.getSnapshot().prefs.masterVolume === 0.2, 'audio prefs commit when storage succeeds');
audio.dispose();

// Progression rollback
failWrites = true;
const progression = createProgressionEngine(storage);
progression.evaluate({ visitedUris: ['lost://'], records: [{ id: 'lost:sector0', uri: 'lost://', discoveredAt: 1, depth: 1 }] });
assert(Object.keys(progression.getDiscoveredMap()).length === 0, 'progression rolls back when storage write fails');

// 3. TransitionManager headless reduced-motion fallback & cleanup
const tm = createTransitionManager();
let completed = false;
tm.runGatewayExit(null, {
  reducedFx: true,
  onComplete: () => {
    completed = true;
  },
});
assert(Boolean(completed) === true, 'TransitionManager completes cleanly without DOM / in reducedFx');
const cancelWorld = tm.runWorldEnter(null, true);
cancelWorld();
tm.dispose();

// 4. Responsive layout helper across all 6 viewport classes
assert(classifyViewport(320) === 'small-mobile', '320 is small-mobile');
assert(classifyViewport(375) === 'standard-mobile', '375 is standard-mobile');
assert(classifyViewport(430) === 'standard-mobile', '430 is standard-mobile');
assert(classifyViewport(480) === 'large-mobile', '480 is large-mobile');
assert(classifyViewport(768) === 'tablet', '768 is tablet');
assert(classifyViewport(1366) === 'laptop', '1366 is laptop');
assert(classifyViewport(1920) === 'desktop', '1920 is desktop');

const sampleApp = {
  id: 'browser' as const,
  code: 'WEB',
  label: 'BROWSER',
  windowTitle: 'GHOST BROWSER // 0.9',
  uri: 'glitch://browser',
  defaultSize: { width: 720, height: 470 },
  minSize: { width: 320, height: 240 },
  summary: 'Sample browser',
};
const mobileWin = getResponsiveWindowBounds(sampleApp, { width: 375, height: 812 }, 1);
assert(mobileWin.x === 10 && mobileWin.width === 355, 'mobile window fills viewport cleanly');
const desktopWin = getResponsiveWindowBounds(sampleApp, { width: 1920, height: 1080 }, 0);
assert(desktopWin.x >= 210 && desktopWin.width === 720, 'desktop window respects rail offset');

// 5. Dependency-free Canvas 2D wireframe fallback projection
const hexRing = createPolygonRingMesh(6, 1.5);
assert(hexRing.vertices.length === 6 && hexRing.edges.length === 6, 'polygon ring mesh matches segment count');
const lastEdge = hexRing.edges[5];
assert(lastEdge?.[0] === 5 && lastEdge?.[1] === 0, 'polygon ring closes loop cleanly');

let moveCount = 0;
let lineCount = 0;
let strokeCount = 0;
const mockCtx = {
  strokeStyle: '',
  lineWidth: 1,
  beginPath() {},
  moveTo(x: number, y: number) {
    assert(Number.isFinite(x) && Number.isFinite(y), 'moveTo receives finite coordinates');
    moveCount += 1;
  },
  lineTo(x: number, y: number) {
    assert(Number.isFinite(x) && Number.isFinite(y), 'lineTo receives finite coordinates');
    lineCount += 1;
  },
  stroke() {
    strokeCount += 1;
  },
} as unknown as CanvasRenderingContext2D;

drawWireframeMesh(mockCtx, WIREFRAME_OCTAHEDRON, {
  cx: 160,
  cy: 90,
  scale: 48,
  rotX: 0.4,
  rotY: 0.7,
  strokeStyle: 'rgba(0, 255, 136, 0.5)',
});
assert(
  moveCount === WIREFRAME_OCTAHEDRON.edges.length &&
    lineCount === WIREFRAME_OCTAHEDRON.edges.length &&
    strokeCount === 1,
  'drawWireframeMesh projects all edges and strokes once',
);

// 6. Phase 2 radial gauge normalization, slider pct, search match trace, and clue schematic
const gValid = normalizeGaugeValue(74, 0, 100);
assert(gValid.valid && gValid.ratio === 0.74 && gValid.display === '74', 'valid gauge reading normalizes cleanly');
const gNaN = normalizeGaugeValue(Number.NaN, 0, 100);
assert(!gNaN.valid && gNaN.ratio === 0 && gNaN.display === '--', 'invalid gauge value degrades to --');
assert(computeSliderPercent(50, 0, 100) === '50.00%', 'slider pct computes exact calibrated fill');

const segs = splitMatchSegments('sector04.cartography.int', 'carto');
assert(
  segs.length === 3 && segs[1]?.match === true && segs[1]?.text === 'carto',
  'splitMatchSegments highlights matched substring cleanly',
);

const schematic = buildClueSchematicGraph(CLUE_GRAPH);
assert(schematic.nodes.length === CLUE_GRAPH.length, 'schematic maps all CLUE_GRAPH nodes');
assert(schematic.edges.length >= 10, 'schematic derives existing prerequisite and related edges');
for (const e of schematic.edges) {
  const fromClue = CLUE_GRAPH.find((c) => c.id === e.fromId);
  const toClue = CLUE_GRAPH.find((c) => c.id === e.toId);
  assert(Boolean(fromClue && toClue), 'every schematic edge points to existing clues');
  const supported =
    e.kind === 'prereq'
      ? toClue!.prerequisites.includes(e.fromId)
      : fromClue!.relatedClues.includes(e.toId) || toClue!.relatedClues.includes(e.fromId);
  assert(supported, `edge ${e.id} must be supported by CLUE_GRAPH`);
}

// 7. Phase 3 press-and-hold progress clamping
assert(computeHoldProgress(-10, 650) === 0, 'hold progress clamps negative elapsed to 0');
assert(computeHoldProgress(325, 650) === 0.5, 'hold progress computes exact half ratio');
assert(computeHoldProgress(900, 650) === 1, 'hold progress clamps completion at 1');

console.log('ux.check.ts: all assertions passed');
