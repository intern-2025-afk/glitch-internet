import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  createNarrativeEngine,
  type NarrativeEngine,
  type NarrativeSnapshot,
} from '@/mystery/NarrativeEngine';
import { useDiscovery } from './discoveryContext';

interface NarrativeContextValue {
  engine: NarrativeEngine;
  snapshot: NarrativeSnapshot;
}

const NarrativeContext = createContext<NarrativeContextValue | null>(null);

export function NarrativeProvider({ children }: { children: ReactNode }) {
  const { engine: discovery } = useDiscovery();
  const engine = useMemo(() => createNarrativeEngine(discovery), [discovery]);
  const [snapshot, setSnapshot] = useState<NarrativeSnapshot>(() => engine.getSnapshot());

  useEffect(() => {
    engine.init();
    const unsub = engine.subscribe((next) => setSnapshot(next));
    return () => {
      unsub();
      engine.dispose();
    };
  }, [engine]);

  const value = useMemo<NarrativeContextValue>(() => ({ engine, snapshot }), [engine, snapshot]);

  return <NarrativeContext.Provider value={value}>{children}</NarrativeContext.Provider>;
}

export function useNarrative(): NarrativeContextValue {
  const ctx = useContext(NarrativeContext);
  if (!ctx) {
    throw new Error('useNarrative must be used within NarrativeProvider');
  }
  return ctx;
}

