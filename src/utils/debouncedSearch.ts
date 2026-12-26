import { useCallback, useEffect, useRef, useState } from 'react';

export interface DebounceController<T> {
  schedule(value: T, onFlush: (value: T, token: number) => void): number;
  cancel(): void;
  flush(): boolean;
  isPending(): boolean;
  getLatestToken(): number;
  setDelay(ms: number): void;
}

/**
 * Reusable timer + token-guarded debounce controller.
 * Outdated or cancelled schedules never fire stale callbacks.
 */
export function createDebounceController<T>(delayMs = 160): DebounceController<T> {
  let delay = Math.max(0, delayMs);
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let token = 0;
  let pendingValue: { value: T; onFlush: (value: T, token: number) => void; token: number } | null =
    null;

  const clearTimer = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  return {
    schedule(value, onFlush) {
      clearTimer();
      token += 1;
      const currentToken = token;
      pendingValue = { value, onFlush, token: currentToken };

      if (delay === 0) {
        pendingValue = null;
        onFlush(value, currentToken);
        return currentToken;
      }

      timerId = setTimeout(() => {
        timerId = null;
        const job = pendingValue;
        pendingValue = null;
        if (job && job.token === token) {
          job.onFlush(job.value, job.token);
        }
      }, delay);

      return currentToken;
    },

    cancel() {
      clearTimer();
      token += 1;
      pendingValue = null;
    },

    flush() {
      clearTimer();
      const job = pendingValue;
      pendingValue = null;
      if (!job || job.token !== token) return false;
      job.onFlush(job.value, job.token);
      return true;
    },

    isPending() {
      return pendingValue !== null;
    },

    getLatestToken() {
      return token;
    },

    setDelay(ms) {
      delay = Math.max(0, ms);
    },
  };
}

/**
 * React hook returning a debounced value while preserving immediate UI input state.
 * Clears immediately when value is an empty string (unless disabled).
 */
export function useDebouncedValue<T>(
  value: T,
  delayMs = 160,
  immediateEmpty = true,
): { debounced: T; pending: boolean; cancel: () => void } {
  const [debounced, setDebounced] = useState<T>(value);
  const [pending, setPending] = useState(false);
  const ctrlRef = useRef<DebounceController<T> | null>(null);

  if (!ctrlRef.current) {
    ctrlRef.current = createDebounceController<T>(delayMs);
  }

  useEffect(() => {
    ctrlRef.current?.setDelay(delayMs);
  }, [delayMs]);

  useEffect(() => {
    const ctrl = ctrlRef.current!;
    if (immediateEmpty && typeof value === 'string' && value === '') {
      ctrl.cancel();
      setDebounced(value);
      setPending(false);
      return;
    }

    setPending(true);
    ctrl.schedule(value, (nextVal) => {
      setDebounced(nextVal);
      setPending(false);
    });

    return () => {
      ctrl.cancel();
    };
  }, [value, delayMs, immediateEmpty]);

  const cancel = useCallback(() => {
    ctrlRef.current?.cancel();
    setPending(false);
  }, []);

  return { debounced, pending, cancel };
}

