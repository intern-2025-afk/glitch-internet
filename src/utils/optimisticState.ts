export interface OptimisticCommitResult {
  committed: boolean;
  rolledBack: boolean;
}

/**
 * Executes an immediate optimistic state mutation, persists via ClientStorage (or callback),
 * and rolls back cleanly if persistence returns false or throws.
 */
export function commitOptimistic<S>(params: {
  snapshotPrev: () => S;
  apply: () => void;
  persist: () => boolean;
  rollback: (prev: S) => void;
  onPersistFailure?: () => void;
}): OptimisticCommitResult {
  const prev = params.snapshotPrev();
  params.apply();

  let ok = false;
  try {
    ok = params.persist();
  } catch {
    ok = false;
  }

  if (!ok) {
    params.rollback(prev);
    params.onPersistFailure?.();
    return { committed: false, rolledBack: true };
  }

  return { committed: true, rolledBack: false };
}

/**
 * Prevents duplicate rapid triggers for an identical action key.
 */
export function createActionDeduper(windowMs = 180): (key: string) => boolean {
  const seen = new Map<string, number>();

  return (key: string) => {
    const now = Date.now();
    const prev = seen.get(key) ?? 0;
    if (now - prev < windowMs) return false;
    seen.set(key, now);
    return true;
  };
}

