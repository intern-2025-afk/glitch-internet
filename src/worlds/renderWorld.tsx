import { lazy, Suspense } from 'react';
import { UplinkLoader } from '@/components/UplinkLoader';
import type { DiscoveryEngine } from '@/engines/DiscoveryEngine';
import type { BrowserNodeId } from '@/router/routes';

const VoidWorld = lazy(() => import('./void/VoidWorld').then((m) => ({ default: m.VoidWorld })));
const LostWorld = lazy(() => import('./lost/LostWorld').then((m) => ({ default: m.LostWorld })));
const ArchiveWorld = lazy(() =>
  import('./archive/ArchiveWorld').then((m) => ({ default: m.ArchiveWorld })),
);
const DreamWorld = lazy(() =>
  import('./dream/DreamWorld').then((m) => ({ default: m.DreamWorld })),
);
const ErrorWorld = lazy(() =>
  import('./error/ErrorWorld').then((m) => ({ default: m.ErrorWorld })),
);
const SignalWorld = lazy(() =>
  import('./signal/SignalWorld').then((m) => ({ default: m.SignalWorld })),
);
const GlitchLabWorld = lazy(() =>
  import('./lab/GlitchLabWorld').then((m) => ({ default: m.GlitchLabWorld })),
);
const TerminalApp = lazy(() =>
  import('@/terminal/TerminalApp').then((m) => ({ default: m.TerminalApp })),
);
const DiscoveryJournalApp = lazy(() =>
  import('@/journal/DiscoveryJournalApp').then((m) => ({ default: m.DiscoveryJournalApp })),
);

export function renderWorld(params: {
  nodeId: Exclude<BrowserNodeId, 'home'>;
  uri: string;
  onNavigate: (uri: string) => void;
  discovery: DiscoveryEngine;
}) {
  const { nodeId, uri, onNavigate, discovery } = params;

  switch (nodeId) {
    case 'journal':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING GLITCH://JOURNAL" />}>
          <DiscoveryJournalApp onNavigate={onNavigate} />
        </Suspense>
      );
    case 'terminal':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING GLITCH://TERMINAL" />}>
          <TerminalApp browserUri={uri} onBrowserNavigate={onNavigate} />
        </Suspense>
      );
    case 'lab':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING GLITCH://LAB PIPELINE" />}>
          <GlitchLabWorld onNavigate={onNavigate} discovery={discovery} />
        </Suspense>
      );
    case 'void':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING VOID:// CARRIER" />}>
          <VoidWorld uri={uri} onNavigate={onNavigate} discovery={discovery} />
        </Suspense>
      );
    case 'lost':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING LOST:// DIRECTORY" />}>
          <LostWorld uri={uri} onNavigate={onNavigate} discovery={discovery} />
        </Suspense>
      );
    case 'archive':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING ARCHIVE:// VAULT" />}>
          <ArchiveWorld uri={uri} onNavigate={onNavigate} discovery={discovery} />
        </Suspense>
      );
    case 'dream':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING DREAM:// CARRIER" />}>
          <DreamWorld uri={uri} onNavigate={onNavigate} discovery={discovery} />
        </Suspense>
      );
    case 'error':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING ERROR:// FAULT" />}>
          <ErrorWorld uri={uri} onNavigate={onNavigate} discovery={discovery} />
        </Suspense>
      );
    case 'signal':
      return (
        <Suspense fallback={<UplinkLoader compact label="MOUNTING SIGNAL:// RECEIVER" />}>
          <SignalWorld uri={uri} onNavigate={onNavigate} discovery={discovery} />
        </Suspense>
      );
  }
}
