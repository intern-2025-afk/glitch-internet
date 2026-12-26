import { commitOptimistic } from '../utils/optimisticState.ts';
import { createNamespacedStorage, type ClientStorage } from './storage.ts';
import type {
  DiscoveryEngine,
  DiscoveryRecord,
  DiscoverySnapshot,
} from './DiscoveryEngine.ts';

const DISCOVERY_KEY = 'discovery:snapshot';

export function createDiscoveryEngine(
  storage: ClientStorage = createNamespacedStorage('glitch://'),
): DiscoveryEngine {
  const saved = storage.read<DiscoverySnapshot>(DISCOVERY_KEY, {
    visitedUris: [],
    records: [],
  });

  let snapshot: DiscoverySnapshot = {
    visitedUris: Array.isArray(saved.visitedUris) ? saved.visitedUris : [],
    records: Array.isArray(saved.records) ? saved.records : [],
  };

  const listeners = new Set<(snap: DiscoverySnapshot) => void>();

  const emitSnapshot = () => {
    const copy: DiscoverySnapshot = {
      visitedUris: [...snapshot.visitedUris],
      records: snapshot.records.map((r) => ({ ...r })),
    };
    listeners.forEach((l) => l(copy));
  };

  const applyAndPersist = (next: DiscoverySnapshot) => {
    commitOptimistic({
      snapshotPrev: () => snapshot,
      apply: () => {
        snapshot = next;
        emitSnapshot();
      },
      persist: () => storage.write(DISCOVERY_KEY, snapshot),
      rollback: (prev) => {
        snapshot = prev;
        emitSnapshot();
      },
    });
  };

  return {
    id: 'discovery-engine',

    init() {
      // Loaded synchronously from client storage on creation.
    },

    dispose() {
      listeners.clear();
    },

    getSnapshot() {
      return snapshot;
    },

    hasDiscovered(id) {
      return snapshot.records.some((r) => r.id === id);
    },

    recordVisit(uri) {
      if (snapshot.visitedUris.includes(uri)) return;
      applyAndPersist({
        ...snapshot,
        visitedUris: [...snapshot.visitedUris, uri],
      });
    },

    markDiscovered(record: Omit<DiscoveryRecord, 'discoveredAt'>) {
      if (snapshot.records.some((r) => r.id === record.id)) return;
      const nextRecord: DiscoveryRecord = {
        ...record,
        discoveredAt: Date.now(),
      };
      const visited = snapshot.visitedUris.includes(record.uri)
        ? snapshot.visitedUris
        : [...snapshot.visitedUris, record.uri];
      applyAndPersist({
        visitedUris: visited,
        records: [...snapshot.records, nextRecord],
      });
    },

    reset() {
      applyAndPersist({ visitedUris: [], records: [] });
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(snapshot);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
