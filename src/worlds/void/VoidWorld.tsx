import { useCallback, useEffect, useState } from 'react';
import type { DiscoveryEngine } from '@/engines/DiscoveryEngine';
import { useAudio } from '@/state/audioContext';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import { useNarrative } from '@/state/narrativeContext';
import { VoidWebGLCanvas } from './VoidWebGLCanvas';
import './VoidWorld.css';

interface VoidWorldProps {
  uri: string;
  onNavigate: (uri: string) => void;
  discovery: DiscoveryEngine;
}

interface VoidObject {
  id: string;
  title: string;
  coords: string;
  description: string;
  secretUri?: string;
}

const VOID_OBJECTS: readonly VoidObject[] = [
  {
    id: 'void-poly',
    title: '[01] SUSPENDED ICOSAHEDRON',
    coords: 'X:-03.40 Y:+00.80 Z:-02.00',
    description: 'Slowly rotating wireframe shell. A faint carrier ping echoes from void://monolith.',
    secretUri: 'void://monolith',
  },
  {
    id: 'void-echo',
    title: '[02] PHOSPHOR INTERFERENCE RING',
    coords: 'X:+03.80 Y:-01.10 Z:-04.00',
    description: 'Recurring 1997 packet timestamp loops inside a low-energy acoustic well.',
    secretUri: 'void://echo-well',
  },
  {
    id: 'void-shard',
    title: '[03] UNINDEXED TETRAHEDRON',
    coords: 'X:+00.60 Y:+02.50 Z:-07.00',
    description: 'Fragment tethered to the origin anchor. Audio hook ready: [ambient.sub_drone].',
    secretUri: 'void://null-anchor',
  },
];

const VOID_SUBLOCATIONS: Record<string, { title: string; log: string; link: string }> = {
  'void://monolith': {
    title: 'VOID://MONOLITH — HIDDEN OBELISK',
    log: 'You entered an unmapped monolith surface. Engraved header: "SECTOR 04 WAS NEVER EMPTY."',
    link: 'archive://',
  },
  'void://echo-well': {
    title: 'VOID://ECHO-WELL — DEEP DRIFT',
    log: 'Packets dropped on port 00 pool here indefinitely. Carrier frequency matches 00.47 MHz.',
    link: 'signal://',
  },
  'void://null-anchor': {
    title: 'VOID://NULL-ANCHOR — ZERO POINT',
    log: 'Origin tether intact. Distant architectural contours flicker toward dream://.',
    link: 'dream://',
  },
};

export function VoidWorld({ uri, onNavigate, discovery }: VoidWorldProps) {
  const { snapshot: narrative } = useNarrative();
  const { worldAnomaly } = useEvents();
  const { reducedFx } = useEffectsPreference();
  const { engine: audio, snapshot: audioSnap } = useAudio();
  const [coords, setCoords] = useState({ x: 0, y: 0, z: -12 });
  const [anomalyNonce, setAnomalyNonce] = useState(0);
  const [signalDropActive, setSignalDropActive] = useState(false);
  const [selected, setSelected] = useState<VoidObject | null>(null);
  const [deepScanFound, setDeepScanFound] = useState(() => discovery.hasDiscovered('void-deep-scan'));

  useEffect(() => {
    if (worldAnomaly?.world === 'void') {
      setAnomalyNonce((n) => n + 1);
    }
  }, [worldAnomaly]);

  // Brief bounded signal-drop telemetry ticks when VOID anomaly triggers
  useEffect(() => {
    if (anomalyNonce === 0 || reducedFx) {
      setSignalDropActive(false);
      return;
    }
    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (osReduced) {
      setSignalDropActive(false);
      return;
    }
    setSignalDropActive(true);
    const id = window.setTimeout(() => setSignalDropActive(false), 440);
    return () => window.clearTimeout(id);
  }, [anomalyNonce, reducedFx]);

  const handleCoords = useCallback((c: { x: number; y: number; z: number }) => {
    setCoords(c);
  }, []);

  const sub = VOID_SUBLOCATIONS[uri];
  if (sub) {
    const hasBeaconUnlock = narrative.unlockedRewards.includes('unlock-void-beacon');
    return (
      <div className="void-world">
        <VoidWebGLCanvas anomalyNonce={anomalyNonce} onCoordsChange={handleCoords} />
        <div className="void-readout">
          <span className="void-hud__label">HIDDEN SECTOR LOCKED // {uri}</span>
          <h2 className="gb-page__title">{sub.title}</h2>
          <p className="gb-page__copy">{sub.log}</p>
          {uri === 'void://monolith' && hasBeaconUnlock && (
            <p className="gb-page__copy">
              [DECODED INSCRIPTION — M. KESTREL]: "A deleted page only dies if the index forgets
              its coordinates."
            </p>
          )}
          <div className="gb-page__actions">
            <button type="button" className="app-btn app-btn--active" onClick={() => onNavigate('void://')}>
              RETURN TO VOID://
            </button>
            <button type="button" className="app-btn" onClick={() => onNavigate(sub.link)}>
              FOLLOW SIGNAL -&gt; {sub.link}
            </button>
            {hasBeaconUnlock && (
              <button type="button" className="app-btn" onClick={() => onNavigate('glitch://journal')}>
                OPEN JOURNAL
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const inspectObject = (obj: VoidObject) => {
    audio.playSfx('select');
    setSelected(obj);
    setAnomalyNonce((n) => n + 1);
    discovery.markDiscovered({ id: obj.id, uri: obj.secretUri ?? uri, depth: 1 });
  };

  const runDeepScan = () => {
    audio.playSfx('hidden-route');
    setAnomalyNonce((n) => n + 1);
    setDeepScanFound(true);
    discovery.markDiscovered({ id: 'void-deep-scan', uri: 'void://null-anchor', depth: 2 });
  };

  return (
    <div className="void-world" data-signal-drop={signalDropActive ? 'true' : 'false'}>
      <VoidWebGLCanvas anomalyNonce={anomalyNonce} onCoordsChange={handleCoords} />

      <div className="void-hud">
        <div className="void-hud__block">
          <span className="void-hud__label">VOID:// SPATIAL FIELD</span>
          <span>
            POS: {coords.x.toFixed(2)} / {coords.y.toFixed(2)} / {coords.z.toFixed(2)}
          </span>
        </div>
        <div className="void-hud__block">
          <div className="void-hud__head-row">
            <span className="void-hud__label">
              AUDIO HOOK [{audioSnap.prefs.muted ? 'MUTED' : audioSnap.status === 'running' ? 'ACTIVE' : 'STANDBY'}]
            </span>
            <span className="void-drop-ticks" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </div>
          <span>
            {worldAnomaly?.world === 'void'
              ? worldAnomaly.message
              : `channel: sub_void_drone (${audioSnap.ambientRunning ? 'live' : 'idle'})`}
          </span>
        </div>
      </div>

      <div className="void-objects">
        {VOID_OBJECTS.map((obj) => (
          <button
            key={obj.id}
            type="button"
            className="void-node-btn"
            onClick={() => inspectObject(obj)}
          >
            <span className="void-hud__label">{obj.title}</span>
            <span className="gb-muted">{obj.coords}</span>
          </button>
        ))}

        {deepScanFound && (
          <button
            type="button"
            className="void-node-btn void-node-btn--secret"
            onClick={() => onNavigate('void://null-anchor')}
          >
            <span className="app-badge app-badge--warn">HIDDEN PASSAGE</span>
            <span>OPEN void://null-anchor</span>
          </button>
        )}
      </div>

      {selected && (
        <div className="void-readout">
          <span className="void-hud__label">{selected.title}</span>
          <p className="gb-page__copy">{selected.description}</p>
          {selected.secretUri && (
            <div className="gb-page__actions">
              <button
                type="button"
                className="app-btn app-btn--active"
                onClick={() => onNavigate(selected.secretUri!)}
              >
                ENTER {selected.secretUri}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="void-footer">
        <div className="gb-page__actions">
          <button type="button" className="app-btn" onClick={() => setAnomalyNonce((n) => n + 1)}>
            TRIGGER ANOMALY
          </button>
          <button type="button" className="app-btn" onClick={runDeepScan}>
            SCAN DEEP FIELD
          </button>
        </div>
        <button type="button" className="app-btn" onClick={() => onNavigate('glitch://home')}>
          GLITCH://HOME
        </button>
      </div>
    </div>
  );
}

