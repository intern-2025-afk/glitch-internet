export interface ClientStorage {
  read<T>(key: string, fallback: T): T;
  write<T>(key: string, value: T): boolean;
  remove(key: string): void;
}

/**
 * Safe localStorage wrapper scoped to a namespace prefix.
 * Fails gracefully when storage is unavailable or quota-limited.
 */
export function createNamespacedStorage(namespace = 'glitch://'): ClientStorage {
  const prefixKey = (key: string) => `${namespace}${key}`;

  return {
    read<T>(key: string, fallback: T): T {
      if (typeof window === 'undefined' || !window.localStorage) return fallback;
      try {
        const raw = window.localStorage.getItem(prefixKey(key));
        if (raw === null) return fallback;
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    write<T>(key: string, value: T): boolean {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      try {
        window.localStorage.setItem(prefixKey(key), JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(key: string): void {
      if (typeof window === 'undefined' || !window.localStorage) return;
      try {
        window.localStorage.removeItem(prefixKey(key));
      } catch {
        // Ignore storage access errors in restricted contexts.
      }
    },
  };
}

