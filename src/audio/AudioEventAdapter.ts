import type { EventEngine } from '../engines/EventEngine.ts';
import type { Unsubscribe } from '../engines/types.ts';
import type { AudioEngine } from './AudioEngine.ts';

/**
 * Bridges EventEngine anomalies and discovery events into procedural Web Audio
 * without interfering with event cooldowns or requiring audio for gameplay.
 */
export function attachAudioEventAdapter(
  audio: AudioEngine,
  eventEngine: EventEngine,
): Unsubscribe {
  const unsubs: Unsubscribe[] = [
    eventEngine.on('anomaly:triggered', (payload) => {
      if (payload.category === 'secret') {
        audio.playSfx('hidden-route');
        audio.ambient.applyAnomalyModulation(0.85, 4000);
        return;
      }
      if (payload.category === 'signal') {
        audio.playSfx('transmission');
        audio.ambient.applyAnomalyModulation(0.55, 3200);
        return;
      }
      if (payload.category === 'world') {
        audio.ambient.applyAnomalyModulation(0.65, 3600);
      }
    }),

    eventEngine.on('glitch:burst', () => {
      audio.playSfx('glitch');
    }),

    eventEngine.on('discovery:unlocked', () => {
      audio.playSfx('discovery');
    }),
  ];

  return () => {
    unsubs.forEach((u) => u());
  };
}

