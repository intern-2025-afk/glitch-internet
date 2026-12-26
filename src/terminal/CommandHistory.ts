import { createNamespacedStorage, type ClientStorage } from '../engines/storage.ts';

const HISTORY_KEY = 'terminal:history';
const MAX_HISTORY = 100;

export interface CommandHistory {
  list(): readonly string[];
  push(line: string): void;
  search(query: string): readonly string[];
  stepUp(currentDraft: string): string;
  stepDown(): string;
  resetCursor(): void;
  clear(): void;
}

export function createCommandHistory(
  storage: ClientStorage = createNamespacedStorage('glitch://'),
): CommandHistory {
  const saved = storage.read<string[]>(HISTORY_KEY, []);
  let entries: string[] = Array.isArray(saved) ? saved.slice(-MAX_HISTORY) : [];
  let cursor = entries.length;
  let draftCache = '';

  const persist = () => {
    storage.write(HISTORY_KEY, entries);
  };

  return {
    list() {
      return entries;
    },

    push(line) {
      const clean = line.trim();
      if (!clean) return;
      if (entries[entries.length - 1] !== clean) {
        entries = [...entries, clean].slice(-MAX_HISTORY);
        persist();
      }
      cursor = entries.length;
      draftCache = '';
    },

    search(query) {
      const q = query.trim().toLowerCase();
      if (!q) return entries;
      return entries.filter((item) => item.toLowerCase().includes(q));
    },

    stepUp(currentDraft) {
      if (entries.length === 0) return currentDraft;
      if (cursor === entries.length) {
        draftCache = currentDraft;
      }
      cursor = Math.max(0, cursor - 1);
      return entries[cursor] ?? currentDraft;
    },

    stepDown() {
      if (entries.length === 0) return '';
      if (cursor < entries.length - 1) {
        cursor += 1;
        return entries[cursor] ?? '';
      }
      cursor = entries.length;
      return draftCache;
    },

    resetCursor() {
      cursor = entries.length;
      draftCache = '';
    },

    clear() {
      entries = [];
      cursor = 0;
      draftCache = '';
      persist();
    },
  };
}

