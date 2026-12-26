import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DiscoveryEngine, DiscoverySnapshot } from '@/engines/DiscoveryEngine';
import { createDiscoveryEngine } from '@/engines/discoveryEngineImpl';

interface DiscoveryContextValue {
  engine: DiscoveryEngine;
  snapshot: DiscoverySnapshot;
}

const DiscoveryContext = createContext<DiscoveryContextValue | null>(null);

export function DiscoveryProvider({ children }: { children: ReactNode }) {
  const engine = useMemo(() => createDiscoveryEngine(), []);
  const [snapshot, setSnapshot] = useState<DiscoverySnapshot>(() => engine.getSnapshot());

  useEffect(() => {
    engine.init();
    const unsub = engine.subscribe((next) => setSnapshot(next));
    return () => {
      unsub();
      engine.dispose();
    };
  }, [engine]);

  const value = useMemo<DiscoveryContextValue>(() => ({ engine, snapshot }), [engine, snapshot]);

  return <DiscoveryContext.Provider value={value}>{children}</DiscoveryContext.Provider>;
}

export function useDiscovery(): DiscoveryContextValue {
  const ctx = useContext(DiscoveryContext);
  if (!ctx) {
    throw new Error('useDiscovery must be used within DiscoveryProvider');
  }
  return ctx;
}

