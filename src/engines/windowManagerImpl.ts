import type {
  WindowBounds,
  WindowDescriptor,
  WindowManager,
  WindowOpenOptions,
  WindowSize,
} from './WindowManager.ts';

const DEFAULT_MIN_SIZE: WindowSize = { width: 280, height: 200 };
const DEFAULT_VIEWPORT: WindowSize = { width: 1280, height: 800 };
const TOP_BAR_RESERVE_PX = 42;
const DOCK_RESERVE_PX = 64;
const VIEWPORT_MARGIN_PX = 10;
const BASE_Z_INDEX = 100;

export function clampWindowBounds(
  bounds: WindowBounds,
  viewport: WindowSize,
  minSize: WindowSize = DEFAULT_MIN_SIZE,
): WindowBounds {
  const usableWidth = Math.max(240, viewport.width - VIEWPORT_MARGIN_PX * 2);
  const usableHeight = Math.max(180, viewport.height - TOP_BAR_RESERVE_PX - DOCK_RESERVE_PX);

  const effectiveMinW = Math.min(minSize.width, usableWidth);
  const effectiveMinH = Math.min(minSize.height, usableHeight);

  const width = Math.min(Math.max(Math.round(bounds.width), effectiveMinW), usableWidth);
  const height = Math.min(Math.max(Math.round(bounds.height), effectiveMinH), usableHeight);

  const maxX = Math.max(VIEWPORT_MARGIN_PX, viewport.width - width - VIEWPORT_MARGIN_PX);
  const minY = TOP_BAR_RESERVE_PX;
  const maxY = Math.max(minY, viewport.height - DOCK_RESERVE_PX - height);

  const x = Math.min(Math.max(Math.round(bounds.x), VIEWPORT_MARGIN_PX), maxX);
  const y = Math.min(Math.max(Math.round(bounds.y), minY), maxY);

  return { x, y, width, height };
}

export function getMaximizedBounds(viewport: WindowSize): WindowBounds {
  return {
    x: VIEWPORT_MARGIN_PX,
    y: TOP_BAR_RESERVE_PX,
    width: Math.max(260, viewport.width - VIEWPORT_MARGIN_PX * 2),
    height: Math.max(200, viewport.height - TOP_BAR_RESERVE_PX - DOCK_RESERVE_PX),
  };
}

export function createWindowManager(initialViewport: WindowSize = DEFAULT_VIEWPORT): WindowManager {
  let windows: WindowDescriptor[] = [];
  let activeId: string | null = null;
  let nextZIndex = BASE_Z_INDEX;
  let nextSeq = 1;
  let viewport: WindowSize = { ...initialViewport };
  const listeners = new Set<(list: readonly WindowDescriptor[]) => void>();

  const emit = () => {
    const snapshot = windows.map((w) => ({ ...w, bounds: { ...w.bounds } }));
    listeners.forEach((listener) => listener(snapshot));
  };

  const selectFallbackActive = () => {
    let top: WindowDescriptor | null = null;
    for (const w of windows) {
      if (w.minimized) continue;
      if (!top || w.zIndex > top.zIndex) {
        top = w;
      }
    }
    activeId = top ? top.id : null;
  };

  const bringToFront = (target: WindowDescriptor) => {
    nextZIndex += 1;
    target.zIndex = nextZIndex;
    activeId = target.id;
  };

  return {
    id: 'window-manager',

    init() {
      if (typeof window !== 'undefined') {
        viewport = { width: window.innerWidth, height: window.innerHeight };
      }
    },

    dispose() {
      listeners.clear();
      windows = [];
      activeId = null;
    },

    list() {
      return windows;
    },

    getActiveId() {
      return activeId;
    },

    open(options: WindowOpenOptions) {
      const appId = options.appId ?? options.uri;
      if (options.singleton) {
        const existing = windows.find((w) => w.appId === appId);
        if (existing) {
          existing.minimized = false;
          bringToFront(existing);
          emit();
          return existing;
        }
      }

      const cascadeOffset = ((nextSeq - 1) % 6) * 26;
      const minSize = options.minSize ?? DEFAULT_MIN_SIZE;
      const rawBounds: WindowBounds = {
        x: options.bounds?.x ?? 96 + cascadeOffset,
        y: options.bounds?.y ?? 56 + cascadeOffset,
        width: options.bounds?.width ?? 520,
        height: options.bounds?.height ?? 360,
      };

      const id = `win-${nextSeq++}`;
      nextZIndex += 1;
      const descriptor: WindowDescriptor = {
        id,
        appId,
        uri: options.uri,
        title: options.title ?? options.uri,
        bounds: clampWindowBounds(rawBounds, viewport, minSize),
        minSize: { ...minSize },
        zIndex: nextZIndex,
        minimized: false,
        maximized: false,
        corrupted: options.corrupted,
      };

      windows = [...windows, descriptor];
      activeId = descriptor.id;
      emit();
      return descriptor;
    },

    close(windowId: string) {
      const exists = windows.some((w) => w.id === windowId);
      if (!exists) return;
      windows = windows.filter((w) => w.id !== windowId);
      if (activeId === windowId) {
        selectFallbackActive();
      }
      emit();
    },

    focus(windowId: string) {
      const target = windows.find((w) => w.id === windowId);
      if (!target) return;
      if (activeId === windowId && !target.minimized) return;
      target.minimized = false;
      bringToFront(target);
      emit();
    },

    minimize(windowId: string) {
      const target = windows.find((w) => w.id === windowId);
      if (!target || target.minimized) return;
      target.minimized = true;
      if (activeId === windowId) {
        selectFallbackActive();
      }
      emit();
    },

    restore(windowId: string) {
      const target = windows.find((w) => w.id === windowId);
      if (!target) return;
      target.minimized = false;
      if (target.maximized && target.restoreBounds) {
        target.maximized = false;
        target.bounds = clampWindowBounds(target.restoreBounds, viewport, target.minSize);
        target.restoreBounds = undefined;
      }
      bringToFront(target);
      emit();
    },

    toggleMaximize(windowId: string) {
      const target = windows.find((w) => w.id === windowId);
      if (!target) return;
      target.minimized = false;
      if (!target.maximized) {
        target.restoreBounds = { ...target.bounds };
        target.bounds = getMaximizedBounds(viewport);
        target.maximized = true;
      } else {
        target.bounds = clampWindowBounds(
          target.restoreBounds ?? target.bounds,
          viewport,
          target.minSize,
        );
        target.restoreBounds = undefined;
        target.maximized = false;
      }
      bringToFront(target);
      emit();
    },

    move(windowId: string, position: Pick<WindowBounds, 'x' | 'y'>) {
      const target = windows.find((w) => w.id === windowId);
      if (!target || target.maximized) return;
      target.bounds = clampWindowBounds(
        { ...target.bounds, x: position.x, y: position.y },
        viewport,
        target.minSize,
      );
      emit();
    },

    resize(windowId: string, size: WindowSize) {
      const target = windows.find((w) => w.id === windowId);
      if (!target || target.maximized) return;
      target.bounds = clampWindowBounds(
        { ...target.bounds, width: size.width, height: size.height },
        viewport,
        target.minSize,
      );
      emit();
    },

    setBounds(windowId: string, bounds: WindowBounds) {
      const target = windows.find((w) => w.id === windowId);
      if (!target || target.maximized) return;
      target.bounds = clampWindowBounds(bounds, viewport, target.minSize);
      emit();
    },

    setViewportSize(size: WindowSize) {
      viewport = { ...size };
      let changed = false;
      windows = windows.map((w) => {
        const nextBounds = w.maximized
          ? getMaximizedBounds(viewport)
          : clampWindowBounds(w.bounds, viewport, w.minSize);
        if (
          nextBounds.x !== w.bounds.x ||
          nextBounds.y !== w.bounds.y ||
          nextBounds.width !== w.bounds.width ||
          nextBounds.height !== w.bounds.height
        ) {
          changed = true;
          return { ...w, bounds: nextBounds };
        }
        return w;
      });
      if (changed) emit();
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(windows.map((w) => ({ ...w, bounds: { ...w.bounds } })));
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
