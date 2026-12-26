import { createNamespacedStorage, type ClientStorage } from '../engines/storage.ts';
import type { Unsubscribe } from '../engines/types.ts';
import { commitOptimistic } from '../utils/optimisticState.ts';

export interface BookmarkEntry {
  uri: string;
  title: string;
  savedAt: number;
}

const BOOKMARKS_KEY = 'browser:bookmarks';
const BOOKMARKS_INIT_KEY = 'browser:bookmarks:init';

const DEFAULT_BOOKMARKS: readonly Omit<BookmarkEntry, 'savedAt'>[] = [
  { uri: 'glitch://home', title: 'GLITCH://HOME' },
  { uri: 'archive://', title: 'ARCHIVE://' },
  { uri: 'signal://', title: 'SIGNAL://' },
];

export interface BrowserBookmarks {
  list(): readonly BookmarkEntry[];
  has(uri: string): boolean;
  add(uri: string, title: string): void;
  remove(uri: string): void;
  toggle(uri: string, title: string): boolean;
  subscribe(listener: (entries: readonly BookmarkEntry[]) => void): Unsubscribe;
}

export function createBrowserBookmarks(
  storage: ClientStorage = createNamespacedStorage('glitch://'),
): BrowserBookmarks {
  const initialized = storage.read<boolean>(BOOKMARKS_INIT_KEY, false);
  let entries: BookmarkEntry[];

  if (!initialized) {
    const now = Date.now();
    entries = DEFAULT_BOOKMARKS.map((b) => ({ ...b, savedAt: now }));
    storage.write(BOOKMARKS_INIT_KEY, true);
    storage.write(BOOKMARKS_KEY, entries);
  } else {
    const saved = storage.read<BookmarkEntry[]>(BOOKMARKS_KEY, []);
    entries = Array.isArray(saved) ? saved : [];
  }

  const listeners = new Set<(list: readonly BookmarkEntry[]) => void>();

  const emit = () => {
    const snapshot = entries.map((b) => ({ ...b }));
    listeners.forEach((l) => l(snapshot));
  };

  const applyAndPersist = (next: BookmarkEntry[]): boolean => {
    return commitOptimistic({
      snapshotPrev: () => entries,
      apply: () => {
        entries = next;
        emit();
      },
      persist: () => storage.write(BOOKMARKS_KEY, entries),
      rollback: (prev) => {
        entries = prev;
        emit();
      },
    }).committed;
  };

  return {
    list() {
      return entries;
    },

    has(uri) {
      return entries.some((b) => b.uri === uri);
    },

    add(uri, title) {
      if (entries.some((b) => b.uri === uri)) return;
      applyAndPersist([{ uri, title, savedAt: Date.now() }, ...entries]);
    },

    remove(uri) {
      const next = entries.filter((b) => b.uri !== uri);
      if (next.length === entries.length) return;
      applyAndPersist(next);
    },

    toggle(uri, title) {
      if (entries.some((b) => b.uri === uri)) {
        const next = entries.filter((b) => b.uri !== uri);
        applyAndPersist(next);
        return entries.some((b) => b.uri === uri);
      }
      applyAndPersist([{ uri, title, savedAt: Date.now() }, ...entries]);
      return entries.some((b) => b.uri === uri);
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(entries.map((b) => ({ ...b })));
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
