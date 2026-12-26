import { useEffect, useRef, useState, type PointerEvent } from 'react';
import gsap from 'gsap';
import { CorruptedWordmark, SignalFragments, SystemStatus } from '@/components';
import { AudioControls } from '@/components/AudioControls';
import { transitionManager } from '@/engines/TransitionManager';
import { useRoute } from '@/router/useRoute';
import { useAudio } from '@/state/audioContext';
import { useEffectsPreference } from '@/state/effectsPreference';
import './HomePage.css';

interface HomePageProps {
  onTriggerBurst: () => void;
}

/**
 * GLITCH://INTERNET corrupted landing experience.
 * Coordinates GSAP entrance & transition timelines, magnetic CTA feedback,
 * peripheral signal whispers, and a persistent visual-effects safety toggle.
 */
export function HomePage({ onTriggerBurst }: HomePageProps) {
  const { route, navigate } = useRoute();
  const { reducedFx, systemReducedMotion, toggleFx } = useEffectsPreference();
  const { engine: audio } = useAudio();

  const stageRef = useRef<HTMLDivElement | null>(null);
  const enterBtnRef = useRef<HTMLButtonElement | null>(null);
  const cancelExitRef = useRef<(() => void) | null>(null);
  const [isEntering, setIsEntering] = useState(false);
  const [distorting, setDistorting] = useState(false);

  useEffect(() => {
    return () => {
      cancelExitRef.current?.();
      cancelExitRef.current = null;
    };
  }, []);

  // Coordinated GSAP entrance sequence (respects reducedFx & prefers-reduced-motion)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          allowMotion: '(prefers-reduced-motion: no-preference)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { reduceMotion } = context.conditions as {
            allowMotion: boolean;
            reduceMotion: boolean;
          };

          if (reduceMotion || reducedFx) {
            gsap.set('[data-enter-seq]', { clearProps: 'transform,opacity' });
            return;
          }

          gsap.from('[data-enter-seq]', {
            y: 18,
            opacity: 0,
            duration: 0.72,
            stagger: 0.085,
            ease: 'power4.out',
            clearProps: 'transform,opacity',
          });
        },
      );
    }, stage);

    return () => ctx.revert();
  }, [reducedFx]);

  // Magnetic button pull on fine-pointer desktop devices
  useEffect(() => {
    const btn = enterBtnRef.current;
    if (!btn || reducedFx) return;
    if (typeof window === 'undefined' || !window.matchMedia) return;
    if (!window.matchMedia('(pointer: fine) and (hover: hover)').matches) return;

    const xTo = gsap.quickTo(btn, 'x', { duration: 0.3, ease: 'power2.out' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.3, ease: 'power2.out' });

    const onMove = (e: globalThis.PointerEvent) => {
      const rect = btn.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
      const relY = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
      btn.style.setProperty('--bx', `${relX.toFixed(1)}%`);
      btn.style.setProperty('--by', `${relY.toFixed(1)}%`);

      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      xTo(dx * 0.28);
      yTo(dy * 0.28);
    };

    const onLeave = () => {
      gsap.to(btn, {
        x: 0,
        y: 0,
        duration: 0.5,
        ease: 'elastic.out(1, 0.3)',
      });
    };

    btn.addEventListener('pointermove', onMove);
    btn.addEventListener('pointerleave', onLeave);

    return () => {
      btn.removeEventListener('pointermove', onMove);
      btn.removeEventListener('pointerleave', onLeave);
      gsap.set(btn, { x: 0, y: 0 });
    };
  }, [reducedFx]);

  // Occasional subtle screen distortion pulse synced with atmospheric interruptions
  useEffect(() => {
    if (reducedFx) {
      setDistorting(false);
      return;
    }

    let resetId = 0;
    const intervalId = window.setInterval(() => {
      setDistorting(true);
      resetId = window.setTimeout(() => setDistorting(false), 160);
    }, 15000);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(resetId);
    };
  }, [reducedFx]);

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reducedFx || !stageRef.current) return;
    const xPct = (e.clientX / Math.max(window.innerWidth, 1)) * 100;
    const yPct = (e.clientY / Math.max(window.innerHeight, 1)) * 100;
    stageRef.current.style.setProperty('--mx', `${xPct.toFixed(2)}%`);
    stageRef.current.style.setProperty('--my', `${yPct.toFixed(2)}%`);
  };

  const handleEnter = () => {
    if (isEntering) return;
    setIsEntering(true);
    void audio.unlockFromGesture().then(() => audio.playSfx('hidden-route'));
    onTriggerBurst();

    const stage = stageRef.current;
    if (!reducedFx && stage) {
      setDistorting(true);
    }
    cancelExitRef.current = transitionManager.runGatewayExit(stage, {
      reducedFx,
      onComplete: () => {
        navigate('glitch://gateway');
      },
    });
  };

  return (
    <div
      ref={stageRef}
      className={`home-stage ${distorting ? 'home-stage--distorting' : ''}`}
      onPointerMove={handleStagePointerMove}
    >
      <header className="home-topbar" data-enter-seq>
        <div className="home-topbar__proto">
          <span className="home-topbar__version">PROTO // GLITCH v0.9.4-ARC</span>
          <span className="home-topbar__uri" title={route.uri.normalized}>
            {route.uri.normalized}
          </span>
        </div>
        <SystemStatus overrideLabel={isEntering ? 'HANDSHAKE // OPENING SOCKET' : null} />
      </header>

      <main className="home-hero">
        <div className="coord-traces coord-traces--home" aria-hidden="true">
          <span className="coord-trace coord-trace--tl">
            <span className="coord-trace__cross" />
            00°00&apos;N // PORT:00
          </span>
          <span className="coord-trace coord-trace--mr">
            SEC-04 :: Δ-0.912s
            <span className="coord-trace__cross" />
          </span>
          <span className="coord-trace coord-trace--bl">
            <span className="coord-trace__cross" />
            INDEX_ROOT // 1997-11-04
          </span>
        </div>

        <p className="home-hero__eyebrow" data-enter-seq>
          UNMAPPED PROTOCOL // PORT 00
        </p>

        <div data-enter-seq>
          <CorruptedWordmark onDistort={onTriggerBurst} />
        </div>

        <p className="home-hero__tagline" data-enter-seq>
          THE INTERNET IS NOT SUPPOSED TO LOOK LIKE THIS.
        </p>

        <div className="home-hero__cta-row" data-enter-seq>
          <button
            ref={enterBtnRef}
            type="button"
            className="enter-control"
            data-cursor="enter"
            disabled={isEntering}
            onClick={handleEnter}
          >
            <span className="enter-control__label">
              {isEntering ? 'OPENING SOCKET...' : 'ENTER THE INTERNET'}
            </span>
            <span className="enter-control__arrow" aria-hidden="true">
              -&gt;
            </span>
          </button>
        </div>

        <SignalFragments />
      </main>

      <footer className="home-sysbar" data-enter-seq>
        <div className="home-sysbar__info">
          <span>CLIENT-LOCAL</span>
          <span className="home-sysbar__sep" aria-hidden="true">
            /
          </span>
          <span>NODE: {route.id.toUpperCase()}</span>
          <span className="home-sysbar__sep" aria-hidden="true">
            /
          </span>
          <span>
            FX: {reducedFx ? 'REDUCED' : 'FULL'}
            {systemReducedMotion ? ' (OS)' : ''}
          </span>
        </div>

        <div className="app-toolbar__group">
          <AudioControls compactClassName="fx-toggle" />
          <button
            type="button"
            className="fx-toggle notch-toggle"
            data-cursor="action"
            aria-pressed={reducedFx}
            onClick={toggleFx}
          >
            {reducedFx ? 'ENABLE VISUAL FX' : 'DISABLE INTENSE FX'}
          </button>
        </div>
      </footer>
    </div>
  );
}

