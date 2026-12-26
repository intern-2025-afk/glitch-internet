import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createAudioEngine, type AudioEngine, type AudioSnapshot } from '@/audio/AudioEngine';
import { attachAudioEventAdapter } from '@/audio/AudioEventAdapter';
import { useEffectsPreference } from './effectsPreference';
import { useEvents } from './eventContext';
import { useNarrative } from './narrativeContext';

interface AudioContextValue {
  engine: AudioEngine;
  snapshot: AudioSnapshot;
}

const AudioContextReact = createContext<AudioContextValue | null>(null);

export function AudioProvider({ children }: { children: ReactNode }) {
  const { reducedFx } = useEffectsPreference();
  const { eventEngine } = useEvents();
  const { snapshot: narrative } = useNarrative();

  const engine = useMemo(() => createAudioEngine(), []);
  const [snapshot, setSnapshot] = useState<AudioSnapshot>(() => engine.getSnapshot());
  const prevMainRef = useRef(narrative.mainDiscoveredCount + narrative.optionalDiscoveredCount);

  useEffect(() => {
    const unsubSnap = engine.subscribe((next) => setSnapshot(next));
    const unsubEvents = attachAudioEventAdapter(engine, eventEngine);

    const onFirstGesture = () => {
      void engine.unlockFromGesture().then((unlocked) => {
        if (unlocked) {
          window.removeEventListener('pointerdown', onFirstGesture);
          window.removeEventListener('keydown', onFirstGesture);
        }
      });
    };

    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      unsubEvents();
      unsubSnap();
      engine.dispose();
    };
  }, [engine, eventEngine]);

  useEffect(() => {
    engine.setReducedMotion(reducedFx);
  }, [engine, reducedFx]);

  // Subtle discovery chime when a new narrative clue unlocks
  useEffect(() => {
    const total = narrative.mainDiscoveredCount + narrative.optionalDiscoveredCount;
    if (total > prevMainRef.current) {
      engine.playSfx('discovery');
    }
    prevMainRef.current = total;
  }, [engine, narrative.mainDiscoveredCount, narrative.optionalDiscoveredCount]);

  const value = useMemo<AudioContextValue>(() => ({ engine, snapshot }), [engine, snapshot]);

  return <AudioContextReact.Provider value={value}>{children}</AudioContextReact.Provider>;
}

export function useAudio(): AudioContextValue {
  const ctx = useContext(AudioContextReact);
  if (!ctx) {
    throw new Error('useAudio must be used within AudioProvider');
  }
  return ctx;
}

