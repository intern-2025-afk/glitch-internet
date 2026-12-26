import type { AudioContextManager } from './AudioContextManager.ts';
import { getAudioPreset, type AudioScopeId } from './AudioPresetRegistry.ts';

export interface SignalTunerAudioState {
  active: boolean;
  freqMhz: number;
  strength: number;
  locked: boolean;
}

export interface AmbientLayerManager {
  isRunning(): boolean;
  getCurrentScope(): AudioScopeId;
  getSignalTunerState(): SignalTunerAudioState;
  setEnabled(enabled: boolean): void;
  setWorldIntensity(intensity: number): void;
  setReducedMotion(reduced: boolean): void;
  setWorldScope(scope: string | null | undefined): void;
  setSignalTuner(state: SignalTunerAudioState): void;
  applyAnomalyModulation(intensity: number, durationMs?: number): void;
  syncLifecycle(): void;
  dispose(): void;
}

export function createAmbientLayerManager(ctxManager: AudioContextManager): AmbientLayerManager {
  let enabled = true;
  let worldIntensity = 0.75;
  let reducedMotion = false;
  let currentScope: AudioScopeId = 'desktop';
  let tunerState: SignalTunerAudioState = {
    active: false,
    freqMhz: 3.14,
    strength: 0,
    locked: false,
  };

  let running = false;
  let baseOsc: OscillatorNode | null = null;
  let harmonicOsc: OscillatorNode | null = null;
  let lfoOsc: OscillatorNode | null = null;
  let lfoGain: GainNode | null = null;
  let filterNode: BiquadFilterNode | null = null;
  let toneGain: GainNode | null = null;
  let noiseSrc: AudioBufferSourceNode | null = null;
  let noiseGain: GainNode | null = null;

  // Single reusable carrier oscillator for SIGNAL:// tuning
  let carrierOsc: OscillatorNode | null = null;
  let carrierGain: GainNode | null = null;

  let anomalyResetTimer: ReturnType<typeof setTimeout> | null = null;
  let anomalyBoost = 0;

  const stopCarrier = () => {
    try {
      carrierOsc?.stop();
      carrierOsc?.disconnect();
      carrierGain?.disconnect();
    } catch {
      // Ignore already stopped nodes.
    }
    carrierOsc = null;
    carrierGain = null;
  };

  const stopAll = () => {
    stopCarrier();
    try {
      baseOsc?.stop();
      harmonicOsc?.stop();
      lfoOsc?.stop();
      noiseSrc?.stop();
      baseOsc?.disconnect();
      harmonicOsc?.disconnect();
      lfoOsc?.disconnect();
      lfoGain?.disconnect();
      filterNode?.disconnect();
      toneGain?.disconnect();
      noiseSrc?.disconnect();
      noiseGain?.disconnect();
    } catch {
      // Ignore cleanup errors.
    }
    baseOsc = null;
    harmonicOsc = null;
    lfoOsc = null;
    lfoGain = null;
    filterNode = null;
    toneGain = null;
    noiseSrc = null;
    noiseGain = null;
    running = false;
  };

  const applyPresetToNodes = () => {
    const ctx = ctxManager.getContext();
    if (!ctx || !running || !baseOsc || !harmonicOsc || !filterNode || !toneGain || !noiseGain || !lfoOsc || !lfoGain) {
      return;
    }
    const preset = getAudioPreset(currentScope);
    const now = ctx.currentTime;
    const scale = Math.min(1, Math.max(0, worldIntensity));
    const mod = reducedMotion ? 0 : preset.lfoRateHz;

    baseOsc.type = preset.waveform;
    baseOsc.frequency.setTargetAtTime(preset.baseFreqHz, now, 0.25);
    harmonicOsc.frequency.setTargetAtTime(preset.harmonicFreqHz, now, 0.25);
    filterNode.frequency.setTargetAtTime(preset.filterFreqHz + anomalyBoost * 180, now, 0.25);

    toneGain.gain.setTargetAtTime(preset.toneLevel * scale, now, 0.25);
    noiseGain.gain.setTargetAtTime(preset.noiseLevel * (0.5 + scale * 0.5) + anomalyBoost * 0.03, now, 0.25);
    lfoOsc.frequency.setTargetAtTime(Math.max(0.01, mod), now, 0.25);
    lfoGain.gain.setTargetAtTime(reducedMotion ? 0 : 18 + anomalyBoost * 25, now, 0.25);
  };

  const applyTunerToNodes = () => {
    const ctx = ctxManager.getContext();
    const bus = ctxManager.getAmbientBus();
    if (!ctx || !bus || !running || !enabled) {
      stopCarrier();
      return;
    }

    if (!tunerState.active) {
      stopCarrier();
      return;
    }

    if (!carrierOsc || !carrierGain) {
      carrierOsc = ctx.createOscillator();
      carrierGain = ctx.createGain();
      carrierOsc.type = 'sine';
      carrierGain.gain.value = 0.0001;
      carrierOsc.connect(carrierGain);
      carrierGain.connect(bus);
      carrierOsc.start(ctx.currentTime);
    }

    const now = ctx.currentTime;
    const targetHz = 140 + tunerState.freqMhz * 6.4;
    const s = Math.min(1, Math.max(0, tunerState.strength / 100));
    const level = (0.015 + s * 0.06) * Math.min(1, Math.max(0.25, worldIntensity));

    carrierOsc.frequency.setTargetAtTime(targetHz, now, 0.05);
    carrierGain.gain.setTargetAtTime(level, now, 0.06);
  };

  const startNodes = () => {
    const ctx = ctxManager.getContext();
    const bus = ctxManager.getAmbientBus();
    if (!ctx || !bus || running || !enabled || ctxManager.getStatus() !== 'running') return;

    const preset = getAudioPreset(currentScope);
    const now = ctx.currentTime;

    baseOsc = ctx.createOscillator();
    harmonicOsc = ctx.createOscillator();
    lfoOsc = ctx.createOscillator();
    lfoGain = ctx.createGain();
    filterNode = ctx.createBiquadFilter();
    toneGain = ctx.createGain();
    noiseGain = ctx.createGain();

    filterNode.type = 'lowpass';
    filterNode.frequency.value = preset.filterFreqHz;
    filterNode.Q.value = 1.1;

    // 2-second looping subtle noise texture
    const noiseLen = Math.max(1024, Math.floor(ctx.sampleRate * 2));
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < noiseLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      ch[i] = lastOut * 1.8;
    }
    noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    baseOsc.connect(filterNode);
    harmonicOsc.connect(filterNode);
    lfoOsc.connect(lfoGain);
    lfoGain.connect(filterNode.frequency);
    filterNode.connect(toneGain);
    toneGain.connect(bus);

    noiseSrc.connect(noiseGain);
    noiseGain.connect(bus);

    baseOsc.start(now);
    harmonicOsc.start(now);
    lfoOsc.start(now);
    noiseSrc.start(now);

    running = true;
    applyPresetToNodes();
    applyTunerToNodes();
  };

  return {
    isRunning: () => running,
    getCurrentScope: () => currentScope,
    getSignalTunerState: () => ({ ...tunerState }),

    setEnabled(next) {
      enabled = next;
      if (!enabled) {
        stopAll();
      } else {
        startNodes();
      }
    },

    setWorldIntensity(intensity) {
      worldIntensity = Math.min(1, Math.max(0, intensity));
      applyPresetToNodes();
      applyTunerToNodes();
    },

    setReducedMotion(reduced) {
      reducedMotion = reduced;
      applyPresetToNodes();
    },

    setWorldScope(scope) {
      const next = getAudioPreset(scope).id;
      if (next === currentScope && running) return;
      currentScope = next;
      applyPresetToNodes();
    },

    setSignalTuner(state) {
      tunerState = { ...state };
      applyTunerToNodes();
    },

    applyAnomalyModulation(intensity, durationMs = 3500) {
      anomalyBoost = Math.min(1, Math.max(0, intensity));
      applyPresetToNodes();
      if (anomalyResetTimer) clearTimeout(anomalyResetTimer);
      anomalyResetTimer = setTimeout(() => {
        anomalyBoost = 0;
        applyPresetToNodes();
      }, durationMs);
    },

    syncLifecycle() {
      if (enabled && ctxManager.getStatus() === 'running') {
        startNodes();
      } else if (!enabled) {
        stopAll();
      }
    },

    dispose() {
      if (anomalyResetTimer) {
        clearTimeout(anomalyResetTimer);
        anomalyResetTimer = null;
      }
      stopAll();
    },
  };
}

