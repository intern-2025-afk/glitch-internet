import type { DiscoverySnapshot } from '../engines/DiscoveryEngine.ts';
import { createNamespacedStorage, type ClientStorage } from '../engines/storage.ts';
import { commitOptimistic } from '../utils/optimisticState.ts';
import { CLUE_GRAPH, type ClueDefinition, type MysteryLayer } from './ClueRegistry.ts';

const PROGRESSION_KEY = 'mystery:progression:v1';

export interface PersistedProgressionState {
  version: 1;
  discoveredClues: Record<string, number>;
}

export interface ProgressionEvaluation {
  discoveredClues: Record<string, number>;
  unlockedRewards: readonly string[];
  currentLayer: MysteryLayer;
  newlyUnlockedClueIds: readonly string[];
}

export interface ProgressionEngine {
  getDiscoveredMap(): Readonly<Record<string, number>>;
  hasClue(clueId: string): boolean;
  hasUnlock(unlockId: string): boolean;
  getUnlockedRewards(): readonly string[];
  getCurrentLayer(): MysteryLayer;
  evaluate(snapshot: DiscoverySnapshot): ProgressionEvaluation;
  reset(): void;
}

function sanitizePersisted(raw: unknown): PersistedProgressionState {
  const clean: Record<string, number> = {};
  if (raw && typeof raw === 'object' && 'discoveredClues' in raw) {
    const map = (raw as { discoveredClues?: unknown }).discoveredClues;
    if (map && typeof map === 'object') {
      for (const [key, val] of Object.entries(map)) {
        if (
          CLUE_GRAPH.some((c) => c.id === key) &&
          typeof val === 'number' &&
          Number.isFinite(val) &&
          val > 0
        ) {
          clean[key] = val;
        }
      }
    }
  }
  return { version: 1, discoveredClues: clean };
}

function triggerMatches(clue: ClueDefinition, snapshot: DiscoverySnapshot): boolean {
  if (clue.trigger.autoWhenPrerequisitesMet) {
    return clue.prerequisites.length > 0;
  }
  if (clue.trigger.discoveryIds?.some((id) => snapshot.records.some((r) => r.id === id))) {
    return true;
  }
  if (clue.trigger.visitedUris?.some((uri) => snapshot.visitedUris.includes(uri))) {
    return true;
  }
  return false;
}

export function createProgressionEngine(
  storage: ClientStorage = createNamespacedStorage('glitch://'),
): ProgressionEngine {
  let state = sanitizePersisted(storage.read<unknown>(PROGRESSION_KEY, null));

  const computeUnlocks = (discovered: Record<string, number>): string[] => {
    const rewards = new Set<string>();
    for (const clue of CLUE_GRAPH) {
      if (!discovered[clue.id]) continue;
      clue.unlockRewards.forEach((r) => rewards.add(r));
    }
    return [...rewards];
  };

  const computeLayer = (discovered: Record<string, number>): MysteryLayer => {
    if (discovered['clue-truth-meridien']) return 3;
    const hasLayer2 = CLUE_GRAPH.some((c) => !c.optional && c.layer === 2 && discovered[c.id]);
    return hasLayer2 ? 2 : 1;
  };

  return {
    getDiscoveredMap() {
      return state.discoveredClues;
    },

    hasClue(clueId) {
      return Boolean(state.discoveredClues[clueId]);
    },

    hasUnlock(unlockId) {
      return computeUnlocks(state.discoveredClues).includes(unlockId);
    },

    getUnlockedRewards() {
      return computeUnlocks(state.discoveredClues);
    },

    getCurrentLayer() {
      return computeLayer(state.discoveredClues);
    },

    evaluate(snapshot) {
      const nextMap = { ...state.discoveredClues };
      const newlyUnlocked: string[] = [];

      // Fixed-point pass so chained prerequisites unlock deterministically in one evaluation
      let changed = true;
      while (changed) {
        changed = false;
        for (const clue of CLUE_GRAPH) {
          if (nextMap[clue.id]) continue;
          const prereqsMet = clue.prerequisites.every((pid) => Boolean(nextMap[pid]));
          if (!prereqsMet) continue;
          if (triggerMatches(clue, snapshot)) {
            nextMap[clue.id] = Date.now();
            newlyUnlocked.push(clue.id);
            changed = true;
          }
        }
      }

      if (newlyUnlocked.length > 0) {
        const res = commitOptimistic({
          snapshotPrev: () => state,
          apply: () => {
            state = { version: 1, discoveredClues: nextMap };
          },
          persist: () => storage.write(PROGRESSION_KEY, state),
          rollback: (prev) => {
            state = prev;
          },
        });
        if (!res.committed) {
          return {
            discoveredClues: state.discoveredClues,
            unlockedRewards: computeUnlocks(state.discoveredClues),
            currentLayer: computeLayer(state.discoveredClues),
            newlyUnlockedClueIds: [],
          };
        }
      }

      return {
        discoveredClues: nextMap,
        unlockedRewards: computeUnlocks(nextMap),
        currentLayer: computeLayer(nextMap),
        newlyUnlockedClueIds: newlyUnlocked,
      };
    },

    reset() {
      commitOptimistic({
        snapshotPrev: () => state,
        apply: () => {
          state = { version: 1, discoveredClues: {} };
        },
        persist: () => storage.write(PROGRESSION_KEY, state),
        rollback: (prev) => {
          state = prev;
        },
      });
    },
  };
}

