import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { EventEngine, GlitchEventMap } from '@/engines/EventEngine';
import { createEventEngine } from '@/engines/eventEngineImpl';
import type { ActiveAnomaly, RandomEventEngine } from '@/engines/RandomEventEngine';
import { createRandomEventEngine } from '@/engines/randomEventEngineImpl';
import { buildAnomalyCatalog } from '@/events/AnomalyCatalog';
import { useDiscovery } from './discoveryContext';
import { useEffectsPreference } from './effectsPreference';
import { useNarrative } from './narrativeContext';

interface StatusOverride {
  code: string;
  label: string;
  tone: 'phosphor' | 'amber' | 'red';
  expiresAt: number;
}

interface EventContextValue {
  eventEngine: EventEngine;
  randomEventEngine: RandomEventEngine;
  activeAnomalies: readonly ActiveAnomaly[];
  statusOverride: StatusOverride | null;
  signalAnomaly: GlitchEventMap['signal:anomaly'] | null;
  worldAnomaly: GlitchEventMap['world:anomaly'] | null;
  setScopeContext: (world: string | null, uri: string | null) => void;
}

const EventContext = createContext<EventContextValue | null>(null);

export function EventProvider({ children }: { children: ReactNode }) {
  const { snapshot: discoverySnap } = useDiscovery();
  const { snapshot: narrativeSnap } = useNarrative();
  const { reducedFx } = useEffectsPreference();

  const eventEngine = useMemo(() => createEventEngine(), []);
  const randomEventEngine = useMemo(
    () => createRandomEventEngine({ eventEngine }),
    [eventEngine],
  );

  const [activeAnomalies, setActiveAnomalies] = useState<readonly ActiveAnomaly[]>([]);
  const [statusOverride, setStatusOverride] = useState<StatusOverride | null>(null);
  const [signalAnomaly, setSignalAnomaly] = useState<GlitchEventMap['signal:anomaly'] | null>(null);
  const [worldAnomaly, setWorldAnomaly] = useState<GlitchEventMap['world:anomaly'] | null>(null);

  const prevCluesRef = useRef<Set<string>>(new Set(Object.keys(narrativeSnap.discoveredClues)));

  useEffect(() => {
    eventEngine.init();
    randomEventEngine.init();

    const catalog = buildAnomalyCatalog(eventEngine);
    const unregs = catalog.map((desc) => randomEventEngine.register(desc));

    const unsubActive = randomEventEngine.subscribe((active) => {
      setActiveAnomalies(active);
      const now = Date.now();
      setStatusOverride((prev) => (prev && now < prev.expiresAt ? prev : null));
      setSignalAnomaly((prev) => (prev && now < prev.expiresAt ? prev : null));
      setWorldAnomaly((prev) => (prev && now < prev.expiresAt ? prev : null));
    });

    const unsubStatus = eventEngine.on('system:status', (payload) => {
      setStatusOverride(payload);
    });

    const unsubSig = eventEngine.on('signal:anomaly', (payload) => {
      setSignalAnomaly(payload);
    });

    const unsubWorld = eventEngine.on('world:anomaly', (payload) => {
      setWorldAnomaly(payload);
    });

    randomEventEngine.start();

    return () => {
      unsubActive();
      unsubStatus();
      unsubSig();
      unsubWorld();
      unregs.forEach((u) => u());
      randomEventEngine.dispose();
      eventEngine.dispose();
    };
  }, [eventEngine, randomEventEngine]);

  // Synchronize Discovery, Narrative, and Reduced-FX context and notify newly unlocked clues
  useEffect(() => {
    randomEventEngine.setContext({
      discoveryCount: discoverySnap.records.length,
      mysteryLayer: narrativeSnap.currentLayer,
      discoveredClues: narrativeSnap.discoveredClues,
      unlockedRewards: narrativeSnap.unlockedRewards,
      reducedFx,
    });

    const currentIds = Object.keys(narrativeSnap.discoveredClues);
    const newlyUnlocked = currentIds.filter((id) => !prevCluesRef.current.has(id));
    if (newlyUnlocked.length > 0) {
      newlyUnlocked.forEach((id) => prevCluesRef.current.add(id));
      randomEventEngine.notifyCluesUnlocked(newlyUnlocked);
    }
  }, [
    randomEventEngine,
    discoverySnap.records.length,
    narrativeSnap.currentLayer,
    narrativeSnap.discoveredClues,
    narrativeSnap.unlockedRewards,
    reducedFx,
  ]);

  const setScopeContext = useCallback(
    (world: string | null, uri: string | null) => {
      randomEventEngine.setContext({ activeWorld: world, activeUri: uri });
    },
    [randomEventEngine],
  );

  const value = useMemo<EventContextValue>(
    () => ({
      eventEngine,
      randomEventEngine,
      activeAnomalies,
      statusOverride,
      signalAnomaly,
      worldAnomaly,
      setScopeContext,
    }),
    [
      eventEngine,
      randomEventEngine,
      activeAnomalies,
      statusOverride,
      signalAnomaly,
      worldAnomaly,
      setScopeContext,
    ],
  );

  return <EventContext.Provider value={value}>{children}</EventContext.Provider>;
}

export function useEvents(): EventContextValue {
  const ctx = useContext(EventContext);
  if (!ctx) {
    throw new Error('useEvents must be used within EventProvider');
  }
  return ctx;
}

