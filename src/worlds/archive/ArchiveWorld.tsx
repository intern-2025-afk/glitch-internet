import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import gsap from 'gsap';
import { TraceText } from '@/components/TraceText';
import type { DiscoveryEngine } from '@/engines/DiscoveryEngine';
import { useAudio } from '@/state/audioContext';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import { useNarrative } from '@/state/narrativeContext';
import { useDebouncedValue } from '@/utils/debouncedSearch';
import { getArchiveDocuments, type ArchiveCategory } from './archiveData';
import { ARCHIVE_PUZZLES, validateArchivePuzzle, type ArchivePuzzle } from './archivePuzzles';
import './ArchiveWorld.css';

interface ArchiveWorldProps {
  uri: string;
  onNavigate: (uri: string) => void;
  discovery: DiscoveryEngine;
}

type CategoryFilter = 'ALL' | ArchiveCategory;

export function ArchiveWorld({ uri, onNavigate, discovery }: ArchiveWorldProps) {
  const { reducedFx } = useEffectsPreference();
  const { snapshot: narrative } = useNarrative();
  const { worldAnomaly } = useEvents();
  const { engine: audio } = useAudio();
  const viewerRef = useRef<HTMLElement | null>(null);
  const availableDocs = useMemo(
    () => getArchiveDocuments(narrative.unlockedRewards),
    [narrative.unlockedRewards],
  );
  const [query, setQuery] = useState('');
  const { debounced: debouncedQuery, pending: searchPending } = useDebouncedValue(query, 160);
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [selectedId, setSelectedId] = useState<string>(availableDocs[0]!.id);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el || reducedFx) return;
    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (osReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0.68, y: 4 },
        { opacity: 1, y: 0, duration: 0.24, ease: 'power3.out', clearProps: 'transform,opacity' },
      );
      gsap.fromTo(
        '.archive-viewer__scanbar',
        { scaleX: 0, opacity: 0.9 },
        { scaleX: 1, opacity: 0.25, duration: 0.42, ease: 'power2.out', clearProps: 'transform,opacity' },
      );
    }, el);
    return () => ctx.revert();
  }, [selectedId, reducedFx]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [solvedMap, setSolvedMap] = useState<Record<string, boolean>>(() => ({
    'puzzle-cipher': discovery.hasDiscovered('archive:puzzle-cipher'),
    'puzzle-hex': discovery.hasDiscovered('archive:puzzle-hex'),
    'puzzle-vault': discovery.hasDiscovered('archive:puzzle-vault'),
  }));

  if (uri === 'archive://vault-04') {
    const unlocked = solvedMap['puzzle-vault'];
    return (
      <article className="gb-page">
        <p className="gb-page__eyebrow">ARCHIVE://VAULT-04 // SEALED PARTITION</p>
        <h2 className="gb-page__title">
          {unlocked ? 'PARTITION 04 DECRYPTED' : 'ACCESS DENIED — SEALED PARTITION'}
        </h2>
        <p className="gb-page__copy">
          {unlocked
            ? 'Recovered master manifest: All seven protocols share a single clock offset originating from 03.14 MHz on signal://port-00.'
            : 'Solve Puzzle 03 inside archive:// using incident year and partition number to unseal Vault 04.'}
        </p>
        <div className="gb-page__actions">
          <button type="button" className="app-btn app-btn--active" onClick={() => onNavigate('archive://')}>
            RETURN TO ARCHIVE://
          </button>
          {unlocked && (
            <button type="button" className="app-btn" onClick={() => onNavigate('signal://port-00')}>
              OPEN signal://port-00
            </button>
          )}
        </div>
      </article>
    );
  }

  const docs = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return availableDocs.filter((doc) => {
      if (category !== 'ALL' && doc.category !== category) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.code.toLowerCase().includes(q) ||
        doc.body.toLowerCase().includes(q)
      );
    });
  }, [availableDocs, debouncedQuery, category]);

  const activeDoc = docs.find((d) => d.id === selectedId) ?? docs[0] ?? availableDocs[0]!;

  const handlePuzzleSubmit = (puzzle: ArchivePuzzle) => (e: FormEvent) => {
    e.preventDefault();
    const val = answers[puzzle.id] ?? '';
    if (validateArchivePuzzle(puzzle.id, val)) {
      setSolvedMap((prev) => ({ ...prev, [puzzle.id]: true }));
      setFeedback((prev) => ({ ...prev, [puzzle.id]: puzzle.rewardText }));
      discovery.markDiscovered({
        id: `archive:${puzzle.id}`,
        uri: puzzle.rewardUri,
        depth: 2,
      });
    } else {
      setFeedback((prev) => ({
        ...prev,
        [puzzle.id]: `CHECKSUM MISMATCH. HINT: ${puzzle.hint}`,
      }));
    }
  };

  return (
    <div className="archive-world">
      <div className="gb-page">
        <p className="gb-page__eyebrow">ARCHIVE:// — RECOVERED DIGITAL ARCHIVE ({availableDocs.length} RECORDS)</p>
        {worldAnomaly?.world === 'archive' && (
          <span className="app-badge app-badge--warn">{worldAnomaly.message}</span>
        )}
      </div>

      <div className="lost-controls">
        <input
          type="search"
          className="lost-search"
          aria-label="Search archive documents"
          placeholder="Search documents, codes, or text..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="app-toolbar__group">
          {(['ALL', 'CLASSIFIED', 'RECOVERED', 'CORRUPTED', 'REDACTED', 'ENCRYPTED'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                className={`app-btn ${category === cat ? 'app-btn--active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ),
          )}
        </div>
        <span className="gb-muted" role="status" aria-live="polite">
          {searchPending ? 'SCANNING...' : `${docs.length} MATCHES`}
        </span>
      </div>

      <div className="archive-split">
        <div className="archive-list" role="listbox" aria-label="Archive documents">
          {docs.length === 0 ? (
            <p className="gb-muted" role="status">
              NO ARCHIVE RECORDS MATCH QUERY.
            </p>
          ) : (
            docs.map((doc) => {
              const q = debouncedQuery.trim().toLowerCase();
              const matchScope = !q
                ? null
                : doc.code.toLowerCase().includes(q)
                  ? 'CODE'
                  : doc.title.toLowerCase().includes(q)
                    ? 'TITLE'
                    : 'BODY';
              return (
                <button
                  key={doc.id}
                  type="button"
                  role="option"
                  aria-selected={doc.id === activeDoc.id}
                  className={`archive-item ${doc.id === activeDoc.id ? 'archive-item--active' : ''} ${
                    matchScope ? 'archive-item--matched' : ''
                  }`}
                  onClick={() => {
                    audio.playSfx('archive-open');
                    setSelectedId(doc.id);
                  }}
                >
                  <span>
                    [<TraceText text={doc.code} query={debouncedQuery} />]{' '}
                    <TraceText text={doc.title} query={debouncedQuery} />
                  </span>
                  <span className="archive-item__meta">
                    <span className="gb-muted">
                      {doc.category} // {doc.date}
                    </span>
                    {matchScope && (
                      <span className="app-badge app-badge--phosphor">TRACE // {matchScope}</span>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <article ref={viewerRef} className="archive-viewer">
          <div className="archive-viewer__scanbar" aria-hidden="true" />
          <div className="notes-reader__meta">
            <span className="app-badge app-badge--phosphor">{activeDoc.code}</span>
            <span className="app-badge">{activeDoc.category}</span>
            <span className="app-badge">SECTOR: {activeDoc.sector}</span>
            <span className="app-badge">INTEGRITY: {activeDoc.integrity}</span>
            <span className="app-badge app-badge--warn">CLEARANCE: {activeDoc.clearance}</span>
          </div>
          <h3 className="gb-page__title">
            <TraceText text={activeDoc.title} query={debouncedQuery} />
          </h3>
          <div key={activeDoc.id} className="fs-preview">
            <pre className="fs-preview__body">
              <TraceText text={activeDoc.body} query={debouncedQuery} />
            </pre>
          </div>
        </article>
      </div>

      <section className="archive-puzzles" aria-label="Archive decryption puzzles">
        {ARCHIVE_PUZZLES.map((puzzle) => {
          const solved = Boolean(solvedMap[puzzle.id]);
          return (
            <div
              key={puzzle.id}
              className={`archive-puzzle ${solved ? 'archive-puzzle--solved' : ''}`}
            >
              <span className={`app-badge ${solved ? 'app-badge--phosphor' : 'app-badge--warn'}`}>
                {solved ? 'VERIFIED' : 'LOCKED'} // {puzzle.title}
              </span>
              <p className="gb-muted">{puzzle.prompt}</p>
              <form className="archive-puzzle__form" onSubmit={handlePuzzleSubmit(puzzle)}>
                <input
                  type="text"
                  className="archive-puzzle__input"
                  aria-label={puzzle.title}
                  placeholder="Enter decoded key..."
                  value={answers[puzzle.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [puzzle.id]: e.target.value }))
                  }
                />
                <button type="submit" className="app-btn">
                  VERIFY
                </button>
              </form>
              {feedback[puzzle.id] && <p className="gb-muted">{feedback[puzzle.id]}</p>}
              {solved && (
                <button
                  type="button"
                  className="app-btn app-btn--active"
                  onClick={() => onNavigate(puzzle.rewardUri)}
                >
                  OPEN {puzzle.rewardUri}
                </button>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

