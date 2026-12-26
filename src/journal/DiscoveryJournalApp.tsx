import { useMemo, useState } from 'react';
import { CLUE_GRAPH, getClueById, type ClueOriginWorld } from '@/mystery/ClueRegistry';
import { getUnlockById } from '@/mystery/UnlockRegistry';
import { useAudio } from '@/state/audioContext';
import { useDesktopBridge } from '@/state/desktopBridge';
import { useNarrative } from '@/state/narrativeContext';
import { useDebouncedValue } from '@/utils/debouncedSearch';
import { ClueSchematic } from './ClueSchematic';
import './DiscoveryJournal.css';

interface DiscoveryJournalAppProps {
  onNavigate?: (uri: string) => void;
}

type WorldFilter = 'ALL' | 'RECENT' | 'OPTIONAL' | ClueOriginWorld;

const LAYER_LABELS: Record<1 | 2 | 3, string> = {
  1: 'LAYER 1 // THE CORRUPTION',
  2: 'LAYER 2 // THE PATTERN',
  3: 'LAYER 3 // THE TRUTH',
};

const WORLD_DEFAULT_URI: Record<ClueOriginWorld, string> = {
  LOST: 'lost://',
  ARCHIVE: 'archive://',
  SIGNAL: 'signal://',
  VOID: 'void://',
  DREAM: 'dream://',
  ERROR: 'error://',
  LAB: 'glitch://lab',
  TERMINAL: 'glitch://terminal',
};

export function DiscoveryJournalApp({ onNavigate }: DiscoveryJournalAppProps) {
  const { snapshot } = useNarrative();
  const { engine: audio } = useAudio();
  const bridge = useDesktopBridge();
  const [filter, setFilter] = useState<WorldFilter>('ALL');
  const [query, setQuery] = useState('');
  const { debounced: debouncedQuery } = useDebouncedValue(query, 150);
  const [selectedId, setSelectedId] = useState<string>(
    snapshot.recentClueIds[0] ?? CLUE_GRAPH[0]!.id,
  );

  const openUri = (uri: string) => {
    if (onNavigate) {
      onNavigate(uri);
      return;
    }
    bridge?.navigateBrowser(uri);
  };

  const filteredClues = useMemo(() => {
    let base = CLUE_GRAPH;
    if (filter === 'RECENT') {
      base = snapshot.recentClueIds
        .map((id) => getClueById(id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c));
    } else if (filter === 'OPTIONAL') {
      base = CLUE_GRAPH.filter((c) => c.optional);
    } else if (filter !== 'ALL') {
      base = CLUE_GRAPH.filter((c) => c.originWorld === filter);
    }

    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((clue) => {
      const found = Boolean(snapshot.discoveredClues[clue.id]);
      return (
        clue.code.toLowerCase().includes(q) ||
        clue.originWorld.toLowerCase().includes(q) ||
        (found && clue.title.toLowerCase().includes(q))
      );
    });
  }, [filter, debouncedQuery, snapshot.recentClueIds, snapshot.discoveredClues]);

  const activeClue =
    filteredClues.find((c) => c.id === selectedId) ?? filteredClues[0] ?? CLUE_GRAPH[0]!;
  const unlockedAt = snapshot.discoveredClues[activeClue.id];
  const isDiscovered = Boolean(unlockedAt);

  return (
    <div className="journal-shell">
      <div className="journal-progress">
        <div className="journal-layers">
          <span className="app-badge app-badge--phosphor">
            {LAYER_LABELS[snapshot.currentLayer]}
          </span>
          <span className="app-badge">
            MAIN: {snapshot.mainDiscoveredCount}/{snapshot.mainTotalCount}
          </span>
          <span className="app-badge">
            OPTIONAL: {snapshot.optionalDiscoveredCount}/{snapshot.optionalTotalCount}
          </span>
        </div>
        <span className="app-badge app-badge--warn">
          UNLOCKS: {snapshot.unlockedRewards.length}
        </span>
      </div>

      <div className="lost-controls">
        <input
          type="search"
          className="lost-search"
          aria-label="Search journal clues"
          placeholder="Search clues by code or world..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="app-toolbar__group">
        {(
          ['ALL', 'RECENT', 'OPTIONAL', 'LOST', 'ARCHIVE', 'SIGNAL', 'VOID', 'DREAM', 'ERROR'] as const
        ).map((f) => (
          <button
            key={f}
            type="button"
            className={`app-btn ${filter === f ? 'app-btn--active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      <ClueSchematic
        clues={CLUE_GRAPH}
        discoveredClues={snapshot.discoveredClues}
        selectedId={activeClue.id}
        onSelectClue={(clueId) => {
          audio.playSfx('archive-open');
          setFilter('ALL');
          setSelectedId(clueId);
        }}
      />

      <div className="journal-grid">
        <div className="journal-list" role="listbox" aria-label="Mystery clue entries">
          {filteredClues.length === 0 ? (
            <p className="gb-muted">No entries recorded under this filter yet.</p>
          ) : (
            filteredClues.map((clue) => {
              const found = Boolean(snapshot.discoveredClues[clue.id]);
              return (
                <button
                  key={clue.id}
                  type="button"
                  role="option"
                  aria-selected={clue.id === activeClue.id}
                  className={`journal-entry ${
                    clue.id === activeClue.id ? 'journal-entry--active' : ''
                  } ${!found ? 'journal-entry--locked' : ''}`}
                  onClick={() => {
                    audio.playSfx('archive-open');
                    setSelectedId(clue.id);
                  }}
                >
                  <span>
                    [{clue.code}] {found ? clue.title : 'CLASSIFIED // REDACTED'}
                  </span>
                  <span className="gb-muted">
                    ORIGIN: {clue.originWorld} // L{clue.layer}
                    {clue.optional ? ' [OPT]' : ''}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <article className="journal-detail">
          <div className="notes-reader__meta">
            <span className={`app-badge ${isDiscovered ? 'app-badge--phosphor' : 'app-badge--warn'}`}>
              {activeClue.code} // {isDiscovered ? 'RECOVERED' : 'SEALED'}
            </span>
            <span className="app-badge">ORIGIN: {activeClue.originWorld}</span>
            <span className="app-badge">LAYER {activeClue.layer}</span>
            {unlockedAt && (
              <span className="app-badge">
                LOGGED: {new Date(unlockedAt).toTimeString().slice(0, 8)}
              </span>
            )}
          </div>

          <h2 className="gb-page__title">
            {isDiscovered ? activeClue.title : 'CLASSIFIED RECORD // REDACTED'}
          </h2>

          {isDiscovered ? (
            <>
              <p className="gb-page__copy">{activeClue.fragment}</p>

              {activeClue.metadata && (
                <div className="notes-reader__meta">
                  {Object.entries(activeClue.metadata).map(([k, v]) => (
                    <span key={k} className="app-badge">
                      {k.toUpperCase()}: {v}
                    </span>
                  ))}
                </div>
              )}

              {activeClue.unlockRewards.length > 0 && (
                <div>
                  <span className="app-badge app-badge--phosphor">UNLOCKED CAPABILITIES</span>
                  <div className="journal-relations" style={{ marginTop: '6px' }}>
                    {activeClue.unlockRewards.map((uid) => {
                      const unlock = getUnlockById(uid);
                      if (!unlock) return null;
                      return (
                        <button
                          key={uid}
                          type="button"
                          className="app-btn app-btn--active"
                          title={unlock.description}
                          onClick={() => openUri(unlock.target)}
                        >
                          {unlock.title} -&gt; {unlock.target}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="journal-redacted-box">
              <div>[CONTENT WITHHELD UNTIL DISCOVERY CONDITION IS MET]</div>
              <div style={{ marginTop: '6px' }}>TRACE HINT: {activeClue.redactedHint}</div>
              <div style={{ marginTop: '8px' }}>
                <button
                  type="button"
                  className="app-btn"
                  onClick={() => openUri(WORLD_DEFAULT_URI[activeClue.originWorld])}
                >
                  INVESTIGATE {WORLD_DEFAULT_URI[activeClue.originWorld]}
                </button>
              </div>
            </div>
          )}

          {activeClue.relatedClues.length > 0 && (
            <div>
              <span className="gb-muted">CROSS-WORLD CONNECTIONS:</span>
              <div className="journal-relations" style={{ marginTop: '6px' }}>
                {activeClue.relatedClues.map((relId) => {
                  const rel = getClueById(relId);
                  if (!rel) return null;
                  const relFound = Boolean(snapshot.discoveredClues[rel.id]);
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      className="app-btn"
                      onClick={() => {
                        setFilter('ALL');
                        setSelectedId(rel.id);
                      }}
                    >
                      {rel.code}: {relFound ? rel.title : 'REDACTED'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}

