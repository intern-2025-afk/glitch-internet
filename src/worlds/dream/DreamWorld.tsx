import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import type { DiscoveryEngine } from '@/engines/DiscoveryEngine';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import { useNarrative } from '@/state/narrativeContext';
import { DreamWebGLCanvas } from './DreamWebGLCanvas';
import './DreamWorld.css';

interface DreamWorldProps {
  uri: string;
  onNavigate: (uri: string) => void;
  discovery: DiscoveryEngine;
}

const DREAM_STATES = [
  { id: 0, label: 'STATE I // REM_DRIFT' },
  { id: 1, label: 'STATE II // INVERTED_HALL' },
  { id: 2, label: 'STATE III // DEEP_SUBSTRATE' },
] as const;

const AREA_COPY: Record<
  string,
  { title: string; eyebrow: string; body: string; exits: Array<{ uri: string; label: string }> }
> = {
  'dream://': {
    eyebrow: 'THRESHOLD // ARCHITECTURAL DRIFT',
    title: 'DREAM:// — IMPOSSIBLE STRUCTURES',
    body: 'Corridors fold backward into older renders. Environmental anomalies shift the latent geometry.',
    exits: [
      { uri: 'dream://atrium', label: 'ENTER dream://atrium' },
      { uri: 'dream://stairwell', label: 'ASCEND dream://stairwell' },
    ],
  },
  'dream://atrium': {
    eyebrow: 'AREA 01 // SUSPENDED ATRIUM',
    title: 'INVERTED ATRIUM',
    body: 'Columns hang down from an unrendered ceiling. Reflections lag three seconds behind movement.',
    exits: [
      { uri: 'dream://', label: 'RETURN dream://' },
      { uri: 'dream://stairwell', label: 'CROSS TO dream://stairwell' },
    ],
  },
  'dream://stairwell': {
    eyebrow: 'AREA 02 // NON-EUCLIDEAN LOOP',
    title: 'RECURSIVE STAIRWELL',
    body: 'Flight 09 returns to Flight 04. An anomalous wall seam leads deeper beneath the cache.',
    exits: [
      { uri: 'dream://atrium', label: 'BACK TO dream://atrium' },
      { uri: 'dream://deep-sleep', label: 'SLIP THROUGH -> dream://deep-sleep' },
    ],
  },
  'dream://deep-sleep': {
    eyebrow: 'AREA 03 // HIDDEN SUBSTRATE',
    title: 'DEEP SLEEP BUFFER',
    body: 'You bypassed the stairwell loop. Unallocated memory hums quietly beneath signal://port-00.',
    exits: [
      { uri: 'dream://', label: 'SURFACE -> dream://' },
      { uri: 'signal://port-00', label: 'FOLLOW HUM -> signal://port-00' },
    ],
  },
};

export function DreamWorld({ uri, onNavigate, discovery }: DreamWorldProps) {
  const { reducedFx } = useEffectsPreference();
  const { snapshot: narrative } = useNarrative();
  const { worldAnomaly } = useEvents();
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [dreamState, setDreamState] = useState(0);
  const [anomalyPulse, setAnomalyPulse] = useState(0);
  const [passageOpen, setPassageOpen] = useState(() => discovery.hasDiscovered('dream-seam'));

  useEffect(() => {
    if (worldAnomaly?.world === 'dream') {
      setAnomalyPulse((n) => n + 1);
    }
  }, [worldAnomaly]);

  useEffect(() => {
    if (uri === 'dream://deep-sleep') {
      discovery.markDiscovered({ id: 'dream-deep-sleep', uri, depth: 3 });
    }
    if (reducedFx || !layerRef.current) return;
    const tween = gsap.fromTo(
      layerRef.current,
      { opacity: 0.6, skewX: 1.5 },
      { opacity: 1, skewX: 0, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' },
    );
    return () => {
      tween.kill();
    };
  }, [uri, dreamState, reducedFx, discovery]);

  const area = AREA_COPY[uri] ?? AREA_COPY['dream://']!;

  const triggerAnomaly = () => {
    setAnomalyPulse((n) => n + 1);
    setDreamState((prev) => (prev + 1) % DREAM_STATES.length);
    setPassageOpen(true);
    discovery.markDiscovered({ id: 'dream-seam', uri: 'dream://deep-sleep', depth: 2 });
  };

  return (
    <div className="dream-world">
      <DreamWebGLCanvas dreamState={dreamState} anomalyPulse={anomalyPulse} />

      <div ref={layerRef} className="dream-layer">
        <div className="dream-header">
          <div className="app-toolbar__group">
            {DREAM_STATES.map((st) => (
              <button
                key={st.id}
                type="button"
                className={`app-btn ${dreamState === st.id ? 'app-btn--active' : ''}`}
                onClick={() => {
                  setDreamState(st.id);
                  setAnomalyPulse((n) => n + 1);
                }}
              >
                {st.label}
              </button>
            ))}
          </div>
          <button type="button" className="app-btn" onClick={() => onNavigate('glitch://home')}>
            GLITCH://HOME
          </button>
        </div>

        <div className="dream-panel">
          <span className="gb-page__eyebrow">{area.eyebrow}</span>
          <h2 className="gb-page__title">{area.title}</h2>
          <p className="gb-page__copy">{area.body}</p>
          {worldAnomaly?.world === 'dream' && (
            <span className="app-badge app-badge--warn">{worldAnomaly.message}</span>
          )}
          {narrative.currentLayer === 3 && uri === 'dream://deep-sleep' && (
            <p className="gb-page__copy">
              [PROJECT MERIDIEN SYNC]: Seven carriers stabilized. The buffer is no longer dreaming—it
              is preserving.
            </p>
          )}
        </div>

        <div className="dream-arch">
          {area.exits.map((ex) => (
            <button
              key={ex.uri}
              type="button"
              className="dream-portal"
              onClick={() => onNavigate(ex.uri)}
            >
              <span className="app-badge app-badge--phosphor">PASSAGE</span>
              <span>{ex.label}</span>
            </button>
          ))}

          <button
            type="button"
            className="dream-portal dream-portal--anomaly"
            onClick={triggerAnomaly}
          >
            <span className="app-badge app-badge--warn">ANOMALY</span>
            <span>TOUCH SHIFTING SEAM (MUTATES STATE)</span>
          </button>

          {passageOpen && uri !== 'dream://deep-sleep' && (
            <button
              type="button"
              className="dream-portal dream-portal--anomaly"
              onClick={() => onNavigate('dream://deep-sleep')}
            >
              <span className="app-badge app-badge--phosphor">UNLOCKED</span>
              <span>ENTER HIDDEN PASSAGE -&gt; dream://deep-sleep</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

