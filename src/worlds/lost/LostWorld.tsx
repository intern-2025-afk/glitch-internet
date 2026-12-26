import { useMemo, useState } from 'react';
import { TraceText } from '@/components/TraceText';
import type { DiscoveryEngine } from '@/engines/DiscoveryEngine';
import { useEvents } from '@/state/eventContext';
import { useDebouncedValue } from '@/utils/debouncedSearch';
import { LOST_DIRECTORY, type LostDirectoryEntry, type LostEntryStatus } from './lostDirectory';
import './LostWorld.css';

interface LostWorldProps {
  uri: string;
  onNavigate: (uri: string) => void;
  discovery: DiscoveryEngine;
}

type StatusFilter = 'ALL' | LostEntryStatus;
type SortMode = 'status' | 'discovery';

const STATUS_BADGE: Record<LostEntryStatus, string> = {
  GHOST_ECHO: 'app-badge--phosphor',
  REDIRECTING: 'app-badge--warn',
  CORRUPTED: 'app-badge--error',
  UNREACHABLE: '',
};

const STATUS_ORDER: Record<LostEntryStatus, number> = {
  REDIRECTING: 0,
  GHOST_ECHO: 1,
  CORRUPTED: 2,
  UNREACHABLE: 3,
};

export function LostWorld({ uri, onNavigate, discovery }: LostWorldProps) {
  const { worldAnomaly } = useEvents();
  const [query, setQuery] = useState('');
  const { debounced: debouncedQuery, pending: searchPending } = useDebouncedValue(query, 160);
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortMode>('status');
  const hasPhantomAnomaly = worldAnomaly?.world === 'lost';

  // Render entry snapshot if navigated to lost://entry/<slug>
  if (uri.startsWith('lost://entry/')) {
    const slug = uri.slice('lost://entry/'.length);
    const entry = LOST_DIRECTORY.find((e) => e.slug === slug);
    if (!entry) {
      return (
        <article className="gb-page gb-page--warn">
          <p className="gb-page__eyebrow">LOST://ENTRY — RECORD MISSING</p>
          <h2 className="gb-page__title">{uri}</h2>
          <p className="gb-page__copy">The archived host pointer could not be reconstructed.</p>
          <button type="button" className="app-btn app-btn--active" onClick={() => onNavigate('lost://')}>
            RETURN TO DIRECTORY
          </button>
        </article>
      );
    }

    return (
      <article className="gb-page">
        <p className="gb-page__eyebrow">ARCHIVED TRACE // {entry.domain}</p>
        <h2 className="gb-page__title">{entry.title}</h2>
        <div className="notes-reader__meta">
          <span className={`app-badge ${STATUS_BADGE[entry.status]}`}>{entry.status}</span>
          <span className="app-badge">LAST SEEN: {entry.lastSeen}</span>
        </div>
        <p className="gb-page__copy">{entry.description}</p>
        <div className="fs-preview">
          <pre className="fs-preview__body">{entry.snapshotBody}</pre>
        </div>
        <div className="gb-page__actions">
          <button type="button" className="app-btn app-btn--active" onClick={() => onNavigate('lost://')}>
            BACK TO LOST://
          </button>
          <button type="button" className="app-btn" onClick={() => onNavigate('glitch://home')}>
            GLITCH://HOME
          </button>
        </div>
      </article>
    );
  }

  const rows = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const filtered = LOST_DIRECTORY.filter((entry) => {
      if (filter !== 'ALL' && entry.status !== filter) return false;
      if (!q) return true;
      return (
        entry.domain.toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'discovery') {
        const aDisc = discovery.hasDiscovered(`lost:${a.slug}`) ? 0 : 1;
        const bDisc = discovery.hasDiscovered(`lost:${b.slug}`) ? 0 : 1;
        if (aDisc !== bDisc) return aDisc - bDisc;
      }
      return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    });
  }, [debouncedQuery, filter, sortBy, discovery]);

  const handleOpenEntry = (entry: LostDirectoryEntry) => {
    discovery.markDiscovered({ id: `lost:${entry.slug}`, uri: entry.targetUri, depth: 1 });
    onNavigate(entry.targetUri);
  };

  return (
    <div className="lost-world">
      <div className="gb-page">
        <p className="gb-page__eyebrow">LOST:// — ABANDONED INTERNET DIRECTORY ({LOST_DIRECTORY.length} HOSTS)</p>
        <p className="gb-page__copy">
          Delisted domains preserved outside DNS. Some links point to preserved snapshots; others
          redirect unexpectedly across internal protocols.
        </p>
      </div>

      <div className="lost-controls">
        <input
          type="search"
          className="lost-search"
          aria-label="Filter lost directory"
          placeholder="Search domains or descriptions..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="app-toolbar__group">
          {(['ALL', 'GHOST_ECHO', 'REDIRECTING', 'CORRUPTED', 'UNREACHABLE'] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={`app-btn ${filter === st ? 'app-btn--active' : ''}`}
              onClick={() => setFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="app-btn"
          onClick={() => setSortBy((s) => (s === 'status' ? 'discovery' : 'status'))}
        >
          SORT: {sortBy.toUpperCase()}
        </button>
        <span className="gb-muted" role="status" aria-live="polite">
          {searchPending ? 'SCANNING...' : `${rows.length} MATCHES`}
        </span>
      </div>

      <div className="lost-table">
        {hasPhantomAnomaly && (
          <button
            type="button"
            className="lost-row"
            onClick={() => onNavigate('archive://vault-04')}
          >
            <div className="lost-row__main">
              <span className="lost-row__domain">meridien-root.unlisted [TRANSIENT]</span>
              <span className="lost-row__desc">{worldAnomaly?.message}</span>
            </div>
            <span className="lost-row__seen">LAST: 1997-11-04</span>
            <span className="app-badge app-badge--warn">ANOMALY</span>
          </button>
        )}
        {rows.length === 0 && (
          <p className="gb-muted" role="status">
            NO INDEXED HOSTS MATCH QUERY.
          </p>
        )}
        {rows.map((entry) => {
          const seen = discovery.hasDiscovered(`lost:${entry.slug}`);
          const q = debouncedQuery.trim().toLowerCase();
          const matchField = !q
            ? null
            : entry.domain.toLowerCase().includes(q)
              ? 'DOMAIN'
              : entry.title.toLowerCase().includes(q)
                ? 'TITLE'
                : 'DESC';
          return (
            <button
              key={entry.slug}
              type="button"
              className={`lost-row ${matchField ? 'lost-row--matched' : ''}`}
              onClick={() => handleOpenEntry(entry)}
            >
              <div className="lost-row__main">
                <span className="lost-row__domain">
                  <TraceText text={entry.domain} query={debouncedQuery} /> {seen ? '[VISITED]' : ''}
                </span>
                <span className="lost-row__desc">
                  <TraceText text={entry.description} query={debouncedQuery} />
                </span>
              </div>
              <span className="lost-row__seen">LAST: {entry.lastSeen}</span>
              <span className="lost-row__badges">
                {matchField && (
                  <span className="app-badge app-badge--phosphor">MATCH // {matchField}</span>
                )}
                <span className={`app-badge ${STATUS_BADGE[entry.status]}`}>{entry.status}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

