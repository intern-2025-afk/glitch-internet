import type { DesktopAppDefinition } from '@/apps/registry';
import type { WindowBounds } from '@/engines/WindowManager';

export type ViewportClass =
  | 'small-mobile'
  | 'standard-mobile'
  | 'large-mobile'
  | 'tablet'
  | 'laptop'
  | 'desktop';

export function classifyViewport(width: number): ViewportClass {
  if (width < 375) return 'small-mobile';
  if (width < 431) return 'standard-mobile';
  if (width < 768) return 'large-mobile';
  if (width < 1024) return 'tablet';
  if (width < 1440) return 'laptop';
  return 'desktop';
}

export function getResponsiveWindowBounds(
  app: DesktopAppDefinition,
  viewport: { width: number; height: number },
  openWindowCount: number,
): WindowBounds {
  const { width: vw, height: vh } = viewport;
  const vClass = classifyViewport(vw);

  if (vClass === 'small-mobile' || vClass === 'standard-mobile' || vClass === 'large-mobile') {
    return {
      x: 10,
      y: 52,
      width: vw - 20,
      height: Math.min(app.defaultSize.height, Math.max(240, vh - 128)),
    };
  }

  const minRailOffset = vClass === 'tablet' ? 174 : 210;
  const cascade = (openWindowCount % 4) * (vClass === 'tablet' ? 16 : 24);
  const availWidth = Math.max(300, vw - minRailOffset - 20);
  const targetWidth = Math.min(app.defaultSize.width, availWidth);
  const x = Math.min(minRailOffset + cascade, Math.max(minRailOffset, vw - targetWidth - 14));

  return {
    x,
    y: 56 + cascade,
    width: targetWidth,
    height: Math.min(app.defaultSize.height, Math.max(240, vh - 128)),
  };
}
