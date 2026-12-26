import { createNamespacedStorage, type ClientStorage } from '../engines/storage.ts';
import type { Unsubscribe } from '../engines/types.ts';
import type { BrowserRouteStatus } from '../router/routes.ts';

export interface HistoryEntry {
  id: string;
  uri: string;
  title: string;
  status: BrowserRouteStatus;
  visitedAt: number;
}

const HISTORY_KEY = 'browser:history';
const MAX_ENTRIES = 60;

export interface BrowserHistory {
  list(): readonly HistoryEntry[];
  record(entry: Omit<HistoryEntry, 'id' | 'visitedAt'>): void;
  search(query: string): readonly HistoryEntry[];
  clear(): void;
  subscribe(listener: (entries: readonly HistoryEntry[]) => void): Unsubscribe;
}

export function createBrowserHistory(
  storage: ClientStorage = createNamespacedStorage('glitch://'),
): BrowserHistory {
  const initial = storage.read<HistoryEntry[]>(HISTORY_KEY, []);
  let entries: HistoryEntry[] = Array.isArray(initial) ? initial.slice(0, MAX_ENTRIES) : [];
  let seq = 1;
  const listeners = new Set<(list: readonly HistoryEntry[]) => void>();

  const persistAndEmit = () => {
    storage.write(HISTORY_KEY, entries);
    const snapshot = entries.map((e) => ({ ...e }));
    listeners.forEach((l) => l(snapshot));
  };

  return {
    list() {
      return entries;
    },

    record(entry) {
      const latest = entries[0];
      if (latest && latest.uri === entry.uri && latest.status === entry.status) {
        entries = [{ ...latest, title: entry.title, visitedAt: Date.now() }, ...entries.slice(1)];
        persistAndEmit();
        return;
      }

      const item: HistoryEntry = {
        id: `hist-${Date.now()}-${seq++}`,
        uri: entry.uri,
        title: entry.title,
        status: entry.status,
        visitedAt: Date.now(),
      };
      entries = [item, ...entries].slice(0, MAX_ENTRIES);
      persistAndEmit();
    },

    search(query) {
      const q = query.trim().toLowerCase();
      if (!q) return entries.slice(0, 8);
      return entries.filter(
        (e) => e.uri.toLowerCase().includes(q) || e.title.toLowerCase().includes(q),
      );
    },

    clear() {
      entries = [];
      persistAndEmit();
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(entries.map((e) => ({ ...e })));
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
