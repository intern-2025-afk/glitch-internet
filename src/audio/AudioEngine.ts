import { createNamespacedStorage, type ClientStorage } from '../engines/storage.ts';
import type { Disposable, Unsubscribe } from '../engines/types.ts';
import { commitOptimistic } from '../utils/optimisticState.ts';
import {
  createAmbientLayerManager,
  type AmbientLayerManager,
  type SignalTunerAudioState,
} from './AmbientLayerManager.ts';
import {
  createAudioContextManager,
  type AudioContextManager,
  type AudioContextStatus,
} from './AudioContextManager.ts';
import type { AudioScopeId } from './AudioPresetRegistry.ts';
import { createSoundGenerator, type SoundEffectId, type SoundGenerator } from './SoundGenerator.ts';

const AUDIO_PREFS_KEY = 'audio:prefs:v1';

export interface AudioPreferences {
  masterVolume: number;
  ambientVolume: number;
  effectsVolume: number;
  worldIntensity: number;
  muted: boolean;
  ambientEnabled: boolean;
}

export const DEFAULT_AUDIO_PREFS: AudioPreferences = {
  masterVolume: 0.65,
  ambientVolume: 0.55,
  effectsVolume: 0.7,
  worldIntensity: 0.75,
  muted: false,
  ambientEnabled: true,
};

export interface AudioSnapshot {
  supported: boolean;
  status: AudioContextStatus;
  scope: AudioScopeId;
  ambientRunning: boolean;
  prefs: AudioPreferences;
}

export interface AudioEngine extends Disposable {
  readonly contextManager: AudioContextManager;
  readonly ambient: AmbientLayerManager;
  readonly sfx: SoundGenerator;
  getSnapshot(): AudioSnapshot;
  unlockFromGesture(): Promise<boolean>;
  updatePreferences(patch: Partial<AudioPreferences>): void;
  toggleMute(): void;
  toggleAmbient(): void;
  setReducedMotion(reduced: boolean): void;
  setWorldScope(scope: string | null | undefined): void;
  setSignalTuner(state: SignalTunerAudioState): void;
  playSfx(id: SoundEffectId): boolean;
  subscribe(listener: (snap: AudioSnapshot) => void): Unsubscribe;
}

function clamp01(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(1, Math.max(0, val));
}

function sanitizePrefs(raw: unknown): AudioPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_AUDIO_PREFS };
  const obj = raw as Partial<AudioPreferences>;
  return {
    masterVolume: clamp01(obj.masterVolume, DEFAULT_AUDIO_PREFS.masterVolume),
    ambientVolume: clamp01(obj.ambientVolume, DEFAULT_AUDIO_PREFS.ambientVolume),
    effectsVolume: clamp01(obj.effectsVolume, DEFAULT_AUDIO_PREFS.effectsVolume),
    worldIntensity: clamp01(obj.worldIntensity, DEFAULT_AUDIO_PREFS.worldIntensity),
    muted: typeof obj.muted === 'boolean' ? obj.muted : DEFAULT_AUDIO_PREFS.muted,
    ambientEnabled:
      typeof obj.ambientEnabled === 'boolean'
        ? obj.ambientEnabled
        : DEFAULT_AUDIO_PREFS.ambientEnabled,
  };
}

export function createAudioEngine(options?: {
  storage?: ClientStorage;
  contextFactory?: () => AudioContext | null;
}): AudioEngine {
  const storage = options?.storage ?? createNamespacedStorage('glitch://');
  let prefs = sanitizePrefs(storage.read<unknown>(AUDIO_PREFS_KEY, null));
  let reducedMotion = false;

  const contextManager = createAudioContextManager(options?.contextFactory);
  const ambient = createAmbientLayerManager(contextManager);
  const sfx = createSoundGenerator(contextManager);
  const listeners = new Set<(snap: AudioSnapshot) => void>();

  const syncSettings = () => {
    contextManager.setVolumes({
      master: prefs.masterVolume,
      ambient: prefs.ambientVolume,
      effects: prefs.effectsVolume,
      muted: prefs.muted,
    });
    ambient.setEnabled(prefs.ambientEnabled && !prefs.muted);
    ambient.setWorldIntensity(prefs.worldIntensity);
    ambient.setReducedMotion(reducedMotion);
  };

  syncSettings();

  const getSnapshot = (): AudioSnapshot => ({
    supported: contextManager.isSupported(),
    status: contextManager.getStatus(),
    scope: ambient.getCurrentScope(),
    ambientRunning: ambient.isRunning(),
    prefs: { ...prefs },
  });

  const emit = () => {
    const snap = getSnapshot();
    listeners.forEach((fn) => fn(snap));
  };

  return {
    contextManager,
    ambient,
    sfx,
    getSnapshot,

    async unlockFromGesture() {
      const ok = await contextManager.unlockFromGesture();
      if (ok) {
        syncSettings();
        ambient.syncLifecycle();
      }
      emit();
      return ok;
    },

    updatePreferences(patch) {
      const nextPrefs = sanitizePrefs({ ...prefs, ...patch });
      commitOptimistic({
        snapshotPrev: () => prefs,
        apply: () => {
          prefs = nextPrefs;
          syncSettings();
          ambient.syncLifecycle();
          emit();
        },
        persist: () => storage.write(AUDIO_PREFS_KEY, prefs),
        rollback: (prev) => {
          prefs = prev;
          syncSettings();
          ambient.syncLifecycle();
          emit();
        },
      });
    },

    toggleMute() {
      this.updatePreferences({ muted: !prefs.muted });
    },

    toggleAmbient() {
      this.updatePreferences({ ambientEnabled: !prefs.ambientEnabled });
    },

    setReducedMotion(reduced) {
      reducedMotion = reduced;
      ambient.setReducedMotion(reduced);
    },

    setWorldScope(scope) {
      ambient.setWorldScope(scope);
      emit();
    },

    setSignalTuner(state) {
      ambient.setSignalTuner(state);
    },

    playSfx(id) {
      if (prefs.muted) return false;
      return sfx.play(id, { reducedMotion });
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(getSnapshot());
      return () => {
        listeners.delete(listener);
      };
    },

    dispose() {
      ambient.dispose();
      contextManager.dispose();
      listeners.clear();
    },
  };
}

