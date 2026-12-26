import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createNamespacedStorage } from '@/engines/storage';

export type FxModePreference = 'auto' | 'full' | 'reduced';

interface EffectsPreferenceContextValue {
  /** Effective reduced-motion / calm-FX state combining OS preference and user override. */
  reducedFx: boolean;
  /** True when the OS/browser requests prefers-reduced-motion: reduce. */
  systemReducedMotion: boolean;
  preference: FxModePreference;
  toggleFx: () => void;
}

const storage = createNamespacedStorage('glitch://');
const STORAGE_KEY = 'fx-mode';

const EffectsPreferenceContext = createContext<EffectsPreferenceContextValue | null>(null);

function readInitialPreference(): FxModePreference {
  const saved = storage.read<string>(STORAGE_KEY, 'auto');
  if (saved === 'full' || saved === 'reduced' || saved === 'auto') return saved;
  return 'auto';
}

function readSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function EffectsPreferenceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<FxModePreference>(() => readInitialPreference());
  const [systemReducedMotion, setSystemReducedMotion] = useState<boolean>(() =>
    readSystemReducedMotion(),
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystemReducedMotion(event.matches);
    };
    setSystemReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const reducedFx =
    preference === 'reduced' ? true : preference === 'full' ? false : systemReducedMotion;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.fxMode = reducedFx ? 'reduced' : 'full';
  }, [reducedFx]);

  const toggleFx = useCallback(() => {
    setPreference((prev) => {
      const currentReduced =
        prev === 'reduced' ? true : prev === 'full' ? false : systemReducedMotion;
      const next: FxModePreference = currentReduced ? 'full' : 'reduced';
      const persisted = storage.write(STORAGE_KEY, next);
      return persisted ? next : prev;
    });
  }, [systemReducedMotion]);

  const value = useMemo<EffectsPreferenceContextValue>(
    () => ({
      reducedFx,
      systemReducedMotion,
      preference,
      toggleFx,
    }),
    [reducedFx, systemReducedMotion, preference, toggleFx],
  );

  return (
    <EffectsPreferenceContext.Provider value={value}>
      {children}
    </EffectsPreferenceContext.Provider>
  );
}

export function useEffectsPreference(): EffectsPreferenceContextValue {
  const ctx = useContext(EffectsPreferenceContext);
  if (!ctx) {
    throw new Error('useEffectsPreference must be used within EffectsPreferenceProvider');
  }
  return ctx;
}

