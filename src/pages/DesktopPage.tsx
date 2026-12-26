import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import gsap from 'gsap';
import { DESKTOP_APPS, getDesktopApp, type DesktopAppId } from '@/apps/registry';
import { renderDesktopApp } from '@/apps/renderApp';
import { SystemStatus } from '@/components/SystemStatus';
import { ContextMenu, type ContextMenuItem } from '@/components/desktop/ContextMenu';
import { DesktopDock } from '@/components/desktop/DesktopDock';
import { DesktopIcons } from '@/components/desktop/DesktopIcons';
import { WindowShell } from '@/components/desktop/WindowShell';
import { createWindowManager } from '@/engines/windowManagerImpl';
import type { WindowBounds, WindowDescriptor } from '@/engines/WindowManager';
import { useRoute } from '@/router/useRoute';
import { DesktopBridgeProvider, type BrowserController, type DesktopBridge } from '@/state/desktopBridge';
import { useEffectsPreference } from '@/state/effectsPreference';
import { getResponsiveWindowBounds } from '@/utils/responsiveLayout';
import './DesktopPage.css';

interface DesktopPageProps {
  onTriggerBurst: () => void;
}

type ContextMenuState =
  | { kind: 'desktop'; x: number; y: number }
  | { kind: 'icon'; appId: DesktopAppId; x: number; y: number }
  | null;

/**
 * Interactive corrupted desktop environment rendered at glitch://gateway.
 * Uses WindowManager for multi-window stacking, drag/resize, minimize, and maximize/restore.
 */
export function DesktopPage({ onTriggerBurst }: DesktopPageProps) {
  const { navigate } = useRoute();
  const { reducedFx, toggleFx } = useEffectsPreference();
  const envRef = useRef<HTMLDivElement | null>(null);
  const bootTimeRef = useRef<number>(Date.now());
  const browserCtrlRef = useRef<BrowserController | null>(null);
  const pendingBrowserUriRef = useRef<string | null>(null);

  const windowManager = useMemo(() => createWindowManager(), []);
  const [windows, setWindows] = useState<readonly WindowDescriptor[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedIcon, setSelectedIcon] = useState<DesktopAppId | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [glitchPulse, setGlitchPulse] = useState(false);

  const launchApp = useCallback(
    (appId: DesktopAppId, options?: { allowDuplicate?: boolean }) => {
      const app = getDesktopApp(appId);
      if (!app) return;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

      windowManager.open({
        appId: app.id,
        uri: app.uri,
        title: app.windowTitle,
        bounds: getResponsiveWindowBounds(app, { width: vw, height: vh }, windowManager.list().length),
        minSize: app.minSize,
        corrupted: app.corrupted,
        singleton: !options?.allowDuplicate,
      });
    },
    [windowManager],
  );

  // Initialize WindowManager, subscribe, and open initial recovered fragment window
  useEffect(() => {
    windowManager.init();
    const unsub = windowManager.subscribe((list) => {
      setWindows(list);
      setActiveId(windowManager.getActiveId());
    });

    const vw = window.innerWidth;
    windowManager.open({
      appId: 'notes',
      uri: 'glitch://sys/notes',
      title: 'RECOVERED_NOTES.TXT',
      bounds:
        vw < 768
          ? { x: 10, y: 158, width: vw - 20, height: 320 }
          : { x: Math.min(260, Math.max(200, vw - 560)), y: 84, width: 500, height: 350 },
      minSize: { width: 290, height: 220 },
      singleton: true,
    });

    const onResize = () => {
      windowManager.setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      unsub();
      windowManager.dispose();
    };
  }, [windowManager]);

  // GSAP Desktop Entry Transition
  useEffect(() => {
    const el = envRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: '(prefers-reduced-motion: reduce)',
          allowMotion: '(prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const { reduceMotion } = context.conditions as { reduceMotion: boolean };
          if (reduceMotion || reducedFx) {
            gsap.set('[data-desk-enter]', { clearProps: 'transform,opacity' });
            return;
          }
          gsap.from('[data-desk-enter]', {
            opacity: 0,
            y: 10,
            duration: 0.45,
            stagger: 0.06,
            ease: 'power4.out',
            clearProps: 'transform,opacity',
          });
        },
      );
    }, el);

    return () => ctx.revert();
  }, [reducedFx]);

  // Occasional subtle ambient visual glitch pulse
  useEffect(() => {
    if (reducedFx) {
      setGlitchPulse(false);
      return;
    }
    let resetId = 0;
    const id = window.setInterval(() => {
      setGlitchPulse(true);
      resetId = window.setTimeout(() => setGlitchPulse(false), 150);
    }, 18000);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(resetId);
    };
  }, [reducedFx]);

  const handleDockAppClick = useCallback(
    (appId: DesktopAppId) => {
      const existing = windows.find((w) => w.appId === appId);
      if (!existing) {
        launchApp(appId);
        return;
      }
      if (existing.minimized) {
        windowManager.restore(existing.id);
        return;
      }
      if (existing.id === activeId) {
        windowManager.minimize(existing.id);
        return;
      }
      windowManager.focus(existing.id);
    },
    [windows, activeId, launchApp, windowManager],
  );

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reducedFx || !envRef.current) return;
    const xPct = (e.clientX / Math.max(window.innerWidth, 1)) * 100;
    const yPct = (e.clientY / Math.max(window.innerHeight, 1)) * 100;
    envRef.current.style.setProperty('--mx', `${xPct.toFixed(2)}%`);
    envRef.current.style.setProperty('--my', `${yPct.toFixed(2)}%`);
  };

  const handleDesktopContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setContextMenu({ kind: 'desktop', x: e.clientX, y: e.clientY });
  };

  const menuItems: ContextMenuItem[] = useMemo(() => {
    if (!contextMenu) return [];
    if (contextMenu.kind === 'icon') {
      const app = getDesktopApp(contextMenu.appId);
      const running = windows.find((w) => w.appId === contextMenu.appId);
      return [
        {
          id: 'open',
          label: running ? `FOCUS / RESTORE ${app?.code ?? ''}` : `OPEN ${app?.windowTitle ?? ''}`,
          onSelect: () => launchApp(contextMenu.appId),
        },
        {
          id: 'new-instance',
          label: 'SPAWN NEW INSTANCE',
          onSelect: () => launchApp(contextMenu.appId, { allowDuplicate: true }),
        },
        {
          id: 'clear',
          label: 'CLEAR SELECTION',
          onSelect: () => setSelectedIcon(null),
        },
      ];
    }

    return [
      ...DESKTOP_APPS.map((app) => ({
        id: `launch-${app.id}`,
        label: `OPEN ${app.windowTitle}`,
        onSelect: () => launchApp(app.id),
      })),
      {
        id: 'pulse',
        label: 'TRIGGER SIGNAL PULSE',
        onSelect: () => {
          onTriggerBurst();
          setGlitchPulse(true);
          window.setTimeout(() => setGlitchPulse(false), 180);
        },
      },
      {
        id: 'fx',
        label: reducedFx ? 'ENABLE VISUAL FX' : 'DISABLE INTENSE FX',
        onSelect: toggleFx,
      },
      {
        id: 'disconnect',
        label: 'DISCONNECT -> ORIGIN',
        danger: true,
        onSelect: () => navigate('glitch://internet'),
      },
    ];
  }, [contextMenu, windows, launchApp, onTriggerBurst, reducedFx, toggleFx, navigate]);

  const desktopBridge = useMemo<DesktopBridge>(
    () => ({
      bootTimeMs: bootTimeRef.current,
      openApp: (appId) => launchApp(appId),
      closeApp: (appId) => {
        const win = windowManager.list().find((w) => w.appId === appId);
        if (win) windowManager.close(win.id);
      },
      navigateBrowser: (uri) => {
        launchApp('browser');
        if (browserCtrlRef.current) {
          browserCtrlRef.current.navigate(uri);
        } else {
          pendingBrowserUriRef.current = uri;
        }
      },
      browserBack: () => browserCtrlRef.current?.back() ?? false,
      browserHome: () => {
        launchApp('browser');
        if (browserCtrlRef.current) {
          browserCtrlRef.current.home();
        } else {
          pendingBrowserUriRef.current = 'glitch://home';
        }
      },
      registerBrowserController: (ctrl) => {
        browserCtrlRef.current = ctrl;
        if (pendingBrowserUriRef.current) {
          const pending = pendingBrowserUriRef.current;
          pendingBrowserUriRef.current = null;
          ctrl.navigate(pending);
        }
        return () => {
          if (browserCtrlRef.current === ctrl) {
            browserCtrlRef.current = null;
          }
        };
      },
      exitToOrigin: () => navigate('glitch://internet'),
      triggerBurst: () => {
        onTriggerBurst();
        setGlitchPulse(true);
        window.setTimeout(() => setGlitchPulse(false), 180);
      },
    }),
    [launchApp, windowManager, navigate, onTriggerBurst],
  );

  return (
    <DesktopBridgeProvider value={desktopBridge}>
      <div
      ref={envRef}
      className={`desktop-env ${glitchPulse ? 'desktop-env--glitch' : ''}`}
      onPointerMove={handlePointerMove}
      onClick={() => {
        setSelectedIcon(null);
        setContextMenu(null);
      }}
      onContextMenu={handleDesktopContextMenu}
    >
      <header className="desktop-topbar" data-desk-enter>
        <div className="desktop-topbar__left">
          <span className="desktop-topbar__brand">GLITCH://GATEWAY</span>
          <span className="desktop-topbar__sector">SECTOR 00 // PROTO v0.9.4-ARC</span>
        </div>
        <SystemStatus />
      </header>

      <main className="desktop-workspace" data-desk-enter>
        <div className="desktop-env__watermark" aria-hidden="true">
          <div>HOST: UNVERIFIED_LOCAL</div>
          <div>MODULES: {DESKTOP_APPS.length} MOUNTED</div>
          <div>ACTIVE_WIN: {windows.filter((w) => !w.minimized).length}</div>
        </div>
        <div className="coord-trace--desktop" aria-hidden="true">
          TRK // 03.14MHz :: SEC_04_DRIFT
        </div>

        <DesktopIcons
          selectedId={selectedIcon}
          onSelect={setSelectedIcon}
          onOpen={(appId) => launchApp(appId)}
          onContextMenu={(appId, x, y) => setContextMenu({ kind: 'icon', appId, x, y })}
        />
      </main>

      <div className="desktop-windows-layer">
        {windows.map((win) => (
          <WindowShell
            key={win.id}
            win={win}
            isActive={win.id === activeId}
            onFocus={(id) => windowManager.focus(id)}
            onClose={(id) => windowManager.close(id)}
            onMinimize={(id) => windowManager.minimize(id)}
            onToggleMaximize={(id) => windowManager.toggleMaximize(id)}
            onMoveCommit={(id, pos) => windowManager.move(id, pos)}
            onResizeCommit={(id, bounds: WindowBounds) => windowManager.setBounds(id, bounds)}
          >
            {renderDesktopApp(win.appId)}
          </WindowShell>
        ))}
      </div>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={menuItems}
          onClose={() => setContextMenu(null)}
        />
      )}

      <div data-desk-enter>
        <DesktopDock
          windows={windows}
          activeWindowId={activeId}
          onDockAppClick={handleDockAppClick}
          onDisconnect={() => navigate('glitch://internet')}
        />
      </div>
    </div>
    </DesktopBridgeProvider>
  );
}

