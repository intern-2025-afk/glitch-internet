/**
 * Typed design token mirror for Canvas 2D, WebGL shaders, and GSAP motion.
 * Keep values synchronized with src/styles/tokens.css.
 */
export const TOKENS = {
  colors: {
    void: '#050606',
    bg: '#080a09',
    surface: '#0e1210',
    surfaceElevated: '#141917',
    textPrimary: '#d8ddd9',
    textSecondary: '#8c948e',
    textMuted: '#5b635e',
    phosphor: '#47e68b',
    phosphorDim: '#247a49',
    warnAmber: '#d99b38',
    warnRed: '#d94a56',
  },
  layers: {
    webglBg: 0,
    base: 10,
    canvasFx: 20,
    windows: 30,
    shellChrome: 40,
    glitchOverlay: 50,
    cursor: 90,
  },
  motion: {
    durationsMs: {
      instant: 90,
      fast: 180,
      base: 380,
      slow: 720,
    },
    easings: {
      outExpo: 'power4.out',
      inOutQuart: 'power3.inOut',
      snap: 'power2.out',
    },
  },
} as const;

export type DesignTokens = typeof TOKENS;

