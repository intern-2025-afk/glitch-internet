import type { ClientStorage } from '../engines/storage.ts';
import type { Disposable, Unsubscribe } from '../engines/types.ts';
import {
  BROWSER_INDEXED_ROUTES,
  resolveBrowserRoute,
  type BrowserRouteStatus,
} from '../router/routes.ts';
import { createBrowserBookmarks, type BookmarkEntry, type BrowserBookmarks } from './BrowserBookmarks.ts';
import { createBrowserHistory, type BrowserHistory, type HistoryEntry } from './BrowserHistory.ts';
import { createBrowserTabManager, type BrowserTab, type BrowserTabManager } from './BrowserTabManager.ts';

export const BROWSER_HOME_URI = 'glitch://home' as const;

export interface AddressSuggestion {
  uri: string;
  label: string;
  source: 'indexed' | 'history';
  status: BrowserRouteStatus;
}

export interface BrowserSnapshot {
  tabs: readonly BrowserTab[];
  activeTabId: string;
  activeTab: BrowserTab;
  bookmarks: readonly BookmarkEntry[];
  history: readonly HistoryEntry[];
}

export interface BrowserEngineOptions {
  storage?: ClientStorage;
  loadDelayMs?: number;
}

export interface BrowserEngine extends Disposable {
  readonly tabManager: BrowserTabManager;
  readonly history: BrowserHistory;
  readonly bookmarks: BrowserBookmarks;
  init(): void;
  getSnapshot(): BrowserSnapshot;
  navigate(rawUri: string, tabId?: string): void;
  back(tabId?: string): void;
  forward(tabId?: string): void;
  reload(tabId?: string): void;
  home(tabId?: string): void;
  newTab(initialUri?: string): BrowserTab;
  closeTab(tabId: string): void;
  switchTab(tabId: string): void;
  setTabScroll(tabId: string, scrollTop: number): void;
  toggleBookmark(uri: string, title: string): boolean;
  removeBookmark(uri: string): void;
  clearHistory(): void;
  setLoadDelay(ms: number): void;
  getSuggestions(query: string): readonly AddressSuggestion[];
  subscribe(listener: (snapshot: BrowserSnapshot) => void): Unsubscribe;
}

export function createBrowserEngine(options: BrowserEngineOptions = {}): BrowserEngine {
  const homeRoute = resolveBrowserRoute(BROWSER_HOME_URI);
  const tabManager = createBrowserTabManager(homeRoute);
  const history = createBrowserHistory(options.storage);
  const bookmarks = createBrowserBookmarks(options.storage);

  let loadDelayMs = options.loadDelayMs ?? 210;
  const pendingTimers = new Map<string, number>();
  const listeners = new Set<(snapshot: BrowserSnapshot) => void>();

  // Record initial home load if history is empty
  if (history.list().length === 0) {
    history.record({
      uri: homeRoute.uri.normalized,
      title: homeRoute.title,
      status: homeRoute.status,
    });
  }

  const getSnapshot = (): BrowserSnapshot => ({
    tabs: tabManager.getTabs(),
    activeTabId: tabManager.getActiveTabId(),
    activeTab: tabManager.getActiveTab(),
    bookmarks: bookmarks.list(),
    history: history.list(),
  });

  const emit = () => {
    const snap = getSnapshot();
    listeners.forEach((l) => l(snap));
  };

  let unsubTabs: Unsubscribe | null = null;
  let unsubHistory: Unsubscribe | null = null;
  let unsubBookmarks: Unsubscribe | null = null;

  const ensureSubscriptions = () => {
    if (!unsubTabs) unsubTabs = tabManager.subscribe(() => emit());
    if (!unsubHistory) unsubHistory = history.subscribe(() => emit());
    if (!unsubBookmarks) unsubBookmarks = bookmarks.subscribe(() => emit());
  };

  ensureSubscriptions();

  const cancelPending = (tabId: string) => {
    const timer = pendingTimers.get(tabId);
    if (timer !== undefined) {
      clearTimeout(timer);
      pendingTimers.delete(tabId);
    }
  };

  const resolveIntoTab = (
    tabId: string,
    rawUri: string,
    mode: 'push' | 'replace',
  ) => {
    cancelPending(tabId);
    const resolved = resolveBrowserRoute(rawUri);

    const commit = () => {
      if (mode === 'push') {
        tabManager.pushHistory(tabId, resolved);
      } else {
        tabManager.updateTab(tabId, {
          uri: resolved.uri.normalized,
          title: resolved.title,
          status: resolved.status,
          nodeId: resolved.nodeId,
          summary: resolved.summary,
          loading: false,
          scrollTop: 0,
        });
      }
      if (resolved.status === 'indexed' || resolved.status === 'unindexed') {
        history.record({
          uri: resolved.uri.normalized,
          title: resolved.title,
          status: resolved.status,
        });
      }
    };

    if (loadDelayMs <= 0) {
      commit();
      return;
    }

    tabManager.updateTab(tabId, { loading: true });
    const timerId = setTimeout(() => {
      pendingTimers.delete(tabId);
      commit();
    }, loadDelayMs) as unknown as number;
    pendingTimers.set(tabId, timerId);
  };

  return {
    tabManager,
    history,
    bookmarks,
    init() {
      ensureSubscriptions();
      emit();
    },
    getSnapshot,

    navigate(rawUri, tabId) {
      const targetTabId = tabId ?? tabManager.getActiveTabId();
      resolveIntoTab(targetTabId, rawUri, 'push');
    },

    back(tabId) {
      const targetTabId = tabId ?? tabManager.getActiveTabId();
      const targetUri = tabManager.stepHistory(targetTabId, -1);
      if (!targetUri) return;
      resolveIntoTab(targetTabId, targetUri, 'replace');
    },

    forward(tabId) {
      const targetTabId = tabId ?? tabManager.getActiveTabId();
      const targetUri = tabManager.stepHistory(targetTabId, 1);
      if (!targetUri) return;
      resolveIntoTab(targetTabId, targetUri, 'replace');
    },

    reload(tabId) {
      const targetTabId = tabId ?? tabManager.getActiveTabId();
      const tab = tabManager.getTab(targetTabId);
      if (!tab) return;
      resolveIntoTab(targetTabId, tab.uri, 'replace');
    },

    home(tabId) {
      const targetTabId = tabId ?? tabManager.getActiveTabId();
      resolveIntoTab(targetTabId, BROWSER_HOME_URI, 'push');
    },

    newTab(initialUri = BROWSER_HOME_URI) {
      const route = resolveBrowserRoute(initialUri);
      const tab = tabManager.createTab(route);
      if (route.status === 'indexed' || route.status === 'unindexed') {
        history.record({
          uri: route.uri.normalized,
          title: route.title,
          status: route.status,
        });
      }
      return tab;
    },

    closeTab(tabId) {
      cancelPending(tabId);
      tabManager.closeTab(tabId, resolveBrowserRoute(BROWSER_HOME_URI));
    },

    switchTab(tabId) {
      tabManager.switchTab(tabId);
    },

    setTabScroll(tabId, scrollTop) {
      tabManager.setScrollTop(tabId, scrollTop);
    },

    toggleBookmark(uri, title) {
      return bookmarks.toggle(uri, title);
    },

    removeBookmark(uri) {
      bookmarks.remove(uri);
    },

    clearHistory() {
      history.clear();
    },

    setLoadDelay(ms) {
      loadDelayMs = Math.max(0, ms);
    },

    getSuggestions(query) {
      const q = query.trim().toLowerCase();
      const seen = new Set<string>();
      const results: AddressSuggestion[] = [];

      for (const entry of BROWSER_INDEXED_ROUTES) {
        if (entry.hidden && (!q || q.length < 4 || !entry.uri.toLowerCase().includes(q))) {
          continue;
        }
        if (q && !entry.uri.toLowerCase().includes(q) && !entry.title.toLowerCase().includes(q)) {
          continue;
        }
        seen.add(entry.uri);
        results.push({
          uri: entry.uri,
          label: entry.title,
          source: 'indexed',
          status: 'indexed',
        });
      }

      for (const hist of history.search(q)) {
        if (seen.has(hist.uri)) continue;
        seen.add(hist.uri);
        results.push({
          uri: hist.uri,
          label: hist.title,
          source: 'history',
          status: hist.status,
        });
      }

      return results.slice(0, 16);
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(getSnapshot());
      return () => {
        listeners.delete(listener);
      };
    },

    dispose() {
      pendingTimers.forEach((id) => clearTimeout(id));
      pendingTimers.clear();
      unsubTabs?.();
      unsubHistory?.();
      unsubBookmarks?.();
      unsubTabs = null;
      unsubHistory = null;
      unsubBookmarks = null;
      listeners.clear();
    },
  };
}
