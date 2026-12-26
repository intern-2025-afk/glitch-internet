export type AudioContextStatus =
  | 'uninitialized'
  | 'suspended'
  | 'running'
  | 'closed'
  | 'unsupported';

export interface AudioContextManager {
  isSupported(): boolean;
  getStatus(): AudioContextStatus;
  getContext(): AudioContext | null;
  getAmbientBus(): GainNode | null;
  getSfxBus(): GainNode | null;
  unlockFromGesture(): Promise<boolean>;
  setVolumes(params: {
    master: number;
    ambient: number;
    effects: number;
    muted: boolean;
  }): void;
  dispose(): void;
}

export type AudioContextFactory = () => AudioContext;

function defaultAudioContextFactory(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  return new Ctor();
}

const MAX_SAFE_MASTER = 0.75;

export function createAudioContextManager(
  customFactory?: () => AudioContext | null,
): AudioContextManager {
  const factory = customFactory ?? defaultAudioContextFactory;

  let ctx: AudioContext | null = null;
  let compressor: DynamicsCompressorNode | null = null;
  let masterGain: GainNode | null = null;
  let ambientBus: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let unsupported = false;
  let disposed = false;

  let latestVolumes = {
    master: 0.65,
    ambient: 0.55,
    effects: 0.7,
    muted: false,
  };

  const applyGains = () => {
    if (!ctx || !masterGain || !ambientBus || !sfxBus) return;
    const now = ctx.currentTime;
    const safeMaster = latestVolumes.muted
      ? 0
      : Math.min(MAX_SAFE_MASTER, Math.max(0, latestVolumes.master * MAX_SAFE_MASTER));
    const safeAmb = Math.min(1, Math.max(0, latestVolumes.ambient));
    const safeSfx = Math.min(1, Math.max(0, latestVolumes.effects));

    masterGain.gain.setTargetAtTime(safeMaster, now, 0.03);
    ambientBus.gain.setTargetAtTime(safeAmb, now, 0.05);
    sfxBus.gain.setTargetAtTime(safeSfx, now, 0.02);
  };

  const ensureGraph = (): boolean => {
    if (disposed || unsupported) return false;
    if (ctx) return true;

    try {
      const created = factory();
      if (!created) {
        unsupported = true;
        return false;
      }
      ctx = created;
      masterGain = ctx.createGain();
      ambientBus = ctx.createGain();
      sfxBus = ctx.createGain();

      if (typeof ctx.createDynamicsCompressor === 'function') {
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 12;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.01;
        compressor.release.value = 0.2;

        ambientBus.connect(compressor);
        sfxBus.connect(compressor);
        compressor.connect(masterGain);
      } else {
        ambientBus.connect(masterGain);
        sfxBus.connect(masterGain);
      }

      masterGain.connect(ctx.destination);
      applyGains();
      return true;
    } catch {
      unsupported = true;
      ctx = null;
      return false;
    }
  };

  return {
    isSupported() {
      if (unsupported) return false;
      if (ctx) return true;
      if (customFactory) return true;
      if (typeof window === 'undefined') return false;
      return Boolean(
        window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext,
      );
    },

    getStatus() {
      if (unsupported) return 'unsupported';
      if (!ctx) return this.isSupported() ? 'uninitialized' : 'unsupported';
      return ctx.state as AudioContextStatus;
    },

    getContext() {
      return ctx;
    },

    getAmbientBus() {
      return ambientBus;
    },

    getSfxBus() {
      return sfxBus;
    },

    async unlockFromGesture() {
      if (!ensureGraph() || !ctx) return false;
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          return false;
        }
      }
      applyGains();
      return ctx.state === 'running';
    },

    setVolumes(params) {
      latestVolumes = { ...params };
      applyGains();
    },

    dispose() {
      disposed = true;
      try {
        ambientBus?.disconnect();
        sfxBus?.disconnect();
        compressor?.disconnect();
        masterGain?.disconnect();
        if (ctx && ctx.state !== 'closed') {
          void ctx.close();
        }
      } catch {
        // Ignore cleanup errors on already-closed contexts.
      }
      ctx = null;
      compressor = null;
      masterGain = null;
      ambientBus = null;
      sfxBus = null;
    },
  };
}

