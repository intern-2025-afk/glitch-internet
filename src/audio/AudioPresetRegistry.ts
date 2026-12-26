export type AudioScopeId =
  | 'home'
  | 'desktop'
  | 'void'
  | 'lost'
  | 'archive'
  | 'dream'
  | 'error'
  | 'signal'
  | 'lab'
  | 'terminal'
  | 'journal';

export interface AudioWorldPreset {
  id: AudioScopeId;
  label: string;
  baseFreqHz: number;
  harmonicFreqHz: number;
  waveform: OscillatorType;
  filterFreqHz: number;
  lfoRateHz: number;
  noiseLevel: number;
  toneLevel: number;
}

export const AUDIO_WORLD_PRESETS: Record<AudioScopeId, AudioWorldPreset> = {
  home: {
    id: 'home',
    label: 'ORIGIN_HUM',
    baseFreqHz: 58,
    harmonicFreqHz: 116,
    waveform: 'sine',
    filterFreqHz: 260,
    lfoRateHz: 0.08,
    noiseLevel: 0.04,
    toneLevel: 0.14,
  },
  desktop: {
    id: 'desktop',
    label: 'WORKSTATION_IDLE',
    baseFreqHz: 60,
    harmonicFreqHz: 120,
    waveform: 'sine',
    filterFreqHz: 280,
    lfoRateHz: 0.06,
    noiseLevel: 0.035,
    toneLevel: 0.12,
  },
  void: {
    id: 'void',
    label: 'SUB_VOID_DRONE',
    baseFreqHz: 46,
    harmonicFreqHz: 69,
    waveform: 'triangle',
    filterFreqHz: 190,
    lfoRateHz: 0.045,
    noiseLevel: 0.03,
    toneLevel: 0.2,
  },
  lost: {
    id: 'lost',
    label: 'MODEM_STATIC',
    baseFreqHz: 92,
    harmonicFreqHz: 184,
    waveform: 'sine',
    filterFreqHz: 780,
    lfoRateHz: 0.22,
    noiseLevel: 0.08,
    toneLevel: 0.1,
  },
  archive: {
    id: 'archive',
    label: 'READING_ROOM_TAPE',
    baseFreqHz: 146.8,
    harmonicFreqHz: 220,
    waveform: 'sine',
    filterFreqHz: 460,
    lfoRateHz: 0.09,
    noiseLevel: 0.045,
    toneLevel: 0.11,
  },
  dream: {
    id: 'dream',
    label: 'LIQUID_HARMONIC',
    baseFreqHz: 130.8,
    harmonicFreqHz: 196,
    waveform: 'sine',
    filterFreqHz: 520,
    lfoRateHz: 0.13,
    noiseLevel: 0.025,
    toneLevel: 0.16,
  },
  error: {
    id: 'error',
    label: 'FAULT_INTERFERENCE',
    baseFreqHz: 98,
    harmonicFreqHz: 104.5,
    waveform: 'sawtooth',
    filterFreqHz: 420,
    lfoRateHz: 0.35,
    noiseLevel: 0.075,
    toneLevel: 0.11,
  },
  signal: {
    id: 'signal',
    label: 'RADIO_CARRIER_FLOOR',
    baseFreqHz: 78,
    harmonicFreqHz: 156,
    waveform: 'sine',
    filterFreqHz: 960,
    lfoRateHz: 0.18,
    noiseLevel: 0.07,
    toneLevel: 0.09,
  },
  lab: {
    id: 'lab',
    label: 'CRT_TRANSFORMER',
    baseFreqHz: 110,
    harmonicFreqHz: 220,
    waveform: 'triangle',
    filterFreqHz: 340,
    lfoRateHz: 0.12,
    noiseLevel: 0.04,
    toneLevel: 0.12,
  },
  terminal: {
    id: 'terminal',
    label: 'SHELL_ROOM_TONE',
    baseFreqHz: 73.4,
    harmonicFreqHz: 146.8,
    waveform: 'sine',
    filterFreqHz: 250,
    lfoRateHz: 0.07,
    noiseLevel: 0.03,
    toneLevel: 0.1,
  },
  journal: {
    id: 'journal',
    label: 'DOSSIER_ARCHIVE',
    baseFreqHz: 138.6,
    harmonicFreqHz: 207.7,
    waveform: 'sine',
    filterFreqHz: 400,
    lfoRateHz: 0.08,
    noiseLevel: 0.035,
    toneLevel: 0.11,
  },
};

export function getAudioPreset(scope: string | null | undefined): AudioWorldPreset {
  if (scope && scope in AUDIO_WORLD_PRESETS) {
    return AUDIO_WORLD_PRESETS[scope as AudioScopeId];
  }
  return AUDIO_WORLD_PRESETS.desktop;
}

