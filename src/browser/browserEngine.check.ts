import type { ClientStorage } from '../engines/storage.ts';
import { createBrowserEngine } from './BrowserEngine.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`browserEngine.check failed: ${msg}`);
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

const storage = createMemoryStorage();
const engine = createBrowserEngine({ storage, loadDelayMs: 0 });

// Initial tab starts on glitch://home
assert(engine.getSnapshot().tabs.length === 1, 'starts with 1 tab');
assert(engine.getSnapshot().activeTab.uri === 'glitch://home', 'starts at glitch://home');

// Navigate through protocols in tab 1
engine.navigate('void://');
assert(engine.getSnapshot().activeTab.uri === 'void://', 'navigates to void://');
assert(engine.getSnapshot().activeTab.status === 'indexed', 'void:// is indexed');

engine.navigate('archive://');
assert(engine.getSnapshot().activeTab.uri === 'archive://', 'navigates to archive://');

// Independent tab 2 with separate history
const tab2 = engine.newTab('signal://');
assert(engine.getSnapshot().tabs.length === 2, 'has 2 tabs');
assert(engine.getSnapshot().activeTabId === tab2.id, 'switches to new tab');
engine.navigate('dream://');
assert(engine.getSnapshot().activeTab.uri === 'dream://', 'tab 2 navigates to dream://');

// Tab 2 back/forward does not affect Tab 1
engine.back();
assert(engine.getSnapshot().activeTab.uri === 'signal://', 'tab 2 goes back to signal://');
engine.forward();
assert(engine.getSnapshot().activeTab.uri === 'dream://', 'tab 2 goes forward to dream://');

// Switch back to Tab 1 and verify independent history
const tab1Id = engine.getSnapshot().tabs[0]!.id;
engine.switchTab(tab1Id);
assert(engine.getSnapshot().activeTab.uri === 'archive://', 'tab 1 stayed at archive://');
engine.back();
assert(engine.getSnapshot().activeTab.uri === 'void://', 'tab 1 goes back to void://');
engine.home();
assert(engine.getSnapshot().activeTab.uri === 'glitch://home', 'home button goes to glitch://home');

// Reload preserves URI
engine.reload();
assert(engine.getSnapshot().activeTab.uri === 'glitch://home', 'reload keeps current uri');

// Unknown protocol & invalid syntax
engine.navigate('https://example.com');
assert(engine.getSnapshot().activeTab.status === 'unknown-protocol', 'unknown protocol flagged');

engine.navigate('bad address !!');
assert(engine.getSnapshot().activeTab.status === 'invalid', 'invalid syntax flagged');

// Bookmarks persistence across engine re-creation
engine.toggleBookmark('lost://', 'LOST://');
assert(engine.bookmarks.has('lost://'), 'bookmark added');
const reloadedEngine = createBrowserEngine({ storage, loadDelayMs: 0 });
assert(reloadedEngine.bookmarks.has('lost://'), 'bookmark persisted in storage');
assert(reloadedEngine.history.list().some((h) => h.uri === 'archive://'), 'history persisted in storage');

// Clear history & close tab
reloadedEngine.clearHistory();
assert(reloadedEngine.history.list().length === 0, 'history cleared');

reloadedEngine.closeTab(reloadedEngine.getSnapshot().activeTabId);
assert(reloadedEngine.getSnapshot().tabs.length === 1, 'closing sole tab resets to 1 home tab');

// Suggestions distinguish indexed vs unindexed/history
engine.navigate('glitch://sector-04/vault');
const suggestions = engine.getSuggestions('');
assert(suggestions.some((s) => s.uri === 'void://' && s.source === 'indexed'), 'suggests indexed');
assert(
  suggestions.some((s) => s.uri === 'glitch://sector-04/vault' && s.status === 'unindexed'),
  'suggests unindexed from history',
);

engine.dispose();
reloadedEngine.dispose();
console.log('browserEngine.check.ts: all assertions passed');
