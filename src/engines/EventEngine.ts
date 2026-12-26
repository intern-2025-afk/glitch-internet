import type { EngineLifecycle, Unsubscribe } from './types';

export type AnomalyCategory = 'signal' | 'system' | 'world' | 'narrative' | 'secret';

export interface GlitchEventMap {
  'route:changed': { uri: string; status: 'ok' | 'unindexed' | 'corrupted' };
  'window:opened': { windowId: string; uri: string };
  'window:closed': { windowId: string };
  'discovery:unlocked': { nodeId: string; uri: string };
  'anomaly:triggered': { anomalyId: string; category: AnomalyCategory; severity: number; title: string };
  'anomaly:expired': { anomalyId: string; category: AnomalyCategory };
  'glitch:burst': { intensity: number; durationMs: number };
  'system:status': { label: string; code: string; tone: 'phosphor' | 'amber' | 'red'; expiresAt: number };
  'connection:log': {
    direction: 'IN' | 'OUT';
    target: string;
    status: 'ECHO' | 'DROPPED' | 'ERR_HANDSHAKE' | 'LEAK';
  };
  'signal:anomaly': { freqMhz: number; callsign: string; fragment: string; expiresAt: number };
  'world:anomaly': { world: string; message: string; alteredState: string; expiresAt: number };
  'terminal:whisper': { text: string; kind: 'warn' | 'corrupt' | 'phosphor'; linkUri?: string };
}

export type GlitchEventName = keyof GlitchEventMap;
export type GlitchEventListener<K extends GlitchEventName> = (payload: GlitchEventMap[K]) => void;

/** Typed client-side system event bus. */
export interface EventEngine extends EngineLifecycle {
  emit<K extends GlitchEventName>(event: K, payload: GlitchEventMap[K]): void;
  on<K extends GlitchEventName>(event: K, listener: GlitchEventListener<K>): Unsubscribe;
  once<K extends GlitchEventName>(event: K, listener: GlitchEventListener<K>): Unsubscribe;
}
