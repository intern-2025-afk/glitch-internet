import { useEffect, useState } from 'react';
import { DESKTOP_APPS, type DesktopAppId } from '@/apps/registry';
import { AudioControls } from '@/components/AudioControls';
import type { WindowDescriptor } from '@/engines/WindowManager';
import { useAudio } from '@/state/audioContext';
import { useEffectsPreference } from '@/state/effectsPreference';

interface DesktopDockProps {
  windows: readonly WindowDescriptor[];
  activeWindowId: string | null;
  onDockAppClick: (appId: DesktopAppId) => void;
  onDisconnect: () => void;
}

function DockClock() {
  const [clock, setClock] = useState<string>(() => new Date().toTimeString().slice(0, 8));

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(new Date().toTimeString().slice(0, 8));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return <span className="desktop-dock__clock">{clock} LOC</span>;
}

/**
 * Custom bottom dock/taskbar tracking running, minimized, and active application windows,
 * paired with live clock, FX mode toggle, and origin disconnect control.
 */
export function DesktopDock({
  windows,
  activeWindowId,
  onDockAppClick,
  onDisconnect,
}: DesktopDockProps) {
  const { reducedFx, toggleFx } = useEffectsPreference();
  const { engine: audio } = useAudio();

  return (
    <footer className="desktop-dock" aria-label="System dock">
      <div className="desktop-dock__apps">
        {DESKTOP_APPS.map((app) => {
          const appWindows = windows.filter((w) => w.appId === app.id);
          const isRunning = appWindows.length > 0;
          const isActive = appWindows.some((w) => w.id === activeWindowId && !w.minimized);
          const isMinimized = isRunning && appWindows.every((w) => w.minimized);

          const classes = [
            'dock-app',
            isRunning && 'dock-app--running',
            isActive && 'dock-app--active',
            isMinimized && 'dock-app--minimized',
          ]
            .filter(Boolean)
            .join(' ');

          const dockState = isActive
            ? 'active'
            : isMinimized
              ? 'minimized'
              : isRunning
                ? 'running'
                : 'closed';

          return (
            <button
              key={app.id}
              type="button"
              className={classes}
              data-state={dockState}
              aria-label={`${app.label}${isActive ? ' (active)' : isMinimized ? ' (minimized)' : isRunning ? ' (running)' : ''}`}
              title={`${app.windowTitle}${isActive ? ' — active' : isMinimized ? ' — minimized' : isRunning ? ' — background' : ''}`}
              onClick={() => {
                audio.playSfx('select');
                onDockAppClick(app.id);
              }}
            >
              <span className="dock-app__code">[{app.code}]</span>
              <span className="dock-app__name">{app.label}</span>
              <span className="dock-app__pip" aria-hidden="true" />
              <span className="dock-app__rail" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="desktop-dock__meta">
        <span className="desktop-dock__status">
          <span className="sys-status__dot sys-status__dot--phosphor" aria-hidden="true" />
          PORT 00
        </span>
        <DockClock />
        <AudioControls />
        <button
          type="button"
          className="dock-util-btn notch-toggle"
          aria-pressed={reducedFx}
          onClick={toggleFx}
        >
          FX:{reducedFx ? 'CALM' : 'FULL'}
        </button>
        <button type="button" className="dock-util-btn dock-util-btn--warn" onClick={onDisconnect}>
          ORIGIN
        </button>
      </div>
    </footer>
  );
}

