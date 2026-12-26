import { useState } from 'react';
import './DesktopApps.css';

interface NoteFragment {
  id: string;
  title: string;
  integrity: string;
  hint: string;
  body: string;
}

const FRAGMENTS: readonly NoteFragment[] = [
  {
    id: 'frag-01',
    title: 'FRAG_01 // PORT 00',
    integrity: '82%',
    hint: 'glitch://port-00/echo',
    body:
      'Nobody assigned port 00 in the public registry. Yet packets still arrive on it every night at 03:14 UTC.\n\nIf the browser module comes online, start by probing glitch://port-00/echo before the cache rotates.',
  },
  {
    id: 'frag-02',
    title: 'FRAG_02 // MIRROR_07',
    integrity: '64%',
    hint: 'glitch://mirror-07',
    body:
      'Mirror 07 was supposed to be a static archival node.\nLast week its checksum changed without an operator commit. Look closely at glitch://mirror-07 when it mounts.',
  },
  {
    id: 'frag-03',
    title: 'FRAG_03 // SECTOR 04',
    integrity: '47% [CORRUPTED]',
    hint: 'glitch://sector-04/vault',
    body:
      'The directory map ends at sector 03 in the official spec.\nSomeone carved a ▒fourth▓ partition underneath: glitch://sector-04/vault.\nDo not trust the timestamps inside.',
  },
  {
    id: 'frag-04',
    title: 'FRAG_04 // 1997_CACHE',
    integrity: '91%',
    hint: 'glitch://archive/zero',
    body:
      'These pages were never deleted. The index simply stopped admitting they existed.\n\nEverything left behind settles in glitch://archive/zero.',
  },
];

export function RecoveredNotesApp() {
  const [selectedId, setSelectedId] = useState<string>(FRAGMENTS[0]!.id);
  const current = FRAGMENTS.find((f) => f.id === selectedId) ?? FRAGMENTS[0]!;

  return (
    <div className="app-pane">
      <div className="app-toolbar">
        <span className="app-badge app-badge--phosphor">RECOVERED FRAGMENTS ({FRAGMENTS.length})</span>
        <span className="app-badge">READ-ONLY</span>
      </div>

      <div className="notes-layout">
        <div className="notes-list" role="listbox" aria-label="Recovered note fragments">
          {FRAGMENTS.map((frag) => (
            <button
              key={frag.id}
              type="button"
              role="option"
              aria-selected={frag.id === current.id}
              className={`notes-item ${frag.id === current.id ? 'notes-item--active' : ''}`}
              onClick={() => setSelectedId(frag.id)}
            >
              {frag.title}
            </button>
          ))}
        </div>

        <article className="notes-reader">
          <div className="notes-reader__meta">
            <span className="app-badge">INTEGRITY: {current.integrity}</span>
            <span className="app-badge app-badge--warn">REF: {current.hint}</span>
          </div>
          <pre className="notes-reader__content">{current.body}</pre>
        </article>
      </div>
    </div>
  );
}

