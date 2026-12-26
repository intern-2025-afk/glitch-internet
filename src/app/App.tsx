import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  AtmosphereCanvas,
  CustomCursor,
  ShellFrame,
  Surface,
} from '@/components';
import { UplinkLoader } from '@/components/UplinkLoader';
import { HomePage } from '@/pages/HomePage';

const DesktopPage = lazy(() =>
  import('@/pages/DesktopPage').then((m) => ({ default: m.DesktopPage })),
);
import { RouteProvider, useRoute } from '@/router/useRoute';
import { AudioProvider, useAudio } from '@/state/audioContext';
import { DiscoveryProvider } from '@/state/discoveryContext';
import { EffectsPreferenceProvider } from '@/state/effectsPreference';
import { EventProvider, useEvents } from '@/state/eventContext';
import { NarrativeProvider } from '@/state/narrativeContext';
import './AppShell.css';

function AppViewport() {
  const { route, navigate } = useRoute();
  const { eventEngine } = useEvents();
  const { engine: audio } = useAudio();
  const [burstNonce, setBurstNonce] = useState(0);

  useEffect(() => {
    audio.setWorldScope(route.id === 'root' ? 'home' : 'desktop');
  }, [audio, route.id]);

  const triggerBurst = useCallback(() => {
    setBurstNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    return eventEngine.on('glitch:burst', () => {
      triggerBurst();
    });
  }, [eventEngine, triggerBurst]);

  let content: ReactNode;

  if (route.id === 'root') {
    content = <HomePage onTriggerBurst={triggerBurst} />;
  } else if (route.id === 'gateway') {
    content = (
      <Suspense
        fallback={
          <main className="gateway-stage">
            <UplinkLoader label="HANDSHAKE // MOUNTING WORKSTATION" />
          </main>
        }
      >
        <DesktopPage onTriggerBurst={triggerBurst} />
      </Suspense>
    );
  } else {
    const tone = route.status === 'corrupted' ? 'critical' : 'warning';
    content = (
      <ShellFrame route={route}>
        <h1 className="glitch-shell__title">{route.label}</h1>
        <p className="glitch-shell__tagline">
          {route.status === 'corrupted'
            ? 'The requested address does not conform to the glitch:// protocol.'
            : 'No sector index matches this address.'}
        </p>
        <Surface tone={tone} nodeId="route-fallback">
          <div className="glitch-shell__meta-row">
            <span>URI: {route.uri.normalized}</span>
            <span>STATUS: {route.status.toUpperCase()}</span>
          </div>
        </Surface>
        <div>
          <button
            type="button"
            className="enter-control enter-control--compact"
            onClick={() => navigate('glitch://internet')}
          >
            RETURN TO ORIGIN
          </button>
        </div>
      </ShellFrame>
    );
  }

  return (
    <>
      <div className="glitch-layer-mount glitch-layer-mount--webgl" data-layer="webgl" aria-hidden="true" />
      <AtmosphereCanvas burstNonce={burstNonce} />
      <div className="glitch-layer-mount glitch-layer-mount--windows" data-layer="windows" aria-hidden="true" />
      <CustomCursor />
      {content}
    </>
  );
}

export function App() {
  return (
    <EffectsPreferenceProvider>
      <DiscoveryProvider>
        <NarrativeProvider>
          <EventProvider>
            <AudioProvider>
              <RouteProvider>
                <AppViewport />
              </RouteProvider>
            </AudioProvider>
          </EventProvider>
        </NarrativeProvider>
      </DiscoveryProvider>
    </EffectsPreferenceProvider>
  );
}
