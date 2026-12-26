import type { EngineLifecycle, Unsubscribe } from './types';

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowSize {
  width: number;
  height: number;
}

export interface WindowDescriptor {
  id: string;
  appId: string;
  uri: string;
  title: string;
  bounds: WindowBounds;
  minSize: WindowSize;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  restoreBounds?: WindowBounds;
  corrupted?: boolean;
}

export interface WindowOpenOptions {
  appId?: string;
  uri: string;
  title?: string;
  bounds?: Partial<WindowBounds>;
  minSize?: WindowSize;
  corrupted?: boolean;
  /** When true, focuses/restores an existing window for the same appId instead of spawning a duplicate. */
  singleton?: boolean;
}

/** Contract for managing floating/layered node windows. */
export interface WindowManager extends EngineLifecycle {
  list(): readonly WindowDescriptor[];
  getActiveId(): string | null;
  open(options: WindowOpenOptions): WindowDescriptor;
  close(windowId: string): void;
  focus(windowId: string): void;
  minimize(windowId: string): void;
  restore(windowId: string): void;
  toggleMaximize(windowId: string): void;
  move(windowId: string, position: Pick<WindowBounds, 'x' | 'y'>): void;
  resize(windowId: string, size: WindowSize): void;
  setBounds(windowId: string, bounds: WindowBounds): void;
  setViewportSize(size: WindowSize): void;
  subscribe(listener: (windows: readonly WindowDescriptor[]) => void): Unsubscribe;
}
