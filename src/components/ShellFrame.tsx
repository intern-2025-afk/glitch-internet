import type { ReactNode } from 'react';
import type { ResolvedGlitchRoute } from '@/router/routes';

export interface ShellFrameProps {
  route: ResolvedGlitchRoute;
  children: ReactNode;
}

/**
 * Minimal architectural shell providing reserved layer mounts for future
 * WebGL, Canvas 2D, and WindowManager subsystems without rendering premature UI.
 */
export function ShellFrame({ route, children }: ShellFrameProps) {
  return (
    <div className="glitch-shell" data-route-id={route.id} data-route-status={route.status}>
      <div className="glitch-layer-mount glitch-layer-mount--webgl" data-layer="webgl" aria-hidden="true" />
      <div className="glitch-layer-mount glitch-layer-mount--canvas" data-layer="canvas" aria-hidden="true" />
      <div className="glitch-layer-mount glitch-layer-mount--windows" data-layer="windows" aria-hidden="true" />

      <header className="glitch-shell__bar">
        <div className="glitch-shell__identity">
          <span className="glitch-shell__wordmark">GLITCH://INTERNET</span>
          <span className="glitch-shell__uri" title={route.uri.normalized}>
            {route.uri.normalized}
          </span>
        </div>
        <span className="glitch-shell__status">
          [{route.status.toUpperCase()} / {route.label}]
        </span>
      </header>

      <main className="glitch-shell__stage">{children}</main>

      <footer className="glitch-shell__bar glitch-shell__bar--footer">
        <span className="glitch-shell__status">CLIENT SHELL // FOUNDATION</span>
        <span className="glitch-shell__status">LOCAL PERSISTENCE READY</span>
      </footer>
    </div>
  );
}

