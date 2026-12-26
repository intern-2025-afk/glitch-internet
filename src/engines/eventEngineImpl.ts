import type {
  EventEngine,
  GlitchEventListener,
  GlitchEventMap,
  GlitchEventName,
} from './EventEngine.ts';
import type { Unsubscribe } from './types.ts';

export function createEventEngine(): EventEngine {
  const listeners = new Map<GlitchEventName, Set<(payload: unknown) => void>>();

  const getBucket = (name: GlitchEventName) => {
    let set = listeners.get(name);
    if (!set) {
      set = new Set();
      listeners.set(name, set);
    }
    return set;
  };

  return {
    id: 'event-engine',

    init() {
      // Ready synchronously.
    },

    dispose() {
      listeners.clear();
    },

    emit<K extends GlitchEventName>(event: K, payload: GlitchEventMap[K]) {
      const bucket = listeners.get(event);
      if (!bucket || bucket.size === 0) return;
      [...bucket].forEach((fn) => {
        try {
          fn(payload);
        } catch {
          // Isolate subscriber exceptions so system event flow continues safely.
        }
      });
    },

    on<K extends GlitchEventName>(event: K, listener: GlitchEventListener<K>): Unsubscribe {
      const bucket = getBucket(event);
      const wrapped = listener as (payload: unknown) => void;
      bucket.add(wrapped);
      return () => {
        bucket.delete(wrapped);
      };
    },

    once<K extends GlitchEventName>(event: K, listener: GlitchEventListener<K>): Unsubscribe {
      const unsub = this.on(event, (payload) => {
        unsub();
        listener(payload);
      });
      return unsub;
    },
  };
}

