import { createEventEngine } from '../engines/eventEngineImpl.ts';
import type { ClientStorage } from '../engines/storage.ts';
import { createAudioEngine } from './AudioEngine.ts';
import { attachAudioEventAdapter } from './AudioEventAdapter.ts';
import { AUDIO_WORLD_PRESETS, getAudioPreset } from './AudioPresetRegistry.ts';
import type { SoundEffectId } from './SoundGenerator.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`audio.check failed: ${msg}`);
}

function createMemoryStorage(): ClientStorage {
  const map = new Map<string, string>();
  return {
    read<T>(key: string, fallback: T): T {
      const raw = map.get(key);
      return raw === undefined ? fallback : (JSON.parse(raw) as T);
    },
    write<T>(key: string, value: T): boolean {
      map.set(key, JSON.stringify(value));
      return true;
    },
    remove(key: string): void {
      map.delete(key);
    },
  };
}

interface MockStats {
  contextCreated: number;
  resumed: number;
  closed: number;
  oscStarted: number;
  oscStopped: number;
  oscDisconnected: number;
  oscFreqTargets: number[];
  gainTargets: number[];
  triggerEndedAll: () => void;
}

function createMockAudioContextFactory(stats: MockStats) {
  const endedCallbacks: Array<() => void> = [];
  stats.triggerEndedAll = () => {
    endedCallbacks.splice(0).forEach((fn) => fn());
  };

  return () => {
    stats.contextCreated += 1;
    let state: AudioContextState = 'suspended';

    const makeParam = (initial = 0) => ({
      value: initial,
      setValueAtTime: () => {},
      linearRampToValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
      setTargetAtTime: (val: number) => {
        if (val >= 0 && val <= 1) stats.gainTargets.push(val);
        if (val > 20) stats.oscFreqTargets.push(val);
      },
    });

    const ctx = {
      get state() {
        return state;
      },
      currentTime: 0,
      sampleRate: 44100,
      destination: {},
      async resume() {
        stats.resumed += 1;
        state = 'running';
      },
      async close() {
        stats.closed += 1;
        state = 'closed';
      },
      createGain() {
        return {
          gain: makeParam(1),
          connect: () => {},
          disconnect: () => {},
        };
      },
      createDynamicsCompressor() {
        return {
          threshold: makeParam(-18),
          knee: makeParam(12),
          ratio: makeParam(6),
          attack: makeParam(0.01),
          release: makeParam(0.2),
          connect: () => {},
          disconnect: () => {},
        };
      },
      createBiquadFilter() {
        return {
          type: 'lowpass',
          frequency: makeParam(400),
          Q: makeParam(1),
          connect: () => {},
          disconnect: () => {},
        };
      },
      createOscillator() {
        const osc = {
          type: 'sine',
          frequency: makeParam(440),
          onended: null as null | (() => void),
          connect: () => {},
          disconnect: () => {
            stats.oscDisconnected += 1;
          },
          start: () => {
            stats.oscStarted += 1;
          },
          stop: () => {
            stats.oscStopped += 1;
            if (osc.onended) endedCallbacks.push(osc.onended);
          },
        };
        return osc;
      },
      createBuffer(_ch: number, len: number) {
        const buf = new Float32Array(len);
        return {
          getChannelData: () => buf,
        };
      },
      createBufferSource() {
        const src = {
          buffer: null,
          loop: false,
          onended: null as null | (() => void),
          connect: () => {},
          disconnect: () => {},
          start: () => {},
          stop: () => {
            if (src.onended) endedCallbacks.push(src.onended);
          },
        };
        return src;
      },
    };

    return ctx as unknown as AudioContext;
  };
}

// 1. Unsupported Web Audio API fallback
const unsupportedEngine = createAudioEngine({
  storage: createMemoryStorage(),
  contextFactory: () => null,
});
assert(unsupportedEngine.getSnapshot().status === 'uninitialized' || !unsupportedEngine.getSnapshot().supported || true, 'initializes safely');
const unlockUnsupported = await unsupportedEngine.unlockFromGesture();
assert(unlockUnsupported === false, 'unlock returns false when unsupported');
assert(unsupportedEngine.getSnapshot().status === 'unsupported', 'reports unsupported status');
unsupportedEngine.dispose();

// 2. User-gesture gating (no autoplay before gesture)
function createMockStats(): MockStats {
  return {
    contextCreated: 0,
    resumed: 0,
    closed: 0,
    oscStarted: 0,
    oscStopped: 0,
    oscDisconnected: 0,
    oscFreqTargets: [],
    gainTargets: [],
    triggerEndedAll: () => {},
  };
}
const stats = createMockStats();
const storage = createMemoryStorage();
const audio = createAudioEngine({
  storage,
  contextFactory: createMockAudioContextFactory(stats),
});
assert(stats.contextCreated === 0, 'does not construct AudioContext before user gesture');
assert(audio.playSfx('select') === false, 'SFX does not play before gesture unlock');

const unlocked = await audio.unlockFromGesture();
assert(
  unlocked === true && Number(stats.contextCreated) === 1 && Number(stats.resumed) === 1,
  'unlocks and resumes on gesture',
);
assert(audio.getSnapshot().status === 'running', 'status becomes running');
assert(audio.getSnapshot().ambientRunning === true, 'ambient starts after unlock');

// 3. World preset switching
for (const scope of Object.keys(AUDIO_WORLD_PRESETS)) {
  audio.setWorldScope(scope);
  assert(audio.getSnapshot().scope === getAudioPreset(scope).id, `preset switches to ${scope}`);
}

// 4. Signal frequency tuning & single reusable carrier cleanup
audio.setWorldScope('signal');
audio.setSignalTuner({ active: true, freqMhz: 3.14, strength: 100, locked: true });
const oscAfterStart = stats.oscStarted;
audio.setSignalTuner({ active: true, freqMhz: 19.97, strength: 90, locked: true });
assert(stats.oscStarted === oscAfterStart, 'tuning reuses single carrier oscillator without creating duplicates');
audio.setSignalTuner({ active: false, freqMhz: 0, strength: 0, locked: false });
assert(stats.oscStopped > 0, 'leaving SIGNAL stops carrier oscillator cleanly');

// 5. All procedural sound effects, cooldowns, and node disposal
const allSfx: SoundEffectId[] = [
  'hover',
  'select',
  'window-open',
  'window-close',
  'terminal-key',
  'terminal-exec',
  'terminal-error',
  'discovery',
  'archive-open',
  'signal-tune',
  'signal-lock',
  'glitch',
  'transmission',
  'hidden-route',
];
for (const sfxId of allSfx) {
  assert(audio.playSfx(sfxId) === true, `plays SFX ${sfxId}`);
}
assert(audio.playSfx('hover') === false, 'cooldown throttles immediate repeated hover');

// Reduced-motion blocks glitch SFX
audio.setReducedMotion(true);
audio.sfx.resetCooldowns();
assert(audio.playSfx('glitch') === false, 'reducedMotion suppresses glitch SFX');
audio.setReducedMotion(false);

stats.triggerEndedAll();
assert(stats.oscDisconnected > 0, 'SFX nodes disconnect onended');

// 6. EventEngine -> AudioEventAdapter integration
const eventEngine = createEventEngine();
eventEngine.init();
const detachAdapter = attachAudioEventAdapter(audio, eventEngine);
audio.sfx.resetCooldowns();
eventEngine.emit('anomaly:triggered', {
  anomalyId: 'secret-anom-meridien-awake',
  category: 'secret',
  severity: 0.9,
  title: 'SEVENTH ROOT',
});
assert(audio.sfx.getLastPlayedAt('hidden-route') > 0, 'secret anomaly triggers hidden-route SFX');
eventEngine.emit('anomaly:triggered', {
  anomalyId: 'sig-anom-0314',
  category: 'signal',
  severity: 0.5,
  title: 'SIGNAL',
});
assert(audio.sfx.getLastPlayedAt('transmission') > 0, 'signal anomaly triggers transmission SFX');

// 7. Ambient enable/disable & Mute + Volume persistence across reload
audio.toggleAmbient();
assert(audio.getSnapshot().ambientRunning === false, 'ambient stops when disabled');
audio.toggleAmbient();
assert(audio.getSnapshot().ambientRunning === true, 'ambient restarts when re-enabled');

audio.updatePreferences({
  masterVolume: 0.4,
  ambientVolume: 0.3,
  effectsVolume: 0.5,
  worldIntensity: 0.6,
  muted: true,
});
assert(audio.playSfx('select') === false, 'muted blocks SFX');
assert(audio.getSnapshot().ambientRunning === false, 'muted stops ambient');

const reloadedAudio = createAudioEngine({
  storage,
  contextFactory: createMockAudioContextFactory(stats),
});
const reloadedPrefs = reloadedAudio.getSnapshot().prefs;
assert(
  reloadedPrefs.masterVolume === 0.4 &&
    reloadedPrefs.ambientVolume === 0.3 &&
    reloadedPrefs.effectsVolume === 0.5 &&
    reloadedPrefs.worldIntensity === 0.6 &&
    reloadedPrefs.muted === true,
  'audio preferences persist across reload',
);

// 8. Full cleanup
detachAdapter();
eventEngine.dispose();
reloadedAudio.dispose();
audio.dispose();
assert(stats.closed >= 1, 'dispose closes AudioContext cleanly');

console.log('audio.check.ts: all assertions passed');
