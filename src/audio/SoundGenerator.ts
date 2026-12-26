import type { AudioContextManager } from './AudioContextManager.ts';

export type SoundEffectId =
  | 'hover'
  | 'select'
  | 'window-open'
  | 'window-close'
  | 'terminal-key'
  | 'terminal-exec'
  | 'terminal-error'
  | 'discovery'
  | 'archive-open'
  | 'signal-tune'
  | 'signal-lock'
  | 'glitch'
  | 'transmission'
  | 'hidden-route';

interface SfxCooldownRule {
  minIntervalMs: number;
}

const SFX_COOLDOWNS: Record<SoundEffectId, SfxCooldownRule> = {
  hover: { minIntervalMs: 95 },
  select: { minIntervalMs: 45 },
  'window-open': { minIntervalMs: 120 },
  'window-close': { minIntervalMs: 120 },
  'terminal-key': { minIntervalMs: 32 },
  'terminal-exec': { minIntervalMs: 70 },
  'terminal-error': { minIntervalMs: 140 },
  discovery: { minIntervalMs: 280 },
  'archive-open': { minIntervalMs: 90 },
  'signal-tune': { minIntervalMs: 55 },
  'signal-lock': { minIntervalMs: 300 },
  glitch: { minIntervalMs: 200 },
  transmission: { minIntervalMs: 220 },
  'hidden-route': { minIntervalMs: 320 },
};

export interface SoundGenerator {
  play(id: SoundEffectId, options?: { reducedMotion?: boolean }): boolean;
  getLastPlayedAt(id: SoundEffectId): number;
  resetCooldowns(): void;
}

export function createSoundGenerator(ctxManager: AudioContextManager): SoundGenerator {
  const lastPlayed = new Map<SoundEffectId, number>();

  const scheduleTone = (
    ctx: AudioContext,
    bus: GainNode,
    params: {
      freqStart: number;
      freqEnd?: number;
      durationSec: number;
      gain: number;
      type?: OscillatorType;
      delaySec?: number;
    },
  ) => {
    const start = ctx.currentTime + (params.delaySec ?? 0);
    const stop = start + params.durationSec;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = params.type ?? 'sine';
    osc.frequency.setValueAtTime(params.freqStart, start);
    if (params.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, params.freqEnd), stop);
    }

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(Math.min(0.32, params.gain), start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, stop);

    osc.connect(env);
    env.connect(bus);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // Ignore already disconnected nodes.
      }
    };
    osc.start(start);
    osc.stop(stop + 0.01);
  };

  const scheduleNoiseBurst = (
    ctx: AudioContext,
    bus: GainNode,
    durationSec: number,
    filterHz: number,
    gain: number,
  ) => {
    const sampleCount = Math.max(64, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterHz;
    filter.Q.value = 1.4;

    const env = ctx.createGain();
    const now = ctx.currentTime;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(Math.min(0.24, gain), now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(env);
    env.connect(bus);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    };
    src.start(now);
    src.stop(now + durationSec + 0.01);
  };

  return {
    play(id, options) {
      const ctx = ctxManager.getContext();
      const bus = ctxManager.getSfxBus();
      if (!ctx || !bus || ctxManager.getStatus() !== 'running') return false;

      if (id === 'glitch' && options?.reducedMotion) return false;

      const nowMs = Date.now();
      const minGap = SFX_COOLDOWNS[id].minIntervalMs;
      const prev = lastPlayed.get(id) ?? 0;
      if (nowMs - prev < minGap) return false;
      lastPlayed.set(id, nowMs);

      switch (id) {
        case 'hover':
          scheduleTone(ctx, bus, { freqStart: 1320, freqEnd: 1180, durationSec: 0.024, gain: 0.035 });
          break;
        case 'select':
          scheduleTone(ctx, bus, { freqStart: 620, freqEnd: 410, durationSec: 0.045, gain: 0.08, type: 'triangle' });
          break;
        case 'window-open':
          scheduleTone(ctx, bus, { freqStart: 240, freqEnd: 480, durationSec: 0.11, gain: 0.09, type: 'triangle' });
          break;
        case 'window-close':
          scheduleTone(ctx, bus, { freqStart: 420, freqEnd: 170, durationSec: 0.095, gain: 0.085, type: 'triangle' });
          break;
        case 'terminal-key':
          scheduleTone(ctx, bus, { freqStart: 320, freqEnd: 190, durationSec: 0.02, gain: 0.03, type: 'square' });
          break;
        case 'terminal-exec':
          scheduleTone(ctx, bus, { freqStart: 520, freqEnd: 680, durationSec: 0.065, gain: 0.085 });
          break;
        case 'terminal-error':
          scheduleTone(ctx, bus, { freqStart: 185, freqEnd: 140, durationSec: 0.13, gain: 0.1, type: 'sawtooth' });
          scheduleTone(ctx, bus, { freqStart: 196, freqEnd: 148, durationSec: 0.13, gain: 0.07, type: 'sawtooth' });
          break;
        case 'discovery':
          scheduleTone(ctx, bus, { freqStart: 440, durationSec: 0.14, gain: 0.11 });
          scheduleTone(ctx, bus, { freqStart: 659.25, durationSec: 0.22, gain: 0.1, delaySec: 0.08 });
          break;
        case 'archive-open':
          scheduleTone(ctx, bus, { freqStart: 780, freqEnd: 660, durationSec: 0.065, gain: 0.07 });
          break;
        case 'signal-tune':
          scheduleTone(ctx, bus, { freqStart: 880, freqEnd: 940, durationSec: 0.025, gain: 0.035 });
          break;
        case 'signal-lock':
          scheduleTone(ctx, bus, { freqStart: 587.33, freqEnd: 880, durationSec: 0.19, gain: 0.11 });
          break;
        case 'glitch':
          scheduleNoiseBurst(ctx, bus, 0.11, 1400, 0.13);
          scheduleTone(ctx, bus, { freqStart: 260, freqEnd: 75, durationSec: 0.1, gain: 0.09, type: 'sawtooth' });
          break;
        case 'transmission':
          scheduleTone(ctx, bus, { freqStart: 720, freqEnd: 1080, durationSec: 0.09, gain: 0.085 });
          scheduleTone(ctx, bus, { freqStart: 1080, freqEnd: 840, durationSec: 0.1, gain: 0.075, delaySec: 0.07 });
          break;
        case 'hidden-route':
          scheduleTone(ctx, bus, { freqStart: 293.66, durationSec: 0.3, gain: 0.1 });
          scheduleTone(ctx, bus, { freqStart: 440, durationSec: 0.32, gain: 0.085, delaySec: 0.04 });
          break;
      }

      return true;
    },

    getLastPlayedAt(id) {
      return lastPlayed.get(id) ?? 0;
    },

    resetCooldowns() {
      lastPlayed.clear();
    },
  };
}

