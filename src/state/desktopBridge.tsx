import { createContext, useContext, type ReactNode } from 'react';
import type { DesktopAppId } from '@/apps/registry';

export interface BrowserController {
  navigate(uri: string): void;
  back(): boolean;
  home(): void;
}

export interface DesktopBridge {
  readonly bootTimeMs: number;
  openApp(appId: DesktopAppId): void;
  closeApp(appId: DesktopAppId): void;
  navigateBrowser(uri: string): void;
  browserBack(): boolean;
  browserHome(): void;
  registerBrowserController(controller: BrowserController): () => void;
  exitToOrigin(): void;
  triggerBurst(): void;
}

const DesktopBridgeContext = createContext<DesktopBridge | null>(null);

export function DesktopBridgeProvider({
  value,
  children,
}: {
  value: DesktopBridge;
  children: ReactNode;
}) {
  return (
    <DesktopBridgeContext.Provider value={value}>{children}</DesktopBridgeContext.Provider>
  );
}

export function useDesktopBridge(): DesktopBridge | null {
  return useContext(DesktopBridgeContext);
}
