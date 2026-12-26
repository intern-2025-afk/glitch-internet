import type { AnomalyCategory } from './EventEngine';
import type { EngineLifecycle, Unsubscribe } from './types';

export type EventTriggerKind =
  | 'scheduled'
  | 'random'
  | 'discovery'
  | 'location'
  | 'chain'
  | 'secret';

export interface AnomalyEvaluationContext {
  readonly activeWorld: string | null;
  readonly activeUri: string | null;
  readonly discoveryCount: number;
  readonly mysteryLayer: 1 | 2 | 3;
  readonly discoveredClues: Readonly<Record<string, number>>;
  readonly unlockedRewards: readonly string[];
  readonly reducedFx: boolean;
}

export interface RandomEventDescriptor {
  id: string;
  title?: string;
  category?: AnomalyCategory;
  triggerKind?: EventTriggerKind;
  weight: number;
  priority?: number;
  cooldownMs: number;
  durationMs?: number;
  minDiscoveryCount?: number;
  minMysteryLayer?: 1 | 2 | 3;
  prerequisiteClues?: readonly string[];
  /** Trigger automatically when any of these clues/discoveries unlock. */
  onClueIds?: readonly string[];
  /** Restrict or boost eligibility to specific worlds ('void' | 'lost' | 'archive' | 'dream' | 'error' | 'signal' | 'lab' | 'terminal' | 'desktop'). */
  worldScope?: readonly string[];
  persistOnce?: boolean;
  followUpEventId?: string;
  followUpDelayMs?: number;
  severity?: number;
  onTrigger?: (ctx: AnomalyEvaluationContext) => void;
}

export interface RandomEventTrigger {
  id: string;
  category: AnomalyCategory;
  title: string;
  triggeredAt: number;
  expiresAt: number;
}

export interface ActiveAnomaly {
  id: string;
  category: AnomalyCategory;
  title: string;
  triggeredAt: number;
  expiresAt: number;
  worldScope?: readonly string[];
}

/** Contract for stochastic and deterministic anomaly scheduling. */
export interface RandomEventEngine extends EngineLifecycle {
  register(descriptor: RandomEventDescriptor): Unsubscribe;
  start(): void;
  stop(): void;
  setContext(ctx: Partial<AnomalyEvaluationContext>): void;
  getActiveAnomalies(): readonly ActiveAnomaly[];
  triggerNow(eventId?: string): RandomEventTrigger | null;
  notifyCluesUnlocked(clueIds: readonly string[]): void;
  tick(nowMs?: number): void;
  subscribe(listener: (active: readonly ActiveAnomaly[]) => void): Unsubscribe;
}
