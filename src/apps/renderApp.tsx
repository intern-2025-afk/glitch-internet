import { lazy, Suspense } from 'react';
import { UplinkLoader } from '@/components/UplinkLoader';
import { ConnectionLogApp } from './ConnectionLogApp';
import { FileSystemApp } from './FileSystemApp';
import { RecoveredNotesApp } from './RecoveredNotesApp';
import { SystemMonitorApp } from './SystemMonitorApp';

const GhostBrowserApp = lazy(() =>
  import('@/browser/GhostBrowserApp').then((m) => ({ default: m.GhostBrowserApp })),
);
const TerminalApp = lazy(() =>
  import('@/terminal/TerminalApp').then((m) => ({ default: m.TerminalApp })),
);
const DiscoveryJournalApp = lazy(() =>
  import('@/journal/DiscoveryJournalApp').then((m) => ({ default: m.DiscoveryJournalApp })),
);

export function renderDesktopApp(appId: string) {
  switch (appId) {
    case 'browser':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING GHOST BROWSER" />}>
          <GhostBrowserApp />
        </Suspense>
      );
    case 'terminal':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING GLITCH://TERMINAL" />}>
          <TerminalApp isDesktopWindow />
        </Suspense>
      );
    case 'journal':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING DISCOVERY JOURNAL" />}>
          <DiscoveryJournalApp />
        </Suspense>
      );
    case 'filesystem':
      return <FileSystemApp />;
    case 'monitor':
      return <SystemMonitorApp />;
    case 'netlog':
      return <ConnectionLogApp />;
    case 'notes':
      return <RecoveredNotesApp />;
    default:
      return <div>UNMAPPED MODULE: {appId}</div>;
  }
}

