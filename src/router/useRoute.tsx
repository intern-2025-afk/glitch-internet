import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_GLITCH_URI, parseGlitchUri } from './protocol';
import { resolveGlitchRoute, type ResolvedGlitchRoute } from './routes';

interface RouteContextValue {
  route: ResolvedGlitchRoute;
  navigate: (nextUri: string, options?: { replace?: boolean }) => void;
}

const RouteContext = createContext<RouteContextValue | null>(null);

function readUriFromLocation(): string {
  if (typeof window === 'undefined') return DEFAULT_GLITCH_URI;
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return DEFAULT_GLITCH_URI;
  return hash;
}

export function RouteProvider({ children }: { children: ReactNode }) {
  const [rawUri, setRawUri] = useState<string>(() => readUriFromLocation());

  useEffect(() => {
    const onHashChange = () => {
      setRawUri(readUriFromLocation());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextUri: string, options?: { replace?: boolean }) => {
    const parsed = parseGlitchUri(nextUri);
    const target = parsed.valid ? parsed.normalized : nextUri.trim();
    const targetHash = `#${target}`;

    if (typeof window !== 'undefined') {
      if (options?.replace) {
        window.history.replaceState(null, '', targetHash);
        setRawUri(target);
      } else {
        window.location.hash = target;
      }
    } else {
      setRawUri(target);
    }
  }, []);

  const route = useMemo(() => resolveGlitchRoute(rawUri), [rawUri]);

  const value = useMemo<RouteContextValue>(() => ({ route, navigate }), [route, navigate]);

  return <RouteContext.Provider value={value}>{children}</RouteContext.Provider>;
}

export function useRoute(): RouteContextValue {
  const ctx = useContext(RouteContext);
  if (!ctx) {
    throw new Error('useRoute must be used within a RouteProvider');
  }
  return ctx;
}

