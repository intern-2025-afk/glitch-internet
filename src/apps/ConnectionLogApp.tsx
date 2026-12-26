import { useEffect, useRef, useState } from 'react';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import './DesktopApps.css';

interface ConnectionEntry {
  id: number;
  time: string;
  direction: 'IN' | 'OUT';
  target: string;
  status: 'ECHO' | 'DROPPED' | 'ERR_HANDSHAKE' | 'LEAK';
}

const STREAM_TEMPLATES: readonly Omit<ConnectionEntry, 'id' | 'time'>[] = [
  { direction: 'IN', target: '192.0.2.0:00 // unallocated', status: 'DROPPED' },
  { direction: 'OUT', target: 'glitch://sector-04/relay', status: 'ECHO' },
  { direction: 'IN', target: 'mirror-07.ghost:404', status: 'ERR_HANDSHAKE' },
  { direction: 'OUT', target: 'port-00.local -> cache_97', status: 'LEAK' },
  { direction: 'IN', target: 'unknown-origin :: [0x09]', status: 'ERR_HANDSHAKE' },
  { direction: 'OUT', target: 'glitch://archive/zero', status: 'DROPPED' },
];

function nowStamp(): string {
  return new Date().toISOString().slice(11, 19);
}

export function ConnectionLogApp() {
  const { reducedFx } = useEffectsPreference();
  const { eventEngine } = useEvents();
  const seqRef = useRef(5);
  const [paused, setPaused] = useState(false);
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [entries, setEntries] = useState<ConnectionEntry[]>([
    { id: 1, time: '03:14:09', direction: 'IN', target: 'port-00.local', status: 'ECHO' },
    { id: 2, time: '03:14:14', direction: 'OUT', target: 'glitch://sector-04/vault', status: 'ERR_HANDSHAKE' },
    { id: 3, time: '03:14:21', direction: 'IN', target: 'mirror-07.ghost', status: 'LEAK' },
    { id: 4, time: '03:14:29', direction: 'OUT', target: '192.0.2.0:00', status: 'DROPPED' },
  ]);

  useEffect(() => {
    return eventEngine.on('connection:log', (payload) => {
      const next: ConnectionEntry = {
        id: seqRef.current++,
        time: nowStamp(),
        direction: payload.direction,
        target: payload.target,
        status: payload.status,
      };
      setEntries((prev) => [next, ...prev].slice(0, 24));
    });
  }, [eventEngine]);

  useEffect(() => {
    if (paused || reducedFx) return;
    const id = window.setInterval(() => {
      const template = STREAM_TEMPLATES[Math.floor(Math.random() * STREAM_TEMPLATES.length)]!;
      const next: ConnectionEntry = {
        id: seqRef.current++,
        time: nowStamp(),
        ...template,
      };
      setEntries((prev) => [next, ...prev].slice(0, 24));
    }, 3600);
    return () => window.clearInterval(id);
  }, [paused, reducedFx]);

  const handleInjectProbe = () => {
    const next: ConnectionEntry = {
      id: seqRef.current++,
      time: nowStamp(),
      direction: 'OUT',
      target: 'manual-probe -> glitch://port-00/echo',
      status: Math.random() < 0.5 ? 'ECHO' : 'ERR_HANDSHAKE',
    };
    setEntries((prev) => [next, ...prev].slice(0, 24));
  };

  const visibleEntries = errorsOnly
    ? entries.filter((e) => e.status === 'ERR_HANDSHAKE' || e.status === 'DROPPED')
    : entries;

  return (
    <div className="app-pane">
      <div className="app-toolbar">
        <div className="app-toolbar__group">
          <button
            type="button"
            className={`app-btn ${errorsOnly ? 'app-btn--active' : ''}`}
            onClick={() => setErrorsOnly((v) => !v)}
          >
            {errorsOnly ? 'FILTER: ERRORS' : 'FILTER: ALL'}
          </button>
          <button
            type="button"
            className={`app-btn ${paused ? 'app-btn--active' : ''}`}
            onClick={() => setPaused((v) => !v)}
          >
            {paused ? 'RESUME' : 'PAUSE'}
          </button>
        </div>
        <button type="button" className="app-btn" onClick={handleInjectProbe}>
          SEND PROBE
        </button>
      </div>

      <div className="log-stream" role="log" aria-live="polite">
        {visibleEntries.map((entry) => {
          const isError = entry.status === 'ERR_HANDSHAKE' || entry.status === 'DROPPED';
          return (
            <div
              key={entry.id}
              className={`log-entry ${isError ? 'log-entry--error' : 'log-entry--echo'}`}
            >
              <span className="log-entry__time">{entry.time}</span>
              <span className="log-entry__dir">[{entry.direction}]</span>
              <span className="log-entry__host">{entry.target}</span>
              <span className={`app-badge ${isError ? 'app-badge--error' : 'app-badge--phosphor'}`}>
                {entry.status}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

