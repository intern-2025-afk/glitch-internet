import gsap from 'gsap';

export type TransitionChannel = 'gateway' | 'browser-viewport';

export interface TransitionOptions {
  reducedFx: boolean;
  channel?: TransitionChannel;
  onComplete?: () => void;
}

function prefersSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Coordinates GSAP timelines across Homepage <-> Desktop and Ghost Browser worlds.
 * Cancels overlapping timelines on the same channel, prevents input blocking,
 * and cleans up CSS distortion classes + inline GSAP props reliably.
 */
export function createTransitionManager() {
  const activeTimelines = new Map<TransitionChannel, gsap.core.Timeline>();
  const activeTimers = new Map<TransitionChannel, ReturnType<typeof setTimeout>>();

  const cancelChannel = (channel: TransitionChannel, container?: HTMLElement | null) => {
    const existing = activeTimelines.get(channel);
    if (existing) {
      existing.kill();
      activeTimelines.delete(channel);
    }
    const timer = activeTimers.get(channel);
    if (timer !== undefined) {
      clearTimeout(timer);
      activeTimers.delete(channel);
    }
    if (container) {
      container.classList.remove('fx-transition-rgb', 'fx-transition-crt');
    }
  };

  return {
    cancel(channel: TransitionChannel, container?: HTMLElement | null) {
      cancelChannel(channel, container);
    },

    runWorldEnter(container: HTMLElement | null, reducedFx: boolean): () => void {
      const channel: TransitionChannel = 'browser-viewport';
      cancelChannel(channel, container);
      if (!container) return () => {};

      if (reducedFx || prefersSystemReducedMotion()) {
        gsap.set(container, { clearProps: 'transform,opacity,filter' });
        return () => cancelChannel(channel, container);
      }

      try {
        container.classList.add('fx-transition-rgb');
        const tl = gsap.timeline({
          onComplete: () => {
            container.classList.remove('fx-transition-rgb');
            activeTimelines.delete(channel);
          },
        });

        tl.fromTo(
          container,
          { opacity: 0.45, y: 6 },
          { opacity: 1, y: 0, duration: 0.22, ease: 'power3.out', clearProps: 'transform,opacity' },
        );

        const cleanupTimer = setTimeout(() => {
          container.classList.remove('fx-transition-rgb');
        }, 190);

        activeTimelines.set(channel, tl);
        activeTimers.set(channel, cleanupTimer);
      } catch {
        container.classList.remove('fx-transition-rgb');
      }

      return () => cancelChannel(channel, container);
    },

    runGatewayExit(container: HTMLElement | null, options: TransitionOptions): () => void {
      const channel = options.channel ?? 'gateway';
      cancelChannel(channel, container);

      if (options.reducedFx || prefersSystemReducedMotion() || !container) {
        options.onComplete?.();
        return () => {};
      }

      try {
        container.classList.add('fx-transition-rgb', 'fx-transition-crt');
        const tl = gsap.timeline({
          onComplete: () => {
            container.classList.remove('fx-transition-rgb', 'fx-transition-crt');
            activeTimelines.delete(channel);
            options.onComplete?.();
          },
        });

        tl.to(container, {
          opacity: 0.72,
          duration: 0.07,
          ease: 'power1.in',
        }).to(container, {
          opacity: 0,
          y: -12,
          duration: 0.26,
          ease: 'power3.inOut',
        });

        activeTimelines.set(channel, tl);
      } catch {
        container.classList.remove('fx-transition-rgb', 'fx-transition-crt');
        options.onComplete?.();
      }

      return () => cancelChannel(channel, container);
    },

    dispose() {
      for (const ch of [...activeTimelines.keys()]) {
        cancelChannel(ch);
      }
    },
  };
}

export const transitionManager = createTransitionManager();

