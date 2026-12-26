import type { Unsubscribe } from '../engines/types.ts';
import type { BrowserNodeId, BrowserRouteStatus, ResolvedBrowserRoute } from '../router/routes.ts';

export interface BrowserTab {
  id: string;
  uri: string;
  title: string;
  status: BrowserRouteStatus;
  nodeId: BrowserNodeId | null;
  summary: string;
  loading: boolean;
  history: string[];
  historyIndex: number;
  scrollTop: number;
}

export interface BrowserTabManager {
  getTabs(): readonly BrowserTab[];
  getActiveTabId(): string;
  getActiveTab(): BrowserTab;
  getTab(tabId: string): BrowserTab | undefined;
  createTab(initialRoute: ResolvedBrowserRoute): BrowserTab;
  closeTab(tabId: string, fallbackRoute: ResolvedBrowserRoute): void;
  switchTab(tabId: string): void;
  updateTab(tabId: string, patch: Partial<BrowserTab>): void;
  pushHistory(tabId: string, route: ResolvedBrowserRoute): void;
  stepHistory(tabId: string, delta: -1 | 1): string | null;
  setScrollTop(tabId: string, scrollTop: number): void;
  subscribe(listener: (tabs: readonly BrowserTab[], activeTabId: string) => void): Unsubscribe;
}

export function createBrowserTabManager(initialRoute: ResolvedBrowserRoute): BrowserTabManager {
  let seq = 1;
  const makeTab = (route: ResolvedBrowserRoute): BrowserTab => ({
    id: `tab-${seq++}`,
    uri: route.uri.normalized,
    title: route.title,
    status: route.status,
    nodeId: route.nodeId,
    summary: route.summary,
    loading: false,
    history: [route.uri.normalized],
    historyIndex: 0,
    scrollTop: 0,
  });

  let tabs: BrowserTab[] = [makeTab(initialRoute)];
  let activeTabId = tabs[0]!.id;
  const listeners = new Set<(list: readonly BrowserTab[], activeId: string) => void>();

  const emit = () => {
    const snapshot = tabs.map((t) => ({ ...t, history: [...t.history] }));
    listeners.forEach((l) => l(snapshot, activeTabId));
  };

  return {
    getTabs() {
      return tabs;
    },

    getActiveTabId() {
      return activeTabId;
    },

    getActiveTab() {
      return tabs.find((t) => t.id === activeTabId) ?? tabs[0]!;
    },

    getTab(tabId) {
      return tabs.find((t) => t.id === tabId);
    },

    createTab(route) {
      const tab = makeTab(route);
      tabs = [...tabs, tab];
      activeTabId = tab.id;
      emit();
      return tab;
    },

    closeTab(tabId, fallbackRoute) {
      const idx = tabs.findIndex((t) => t.id === tabId);
      if (idx === -1) return;

      if (tabs.length === 1) {
        const replacement = makeTab(fallbackRoute);
        tabs = [replacement];
        activeTabId = replacement.id;
        emit();
        return;
      }

      const nextTabs = tabs.filter((t) => t.id !== tabId);
      if (activeTabId === tabId) {
        const nextIdx = Math.min(idx, nextTabs.length - 1);
        activeTabId = nextTabs[nextIdx]!.id;
      }
      tabs = nextTabs;
      emit();
    },

    switchTab(tabId) {
      if (!tabs.some((t) => t.id === tabId) || activeTabId === tabId) return;
      activeTabId = tabId;
      emit();
    },

    updateTab(tabId, patch) {
      let changed = false;
      tabs = tabs.map((t) => {
        if (t.id !== tabId) return t;
        changed = true;
        return { ...t, ...patch };
      });
      if (changed) emit();
    },

    pushHistory(tabId, route) {
      tabs = tabs.map((t) => {
        if (t.id !== tabId) return t;
        const truncated = t.history.slice(0, t.historyIndex + 1);
        const targetUri = route.uri.normalized;
        const nextHistory =
          truncated[truncated.length - 1] === targetUri ? truncated : [...truncated, targetUri];
        return {
          ...t,
          uri: targetUri,
          title: route.title,
          status: route.status,
          nodeId: route.nodeId,
          summary: route.summary,
          loading: false,
          history: nextHistory,
          historyIndex: nextHistory.length - 1,
          scrollTop: 0,
        };
      });
      emit();
    },

    stepHistory(tabId, delta) {
      const tab = tabs.find((t) => t.id === tabId);
      if (!tab) return null;
      const nextIndex = tab.historyIndex + delta;
      if (nextIndex < 0 || nextIndex >= tab.history.length) return null;
      const targetUri = tab.history[nextIndex] ?? null;
      if (!targetUri) return null;
      tabs = tabs.map((t) => (t.id === tabId ? { ...t, historyIndex: nextIndex } : t));
      emit();
      return targetUri;
    },

    setScrollTop(tabId, scrollTop) {
      tabs = tabs.map((t) => (t.id === tabId ? { ...t, scrollTop } : t));
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(
        tabs.map((t) => ({ ...t, history: [...t.history] })),
        activeTabId,
      );
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
