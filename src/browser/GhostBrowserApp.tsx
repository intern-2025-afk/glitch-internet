import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useDesktopBridge } from '@/state/desktopBridge';
import { useEffectsPreference } from '@/state/effectsPreference';
import { createBrowserEngine, type BrowserSnapshot } from './BrowserEngine';
import { AddressBar } from './components/AddressBar';
import { BrowserTabs } from './components/BrowserTabs';
import { BrowserToolbar, type BrowserPanelMode } from './components/BrowserToolbar';
import { BrowserViewport } from './components/BrowserViewport';
import './GhostBrowser.css';

export function GhostBrowserApp() {
  const { reducedFx } = useEffectsPreference();
  const bridge = useDesktopBridge();
  const engine = useMemo(() => createBrowserEngine(), []);
  const [snapshot, setSnapshot] = useState<BrowserSnapshot>(() => engine.getSnapshot());
  const [panelMode, setPanelMode] = useState<BrowserPanelMode>('page');

  useEffect(() => {
    engine.setLoadDelay(reducedFx ? 0 : 210);
  }, [engine, reducedFx]);

  useEffect(() => {
    engine.init();
    const unsub = engine.subscribe((next) => setSnapshot(next));
    const unreg = bridge?.registerBrowserController({
      navigate: (uri) => {
        setPanelMode('page');
        engine.navigate(uri);
      },
      back: () => {
        const tab = engine.getSnapshot().activeTab;
        if (tab.historyIndex <= 0) return false;
        setPanelMode('page');
        engine.back();
        return true;
      },
      home: () => {
        setPanelMode('page');
        engine.home();
      },
    });
    return () => {
      unreg?.();
      unsub();
      engine.dispose();
    };
  }, [engine, bridge]);

  const { tabs, activeTabId, activeTab, bookmarks, history } = snapshot;
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;
  const isBookmarked = bookmarks.some((b) => b.uri === activeTab.uri);

  const navigateAndShowPage = (uri: string) => {
    setPanelMode('page');
    engine.navigate(uri);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      setPanelMode('page');
      engine.back();
    } else if (e.altKey && e.key === 'ArrowRight') {
      e.preventDefault();
      setPanelMode('page');
      engine.forward();
    }
  };

  return (
    <div className="gb-shell" onKeyDown={handleKeyDown}>
      <BrowserTabs
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={(id) => {
          setPanelMode('page');
          engine.switchTab(id);
        }}
        onCloseTab={(id) => engine.closeTab(id)}
        onNewTab={() => {
          setPanelMode('page');
          engine.newTab();
        }}
      />

      <BrowserToolbar
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        loading={activeTab.loading}
        isBookmarked={isBookmarked}
        bookmarkCount={bookmarks.length}
        historyCount={history.length}
        panelMode={panelMode}
        onBack={() => {
          setPanelMode('page');
          engine.back();
        }}
        onForward={() => {
          setPanelMode('page');
          engine.forward();
        }}
        onReload={() => {
          setPanelMode('page');
          engine.reload();
        }}
        onHome={() => {
          setPanelMode('page');
          engine.home();
        }}
        onToggleBookmark={() => engine.toggleBookmark(activeTab.uri, activeTab.title)}
        onTogglePanel={(panel) => setPanelMode((prev) => (prev === panel ? 'page' : panel))}
      />

      <AddressBar
        currentUri={activeTab.uri}
        status={activeTab.status}
        getSuggestions={(q) => engine.getSuggestions(q)}
        onNavigate={navigateAndShowPage}
      />

      <BrowserViewport
        tab={activeTab}
        panelMode={panelMode}
        bookmarks={bookmarks}
        history={history}
        onNavigate={navigateAndShowPage}
        onRemoveBookmark={(uri) => engine.removeBookmark(uri)}
        onClearHistory={() => engine.clearHistory()}
        onClosePanel={() => setPanelMode('page')}
        onSaveScroll={(tabId, top) => engine.setTabScroll(tabId, top)}
      />
    </div>
  );
}
