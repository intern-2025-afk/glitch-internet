import { forwardRef, type HTMLAttributes } from 'react';

export type SurfaceTone = 'default' | 'elevated' | 'phosphor' | 'warning' | 'critical';

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  tone?: SurfaceTone;
  /** Optional identifier for future GSAP / Canvas / WebGL DOM projection hooks. */
  nodeId?: string;
}

const TONE_CLASS: Record<SurfaceTone, string> = {
  default: '',
  elevated: 'glitch-surface--elevated',
  phosphor: 'glitch-surface--phosphor',
  warning: 'glitch-surface--warning',
  critical: 'glitch-surface--critical',
};

/**
 * Base structural container adhering to the GLITCH://INTERNET token system.
 * Uses forwardRef so GSAP timelines and Canvas/WebGL bounds trackers can attach directly.
 */
export const Surface = forwardRef<HTMLDivElement, SurfaceProps>(function Surface(
  { tone = 'default', nodeId, className = '', children, ...rest },
  ref,
) {
  const classes = ['glitch-surface', TONE_CLASS[tone], className].filter(Boolean).join(' ');

  return (
    <div ref={ref} className={classes} data-glitch-node={nodeId} {...rest}>
      {children}
    </div>
  );
});

