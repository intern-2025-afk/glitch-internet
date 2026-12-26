export type BrowserPanelMode = 'page' | 'bookmarks' | 'history';

interface BrowserToolbarProps {
  canGoBack: boolean;
  canGoForward: boolean;
  loading: boolean;
  isBookmarked: boolean;
  bookmarkCount: number;
  historyCount: number;
  panelMode: BrowserPanelMode;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onHome: () => void;
  onToggleBookmark: () => void;
  onTogglePanel: (panel: Exclude<BrowserPanelMode, 'page'>) => void;
}

export function BrowserToolbar({
  canGoBack,
  canGoForward,
  loading,
  isBookmarked,
  bookmarkCount,
  historyCount,
  panelMode,
  onBack,
  onForward,
  onReload,
  onHome,
  onToggleBookmark,
  onTogglePanel,
}: BrowserToolbarProps) {
  return (
    <div className="gb-toolbar">
      <div className="gb-toolbar__nav">
        <button
          type="button"
          className="app-btn"
          aria-label="Back"
          title="Back"
          disabled={!canGoBack}
          onClick={onBack}
        >
          &lt;
        </button>
        <button
          type="button"
          className="app-btn"
          aria-label="Forward"
          title="Forward"
          disabled={!canGoForward}
          onClick={onForward}
        >
          &gt;
        </button>
        <button
          type="button"
          className="app-btn"
          aria-label="Reload"
          title="Reload"
          onClick={onReload}
        >
          {loading ? '...' : 'REL'}
        </button>
        <button
          type="button"
          className="app-btn"
          aria-label="Home"
          title="glitch://home"
          onClick={onHome}
        >
          HOME
        </button>
      </div>

      <div className="gb-toolbar__utils">
        <button
          type="button"
          className={`app-btn ${isBookmarked ? 'app-btn--active' : ''}`}
          aria-pressed={isBookmarked}
          title={isBookmarked ? 'Remove bookmark' : 'Bookmark current address'}
          onClick={onToggleBookmark}
        >
          {isBookmarked ? '* SAVED' : '+ SAVE'}
        </button>
        <button
          type="button"
          className={`app-btn ${panelMode === 'bookmarks' ? 'app-btn--active' : ''}`}
          aria-pressed={panelMode === 'bookmarks'}
          onClick={() => onTogglePanel('bookmarks')}
        >
          BM ({bookmarkCount})
        </button>
        <button
          type="button"
          className={`app-btn ${panelMode === 'history' ? 'app-btn--active' : ''}`}
          aria-pressed={panelMode === 'history'}
          onClick={() => onTogglePanel('history')}
        >
          HIST ({historyCount})
        </button>
      </div>
    </div>
  );
}

