import type { AnomalyCategory, EventEngine } from './EventEngine.ts';
import type {
  ActiveAnomaly,
  AnomalyEvaluationContext,
  RandomEventDescriptor,
  RandomEventEngine,
  RandomEventTrigger,
} from './RandomEventEngine.ts';
import { createNamespacedStorage, type ClientStorage } from './storage.ts';
import type { Unsubscribe } from './types.ts';

const EVENT_STATE_KEY = 'events:state:v1';
const GLOBAL_MIN_GAP_MS = 14000;
const TICK_INTERVAL_MS = 4500;

interface PersistedEventState {
  version: 1;
  lastTriggeredAt: Record<string, number>;
  completedOneShots: string[];
}

function sanitizeEventState(raw: unknown): PersistedEventState {
  const lastTriggeredAt: Record<string, number> = {};
  const completedOneShots: string[] = [];

  if (raw && typeof raw === 'object') {
    const obj = raw as { lastTriggeredAt?: unknown; completedOneShots?: unknown };
    if (obj.lastTriggeredAt && typeof obj.lastTriggeredAt === 'object') {
      for (const [k, v] of Object.entries(obj.lastTriggeredAt)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          lastTriggeredAt[k] = v;
        }
      }
    }
    if (Array.isArray(obj.completedOneShots)) {
      for (const id of obj.completedOneShots) {
        if (typeof id === 'string' && !completedOneShots.includes(id)) {
          completedOneShots.push(id);
        }
      }
    }
  }

  return { version: 1, lastTriggeredAt, completedOneShots };
}

export function createRandomEventEngine(params: {
  eventEngine: EventEngine;
  storage?: ClientStorage;
  tickIntervalMs?: number;
  globalMinGapMs?: number;
  rng?: () => number;
}): RandomEventEngine {
  const { eventEngine } = params;
  const storage = params.storage ?? createNamespacedStorage('glitch://');
  const tickMs = params.tickIntervalMs ?? TICK_INTERVAL_MS;
  const minGapMs = params.globalMinGapMs ?? GLOBAL_MIN_GAP_MS;
  const rng = params.rng ?? Math.random;

  let persisted = sanitizeEventState(storage.read<unknown>(EVENT_STATE_KEY, null));
  const descriptors = new Map<string, RandomEventDescriptor>();
  let activeAnomalies: ActiveAnomaly[] = [];
  const subscribers = new Set<(active: readonly ActiveAnomaly[]) => void>();
  const chainTimers = new Set<ReturnType<typeof setTimeout>>();

  let intervalId: ReturnType<typeof setInterval> | null = null;
  let running = false;
  let lastGlobalTriggerAt = 0;

  let context: AnomalyEvaluationContext = {
    activeWorld: null,
    activeUri: null,
    discoveryCount: 0,
    mysteryLayer: 1,
    discoveredClues: {},
    unlockedRewards: [],
    reducedFx: false,
  };

  const saveState = () => {
    storage.write(EVENT_STATE_KEY, persisted);
  };

  const emitActive = () => {
    const snap = activeAnomalies.map((a) => ({ ...a }));
    subscribers.forEach((fn) => fn(snap));
  };

  const isEligible = (
    desc: RandomEventDescriptor,
    nowMs: number,
    options?: { ignoreCooldown?: boolean; ignoreWorldScope?: boolean },
  ): boolean => {
    if (desc.persistOnce && persisted.completedOneShots.includes(desc.id)) {
      return false;
    }
    if (!options?.ignoreCooldown) {
      const last = persisted.lastTriggeredAt[desc.id] ?? 0;
      if (nowMs - last < desc.cooldownMs) return false;
    }
    if (desc.minDiscoveryCount !== undefined && context.discoveryCount < desc.minDiscoveryCount) {
      return false;
    }
    if (desc.minMysteryLayer !== undefined && context.mysteryLayer < desc.minMysteryLayer) {
      return false;
    }
    if (
      desc.prerequisiteClues &&
      !desc.prerequisiteClues.every((cid) => Boolean(context.discoveredClues[cid]))
    ) {
      return false;
    }
    if (!options?.ignoreWorldScope && desc.worldScope && desc.worldScope.length > 0) {
      if (!context.activeWorld || !desc.worldScope.includes(context.activeWorld)) {
        return false;
      }
    }
    return true;
  };

  const fireDescriptor = (
    desc: RandomEventDescriptor,
    nowMs: number,
  ): RandomEventTrigger => {
    const category: AnomalyCategory = desc.category ?? 'system';
    const title = desc.title ?? desc.id;
    const duration = desc.durationMs ?? 8000;
    const expiresAt = nowMs + duration;

    lastGlobalTriggerAt = nowMs;
    persisted = {
      version: 1,
      lastTriggeredAt: { ...persisted.lastTriggeredAt, [desc.id]: nowMs },
      completedOneShots:
        desc.persistOnce && !persisted.completedOneShots.includes(desc.id)
          ? [...persisted.completedOneShots, desc.id]
          : persisted.completedOneShots,
    };
    saveState();

    const activeEntry: ActiveAnomaly = {
      id: desc.id,
      category,
      title,
      triggeredAt: nowMs,
      expiresAt,
      worldScope: desc.worldScope,
    };

    activeAnomalies = [
      ...activeAnomalies.filter((a) => a.id !== desc.id),
      activeEntry,
    ];
    emitActive();

    desc.onTrigger?.(context);

    eventEngine.emit('anomaly:triggered', {
      anomalyId: desc.id,
      category,
      severity: desc.severity ?? 0.5,
      title,
    });

    if (desc.followUpEventId) {
      const followId = desc.followUpEventId;
      const delay = Math.max(0, desc.followUpDelayMs ?? 1200);
      if (delay === 0) {
        const followDesc = descriptors.get(followId);
        if (followDesc && isEligible(followDesc, nowMs, { ignoreWorldScope: true })) {
          fireDescriptor(followDesc, nowMs);
        }
      } else {
        const timer = setTimeout(() => {
          chainTimers.delete(timer);
          const followDesc = descriptors.get(followId);
          const tNow = Date.now();
          if (followDesc && isEligible(followDesc, tNow, { ignoreWorldScope: true })) {
            fireDescriptor(followDesc, tNow);
          }
        }, delay);
        chainTimers.add(timer);
      }
    }

    return {
      id: desc.id,
      category,
      title,
      triggeredAt: nowMs,
      expiresAt,
    };
  };

  const pickWeighted = (candidates: readonly RandomEventDescriptor[]): RandomEventDescriptor | null => {
    if (candidates.length === 0) return null;
    const total = candidates.reduce((acc, c) => acc + Math.max(0.1, c.weight), 0);
    let roll = rng() * total;
    for (const item of candidates) {
      roll -= Math.max(0.1, item.weight);
      if (roll <= 0) return item;
    }
    return candidates[candidates.length - 1] ?? null;
  };

  const expireOld = (nowMs: number) => {
    const expired = activeAnomalies.filter((a) => nowMs >= a.expiresAt);
    if (expired.length === 0) return;
    activeAnomalies = activeAnomalies.filter((a) => nowMs < a.expiresAt);
    emitActive();
    expired.forEach((a) => {
      eventEngine.emit('anomaly:expired', { anomalyId: a.id, category: a.category });
    });
  };

  return {
    id: 'random-event-engine',

    init() {
      // Ready synchronously.
    },

    dispose() {
      this.stop();
      descriptors.clear();
      subscribers.clear();
      activeAnomalies = [];
    },

    register(descriptor): Unsubscribe {
      descriptors.set(descriptor.id, descriptor);
      return () => {
        descriptors.delete(descriptor.id);
      };
    },

    start() {
      if (running) return;
      running = true;
      intervalId = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        this.tick(Date.now());
      }, tickMs);
    },

    stop() {
      running = false;
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
      chainTimers.forEach((t) => clearTimeout(t));
      chainTimers.clear();
    },

    setContext(patch) {
      const prevWorld = context.activeWorld;
      context = { ...context, ...patch };

      if (patch.activeWorld && patch.activeWorld !== prevWorld) {
        const now = Date.now();
        if (now - lastGlobalTriggerAt < minGapMs) return;

        const locationCandidates = [...descriptors.values()].filter(
          (d) =>
            d.triggerKind === 'location' &&
            d.worldScope?.includes(patch.activeWorld!) &&
            isEligible(d, now),
        );
        if (locationCandidates.length > 0 && rng() < 0.55) {
          const chosen = pickWeighted(locationCandidates);
          if (chosen) fireDescriptor(chosen, now);
        }
      }
    },

    getActiveAnomalies() {
      return activeAnomalies;
    },

    triggerNow(eventId) {
      const now = Date.now();
      if (eventId) {
        const desc = descriptors.get(eventId);
        if (!desc) return null;
        if (!isEligible(desc, now, { ignoreCooldown: true, ignoreWorldScope: true })) {
          return null;
        }
        return fireDescriptor(desc, now);
      }

      const pool = [...descriptors.values()].filter(
        (d) => d.triggerKind !== 'discovery' && isEligible(d, now),
      );
      const chosen = pickWeighted(pool);
      return chosen ? fireDescriptor(chosen, now) : null;
    },

    notifyCluesUnlocked(clueIds) {
      if (clueIds.length === 0) return;
      const now = Date.now();
      for (const desc of descriptors.values()) {
        if (desc.triggerKind !== 'discovery' || !desc.onClueIds) continue;
        if (!desc.onClueIds.some((cid) => clueIds.includes(cid))) continue;
        if (!isEligible(desc, now, { ignoreWorldScope: true })) continue;
        fireDescriptor(desc, now);
      }
    },

    tick(nowMs = Date.now()) {
      expireOld(nowMs);
      if (nowMs - lastGlobalTriggerAt < minGapMs) return;

      const pool = [...descriptors.values()].filter(
        (d) =>
          (d.triggerKind === 'scheduled' ||
            d.triggerKind === 'random' ||
            d.triggerKind === 'location' ||
            d.triggerKind === 'secret') &&
          isEligible(d, nowMs),
      );
      if (pool.length === 0) return;

      // Keep pacing restrained (~32% chance per eligible tick)
      if (rng() > 0.32) return;
      const chosen = pickWeighted(pool);
      if (chosen) {
        fireDescriptor(chosen, nowMs);
      }
    },

    subscribe(listener) {
      subscribers.add(listener);
      listener(activeAnomalies);
      return () => {
        subscribers.delete(listener);
      };
    },
  };
}

