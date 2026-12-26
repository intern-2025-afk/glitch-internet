import { useEffect, useLayoutEffect, useRef } from 'react';
import { transitionManager } from '@/engines/TransitionManager';
import { DitherHoldButton } from '@/components/DitherHoldButton';
import { UplinkLoader } from '@/components/UplinkLoader';
import { BROWSER_INDEXED_ROUTES } from '@/router/routes';
import { useAudio } from '@/state/audioContext';
import { useDiscovery } from '@/state/discoveryContext';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import { renderWorld } from '@/worlds/renderWorld';
import type { BookmarkEntry } from '../BrowserBookmarks';
import type { HistoryEntry } from '../BrowserHistory';
import type { BrowserTab } from '../BrowserTabManager';
import type { BrowserPanelMode } from './BrowserToolbar';

interface BrowserViewportProps {
  tab: BrowserTab;
  panelMode: BrowserPanelMode;
  bookmarks: readonly BookmarkEntry[];
  history: readonly HistoryEntry[];
  onNavigate: (uri: string) => void;
  onRemoveBookmark: (uri: string) => void;
  onClearHistory: () => void;
  onClosePanel: () => void;
  onSaveScroll: (tabId: string, scrollTop: number) => void;
}

export function BrowserViewport({
  tab,
  panelMode,
  bookmarks,
  history,
  onNavigate,
  onRemoveBookmark,
  onClearHistory,
  onClosePanel,
  onSaveScroll,
}: BrowserViewportProps) {
  const { reducedFx } = useEffectsPreference();
  const { engine: discovery } = useDiscovery();
  const { setScopeContext } = useEvents();
  const { engine: audio } = useAudio();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (scrollRef.current && panelMode === 'page') {
      scrollRef.current.scrollTop = tab.scrollTop;
    }
  }, [tab.id, panelMode, tab.scrollTop]);

  useEffect(() => {
    if (tab.status === 'indexed' || tab.status === 'unindexed') {
      discovery.recordVisit(tab.uri);
    }
    setScopeContext(tab.nodeId, tab.uri);
    audio.setWorldScope(tab.nodeId ?? 'desktop');
  }, [tab.uri, tab.status, tab.nodeId, discovery, setScopeContext, audio]);

  useEffect(() => {
    if (tab.loading) return;
    return transitionManager.runWorldEnter(contentRef.current, reducedFx);
  }, [tab.id, tab.uri, tab.loading, panelMode, reducedFx]);

  const renderDrawer = () => {
    if (panelMode === 'bookmarks') {
      return (
        <div className="gb-panel">
          <div className="app-toolbar">
            <span className="app-badge app-badge--phosphor">BOOKMARKS ({bookmarks.length})</span>
            <button type="button" className="app-btn" onClick={onClosePanel}>
              CLOSE
            </button>
          </div>
          {bookmarks.length === 0 ? (
            <p className="gb-muted">No bookmarks saved.</p>
          ) : (
            <ul className="gb-list">
              {bookmarks.map((bm) => (
                <li key={bm.uri} className="gb-list__row">
                  <button
                    type="button"
                    className="gb-link-btn"
                    onClick={() => {
                      onNavigate(bm.uri);
                      onClosePanel();
                    }}
                  >
                    <span>{bm.uri}</span>
                    <span className="gb-muted">{bm.title}</span>
                  </button>
                  <button
                    type="button"
                    className="app-btn"
                    aria-label={`Remove bookmark ${bm.uri}`}
                    onClick={() => onRemoveBookmark(bm.uri)}
                  >
                    DEL
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    return (
      <div className="gb-panel">
        <div className="app-toolbar">
          <span className="app-badge app-badge--phosphor">RECENT HISTORY ({history.length})</span>
          <div className="app-toolbar__group">
            <DitherHoldButton
              label="CLEAR HISTORY"
              holdingLabel="WIPING..."
              armedLabel="CONFIRM WIPE"
              disabled={history.length === 0}
              onConfirm={onClearHistory}
            />
            <button type="button" className="app-btn" onClick={onClosePanel}>
              CLOSE
            </button>
          </div>
        </div>
        {history.length === 0 ? (
          <p className="gb-muted">History buffer is empty.</p>
        ) : (
          <ul className="gb-list">
            {history.map((entry) => (
              <li key={entry.id} className="gb-list__row">
                <button
                  type="button"
                  className="gb-link-btn"
                  onClick={() => {
                    onNavigate(entry.uri);
                    onClosePanel();
                  }}
                >
                  <span>{entry.uri}</span>
                  <span className="gb-muted">
                    {new Date(entry.visitedAt).toTimeString().slice(0, 8)} // {entry.status.toUpperCase()}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  const renderPage = () => {
    if (tab.status === 'unknown-protocol') {
      return (
        <article className="gb-page gb-page--error">
          <p className="gb-page__eyebrow">PROTOCOL REFUSED // EXTERNAL CARRIER BLOCKED</p>
          <h2 className="gb-page__title">{tab.title}</h2>
          <p className="gb-page__copy">
            Ghost Browser // 0.9 operates strictly inside isolated fictional protocols. Public
            internet addresses cannot be resolved from this terminal.
          </p>
          <div className="gb-page__actions">
            <button type="button" className="app-btn app-btn--active" onClick={() => onNavigate('glitch://home')}>
              RETURN TO GLITCH://HOME
            </button>
          </div>
        </article>
      );
    }

    if (tab.status === 'invalid') {
      return (
        <article className="gb-page gb-page--error">
          <p className="gb-page__eyebrow">SYNTAX CORRUPTION // UNPARSEABLE URI</p>
          <h2 className="gb-page__title">{tab.title}</h2>
          <p className="gb-page__copy">{tab.summary}</p>
          <div className="gb-page__actions">
            <button type="button" className="app-btn app-btn--active" onClick={() => onNavigate('glitch://home')}>
              RETURN TO GLITCH://HOME
            </button>
          </div>
        </article>
      );
    }

    if (tab.status === 'unindexed') {
      return (
        <article className="gb-page gb-page--warn">
          <p className="gb-page__eyebrow">404 // UNINDEXED NODE</p>
          <h2 className="gb-page__title">{tab.uri}</h2>
          <p className="gb-page__copy">
            {tab.summary} The protocol carrier responded with an empty sector header.
          </p>
          <div className="gb-page__actions">
            <button type="button" className="app-btn app-btn--active" onClick={() => onNavigate('glitch://home')}>
              GLITCH://HOME
            </button>
            <button type="button" className="app-btn" onClick={() => onNavigate('lost://')}>
              PROBE LOST://
            </button>
          </div>
        </article>
      );
    }

    if (tab.nodeId === 'home' || !tab.nodeId) {
      const worldRoutes = BROWSER_INDEXED_ROUTES.filter((r) => r.id !== 'home' && !r.hidden);
      return (
        <article className="gb-page">
          <p className="gb-page__eyebrow">GHOST BROWSER // 0.9 — INDEXED PROTOCOL CARRIERS</p>
          <h2 className="gb-page__title">UNMAPPED NETWORK DIRECTORY</h2>
          <p className="gb-page__copy">
            Select a protocol carrier below or enter any fictional address in the bar above.
          </p>

          <div className="gb-directory">
            {worldRoutes.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className="gb-dir-card"
                onClick={() => onNavigate(entry.uri)}
              >
                <span className="gb-dir-card__uri">{entry.uri}</span>
                <span className="gb-dir-card__title">{entry.title}</span>
                <span className="gb-dir-card__desc">{entry.summary}</span>
              </button>
            ))}
          </div>

          <div className="gb-page__actions">
            <button
              type="button"
              className="app-btn"
              onClick={() => onNavigate('glitch://sector-04/vault')}
            >
              TEST UNINDEXED: glitch://sector-04/vault
            </button>
          </div>
        </article>
      );
    }

    return renderWorld({
      nodeId: tab.nodeId,
      uri: tab.uri,
      onNavigate,
      discovery,
    });
  };

  return (
    <div
      id="gb-viewport-panel"
      role="tabpanel"
      ref={scrollRef}
      className={`gb-viewport ${tab.loading && !reducedFx ? 'gb-viewport--loading' : ''}`}
      onScroll={(e) => {
        if (panelMode === 'page') {
          onSaveScroll(tab.id, e.currentTarget.scrollTop);
        }
      }}
    >
      {tab.loading && <UplinkLoader compact label={`RESOLVING CARRIER // ${tab.uri}`} />}

      <div ref={contentRef} className="gb-viewport__inner">
        {panelMode === 'page' ? renderPage() : renderDrawer()}
      </div>
    </div>
  );
}
