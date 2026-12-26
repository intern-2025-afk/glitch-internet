import type { EngineLifecycle, Unsubscribe } from './types';

export interface DiscoveryRecord {
  id: string;
  uri: string;
  discoveredAt: number;
  depth: number;
}

export interface DiscoverySnapshot {
  visitedUris: readonly string[];
  records: readonly DiscoveryRecord[];
}

/** Placeholder contract for tracking visited nodes and unlocked artifacts via localStorage. */
export interface DiscoveryEngine extends EngineLifecycle {
  getSnapshot(): DiscoverySnapshot;
  hasDiscovered(id: string): boolean;
  recordVisit(uri: string): void;
  markDiscovered(record: Omit<DiscoveryRecord, 'discoveredAt'>): void;
  reset(): void;
  subscribe(listener: (snapshot: DiscoverySnapshot) => void): Unsubscribe;
}

