import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { DESKTOP_APPS, type DesktopAppId } from '@/apps/registry';
import { useAudio } from '@/state/audioContext';

interface DesktopIconsProps {
  selectedId: DesktopAppId | null;
  onSelect: (appId: DesktopAppId) => void;
  onOpen: (appId: DesktopAppId) => void;
  onContextMenu: (appId: DesktopAppId, x: number, y: number) => void;
}

/**
 * Minimal desktop icon rail supporting single-click selection, double-click launch,
 * arrow/Enter/Space keyboard navigation, and context menu invocation.
 */
export function DesktopIcons({
  selectedId,
  onSelect,
  onOpen,
  onContextMenu,
}: DesktopIconsProps) {
  const { engine: audio } = useAudio();
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (idx: number, appId: DesktopAppId) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % DESKTOP_APPS.length;
      const nextApp = DESKTOP_APPS[next];
      if (nextApp) {
        onSelect(nextApp.id);
        btnRefs.current[next]?.focus();
      }
      return;
    }

    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + DESKTOP_APPS.length) % DESKTOP_APPS.length;
      const prevApp = DESKTOP_APPS[prev];
      if (prevApp) {
        onSelect(prevApp.id);
        btnRefs.current[prev]?.focus();
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      onOpen(appId);
      return;
    }

    if (e.key === ' ') {
      e.preventDefault();
      onSelect(appId);
      return;
    }

    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      onContextMenu(appId, rect.right + 6, rect.top + 8);
    }
  };

  const handleRightClick = (appId: DesktopAppId) => (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(appId);
    onContextMenu(appId, e.clientX, e.clientY);
  };

  return (
    <nav className="desktop-icons" aria-label="Desktop applications">
      {DESKTOP_APPS.map((app, idx) => {
        const isSelected = selectedId === app.id;
        return (
          <button
            key={app.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            className={`desktop-icon ${isSelected ? 'desktop-icon--selected' : ''} ${
              app.corrupted ? 'desktop-icon--corrupted' : ''
            }`}
            aria-pressed={isSelected}
            data-app-id={app.id}
            onClick={(e) => {
              e.stopPropagation();
              audio.playSfx('select');
              onSelect(app.id);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              audio.playSfx('window-open');
              onOpen(app.id);
            }}
            onKeyDown={handleKeyDown(idx, app.id)}
            onContextMenu={handleRightClick(app.id)}
          >
            <span className="desktop-icon__glyph" aria-hidden="true">
              [{app.code}]
            </span>
            <span className="desktop-icon__label">{app.windowTitle}</span>
          </button>
        );
      })}
    </nav>
  );
}

