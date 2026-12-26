import type { WindowSize } from '@/engines/WindowManager';

export type DesktopAppId = 'browser' | 'terminal' | 'journal' | 'filesystem' | 'monitor' | 'netlog' | 'notes';

export interface DesktopAppDefinition {
  id: DesktopAppId;
  code: string;
  label: string;
  windowTitle: string;
  uri: string;
  defaultSize: WindowSize;
  minSize: WindowSize;
  corrupted?: boolean;
  summary: string;
}

export const DESKTOP_APPS: readonly DesktopAppDefinition[] = [
  {
    id: 'browser',
    code: 'WEB',
    label: 'GHOST_BROWSER',
    windowTitle: 'GHOST BROWSER // 0.9',
    uri: 'glitch://home',
    defaultSize: { width: 720, height: 470 },
    minSize: { width: 340, height: 280 },
    summary: 'Corrupted client-side browser for unindexed fictional protocols',
  },
  {
    id: 'terminal',
    code: 'TERM',
    label: 'TERMINAL',
    windowTitle: 'TERMINAL.SH',
    uri: 'glitch://terminal',
    defaultSize: { width: 640, height: 420 },
    minSize: { width: 320, height: 240 },
    summary: 'Interactive protocol command shell linked to local engines',
  },
  {
    id: 'journal',
    code: 'JRN',
    label: 'JOURNAL',
    windowTitle: 'JOURNAL.LOG',
    uri: 'glitch://journal',
    defaultSize: { width: 680, height: 440 },
    minSize: { width: 320, height: 240 },
    summary: 'Recovered mystery dossier and clue relationship log',
  },
  {
    id: 'filesystem',
    code: 'FS',
    label: 'FILE_SYSTEM',
    windowTitle: 'FILE_SYSTEM.SYS',
    uri: 'glitch://sys/fs',
    defaultSize: { width: 560, height: 390 },
    minSize: { width: 320, height: 240 },
    summary: 'Corrupted local volume and orphaned sector mounts',
  },
  {
    id: 'monitor',
    code: 'MON',
    label: 'SYS_MONITOR',
    windowTitle: 'SYS_MONITOR.BIN',
    uri: 'glitch://sys/monitor',
    defaultSize: { width: 460, height: 350 },
    minSize: { width: 290, height: 240 },
    summary: 'Simulated signal telemetry and carrier drift monitor',
  },
  {
    id: 'netlog',
    code: 'LOG',
    label: 'CONN_LOG',
    windowTitle: 'CONN_LOG.DAT',
    uri: 'glitch://sys/netlog',
    defaultSize: { width: 540, height: 340 },
    minSize: { width: 300, height: 220 },
    corrupted: true,
    summary: 'Unverified inbound handshake and packet anomaly stream',
  },
  {
    id: 'notes',
    code: 'TXT',
    label: 'RECOVERED_NOTES',
    windowTitle: 'RECOVERED_NOTES.TXT',
    uri: 'glitch://sys/notes',
    defaultSize: { width: 500, height: 360 },
    minSize: { width: 290, height: 220 },
    summary: 'Recovered operator fragments referencing unindexed nodes',
  },
];

export function getDesktopApp(id: string): DesktopAppDefinition | undefined {
  return DESKTOP_APPS.find((app) => app.id === id);
}

