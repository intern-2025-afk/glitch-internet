import type { DiscoveryEngine, DiscoverySnapshot } from '../engines/DiscoveryEngine.ts';
import type { ClientStorage } from '../engines/storage.ts';
import type { Disposable, Unsubscribe } from '../engines/types.ts';
import { CLUE_GRAPH, type ClueDefinition, type MysteryLayer } from './ClueRegistry.ts';
import { createProgressionEngine } from './ProgressionEngine.ts';

export interface NarrativeSnapshot {
  currentLayer: MysteryLayer;
  discoveredClues: Readonly<Record<string, number>>;
  unlockedRewards: readonly string[];
  mainDiscoveredCount: number;
  mainTotalCount: number;
  optionalDiscoveredCount: number;
  optionalTotalCount: number;
  recentClueIds: readonly string[];
}

export interface NarrativeEngine extends Disposable {
  init(): void;
  getSnapshot(): NarrativeSnapshot;
  evaluate(discoverySnapshot?: DiscoverySnapshot): void;
  hasClue(clueId: string): boolean;
  hasUnlock(unlockId: string): boolean;
  getClues(): readonly ClueDefinition[];
  reset(): void;
  subscribe(listener: (snap: NarrativeSnapshot) => void): Unsubscribe;
}

export function createNarrativeEngine(
  discovery: DiscoveryEngine,
  storage?: ClientStorage,
): NarrativeEngine {
  const progression = createProgressionEngine(storage);
  const listeners = new Set<(snap: NarrativeSnapshot) => void>();
  let unsubDiscovery: Unsubscribe | null = null;

  const buildSnapshot = (): NarrativeSnapshot => {
    const discovered = progression.getDiscoveredMap();
    const mainClues = CLUE_GRAPH.filter((c) => !c.optional);
    const optClues = CLUE_GRAPH.filter((c) => c.optional);
    const recentClueIds = Object.entries(discovered)
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id);

    return {
      currentLayer: progression.getCurrentLayer(),
      discoveredClues: { ...discovered },
      unlockedRewards: progression.getUnlockedRewards(),
      mainDiscoveredCount: mainClues.filter((c) => Boolean(discovered[c.id])).length,
      mainTotalCount: mainClues.length,
      optionalDiscoveredCount: optClues.filter((c) => Boolean(discovered[c.id])).length,
      optionalTotalCount: optClues.length,
      recentClueIds,
    };
  };

  let currentSnap = buildSnapshot();

  const emit = () => {
    currentSnap = buildSnapshot();
    listeners.forEach((l) => l(currentSnap));
  };

  const evaluateAndEmit = (snap: DiscoverySnapshot = discovery.getSnapshot()) => {
    const result = progression.evaluate(snap);
    currentSnap = buildSnapshot();
    if (result.newlyUnlockedClueIds.length > 0) {
      listeners.forEach((l) => l(currentSnap));
    }
  };

  return {
    init() {
      evaluateAndEmit(discovery.getSnapshot());
      if (!unsubDiscovery) {
        unsubDiscovery = discovery.subscribe((snap) => {
          evaluateAndEmit(snap);
        });
      }
    },

    dispose() {
      unsubDiscovery?.();
      unsubDiscovery = null;
      listeners.clear();
    },

    getSnapshot() {
      return currentSnap;
    },

    evaluate(snap) {
      evaluateAndEmit(snap ?? discovery.getSnapshot());
    },

    hasClue(clueId) {
      return progression.hasClue(clueId);
    },

    hasUnlock(unlockId) {
      return progression.hasUnlock(unlockId);
    },

    getClues() {
      return CLUE_GRAPH;
    },

    reset() {
      progression.reset();
      emit();
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(currentSnap);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

