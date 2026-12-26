import { useEffect, useState } from 'react';
import { useEffectsPreference } from '@/state/effectsPreference';

interface FragmentPoolItem {
  text: string;
  slot: 'top-right' | 'mid-right' | 'lower-left';
}

const FRAGMENTS: readonly FragmentPoolItem[] = [
  { text: '// someone left port 00 open', slot: 'top-right' },
  { text: 'origin_1997 :: packet unverified', slot: 'mid-right' },
  { text: 'do not trust cached routes_', slot: 'lower-left' },
  { text: 'err: 0x004f [mirror missing]', slot: 'top-right' },
  { text: 'the index remembers deleted hosts', slot: 'mid-right' },
  { text: 'route leakage across sector 04', slot: 'lower-left' },
];

/**
 * Sparse peripheral fragments of corrupted text & system whispers.
 * Appears intermittently in desktop/tablet gutters without obstructing core UI.
 */
export function SignalFragments() {
  const { reducedFx } = useEffectsPreference();
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [visible, setVisible] = useState<boolean>(true);

  useEffect(() => {
    if (reducedFx) {
      setActiveIdx(0);
      setVisible(true);
      return;
    }

    let hideTimer = 0;
    const cycle = window.setInterval(() => {
      setVisible(false);
      hideTimer = window.setTimeout(() => {
        setActiveIdx((prev) => (prev + 1) % FRAGMENTS.length);
        setVisible(true);
      }, 650);
    }, 6400);

    return () => {
      window.clearInterval(cycle);
      window.clearTimeout(hideTimer);
    };
  }, [reducedFx]);

  const item = FRAGMENTS[activeIdx] ?? FRAGMENTS[0]!;

  return (
    <aside className="signal-fragments" aria-hidden="true">
      <p
        className={`signal-fragment signal-fragment--${item.slot} ${
          visible ? 'signal-fragment--visible' : ''
        }`}
      >
        {item.text}
      </p>
    </aside>
  );
}

