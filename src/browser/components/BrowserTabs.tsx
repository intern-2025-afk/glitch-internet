import { useRef, type KeyboardEvent } from 'react';
import type { BrowserTab } from '../BrowserTabManager';

interface BrowserTabsProps {
  tabs: readonly BrowserTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
}

export function BrowserTabs({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
}: BrowserTabsProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (idx: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const nextIdx = (idx + dir + tabs.length) % tabs.length;
      const nextTab = tabs[nextIdx];
      if (nextTab) {
        onSelectTab(nextTab.id);
        tabRefs.current[nextIdx]?.focus();
      }
    }
  };

  return (
    <div className="gb-tabs" role="tablist" aria-label="Browser tabs">
      <div className="gb-tabs__list">
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              className={`gb-tab ${isActive ? 'gb-tab--active' : ''} ${
                tab.loading ? 'gb-tab--loading' : ''
              }`}
            >
              <button
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls="gb-viewport-panel"
                tabIndex={isActive ? 0 : -1}
                className="gb-tab__trigger"
                title={tab.uri}
                onClick={() => onSelectTab(tab.id)}
                onKeyDown={handleTabKeyDown(idx)}
              >
                <span className="gb-tab__pip" aria-hidden="true" />
                <span className="gb-tab__title">{tab.uri}</span>
              </button>
              <button
                type="button"
                className="gb-tab__close"
                aria-label={`Close tab ${tab.uri}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
              >
                x
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="gb-tabs__new"
        aria-label="Open new tab"
        title="New tab"
        onClick={onNewTab}
      >
        +
      </button>
    </div>
  );
}

