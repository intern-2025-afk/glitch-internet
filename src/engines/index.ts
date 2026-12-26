export type { Disposable, EngineLifecycle, Unsubscribe } from './types';
export { createNamespacedStorage, type ClientStorage } from './storage';
export type {
  WindowBounds,
  WindowDescriptor,
  WindowManager,
  WindowOpenOptions,
  WindowSize,
} from './WindowManager';
export { clampWindowBounds, createWindowManager, getMaximizedBounds } from './windowManagerImpl';
export type {
  AnomalyCategory,
  EventEngine,
  GlitchEventListener,
  GlitchEventMap,
  GlitchEventName,
} from './EventEngine';
export { createEventEngine } from './eventEngineImpl';
export type {
  DiscoveryEngine,
  DiscoveryRecord,
  DiscoverySnapshot,
} from './DiscoveryEngine';
export { createDiscoveryEngine } from './discoveryEngineImpl';
export type {
  ActiveAnomaly,
  AnomalyEvaluationContext,
  EventTriggerKind,
  RandomEventDescriptor,
  RandomEventEngine,
  RandomEventTrigger,
} from './RandomEventEngine';
export { createRandomEventEngine } from './randomEventEngineImpl';
export type {
  GlitchEffectChannel,
  GlitchEffectEngine,
  GlitchEffectRequest,
  LabColorConfig,
  LabEffectLayer,
  LabEffectType,
} from './GlitchEffectEngine';

import type { DiscoveryEngine } from './DiscoveryEngine';
import type { EventEngine } from './EventEngine';
import type { GlitchEffectEngine } from './GlitchEffectEngine';
import type { RandomEventEngine } from './RandomEventEngine';
import type { WindowManager } from './WindowManager';

/** Central registry interface wiring all five runtime engines once implemented. */
export interface EngineRegistry {
  windowManager: WindowManager;
  eventEngine: EventEngine;
  discoveryEngine: DiscoveryEngine;
  randomEventEngine: RandomEventEngine;
  glitchEffectEngine: GlitchEffectEngine;
}

