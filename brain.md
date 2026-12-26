# GLITCH://INTERNET — Technical Architecture Blueprint (`brain.md`)

> Technical reference for **GLITCH://INTERNET** (`glitch-internet`), a purely client-side experimental alternate-internet OS, protocol browser, multi-world narrative experience, procedural Web Audio soundscape, and real-time WebGL/Canvas 2D visual lab.

---

## 1. Project Metadata

| Field | Value |
| :--- | :--- |
| **Project Name** | `glitch-internet` (`GLITCH://INTERNET`) |
| **Version** | `0.1.0` (Module format: `"type": "module"`) |
| **Primary Language** | TypeScript `5.9.3` (declared `^5.7.2`), CSS, GLSL ES |
| **UI Framework** | React `19.3.1` (`^19.0.0`) + React DOM `19.3.1` (`^19.0.0`) |
| **Bundler & Dev Server** | Vite `6.4.6` (`^6.0.0`) + `@vitejs/plugin-react` `4.7.0` |
| **Animation Engine** | GSAP `3.15.1` (`^3.15.1`) |
| **3D / Shader Runtime** | Three.js `0.188.0` (`^0.188.0`) + `@types/three` `0.188.0` |
| **TypeScript Target & Strictness** | `ES2022`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noUncheckedIndexedAccess: true`, `@/* -> src/*` |
| **Node Test Runtime** | Node.js `v22.17.1` (`node --experimental-strip-types` across 10 standalone `.check.ts` assertion suites) |
| **Backend / Database / Auth** | **None.** Strictly client-local; all persistence uses namespaced `localStorage` |

---

## 2. Directory Layout

```text
glitch-internet/
├── index.html                        # HTML shell, dark color-scheme meta, inline SVG favicon
├── package.json                      # Scripts: dev, build, preview, typecheck, check
├── package-lock.json                 # Locked dependency tree
├── tsconfig.json                     # Strict TypeScript config + @/* path alias
├── vite.config.ts                    # React plugin, @/* alias, manual vendor chunking
├── brain.md                          # Project technical blueprint (this file)
├── .agents/skills/                   # Project Agent Skills (Awwwards, WebGL, Micro-interactions, GSAP)
└── src/
    ├── main.tsx                      # React root mount + global CSS/token imports
    ├── app/
    │   ├── App.tsx                   # Provider tree, route viewport, lazy DesktopPage mount
    │   └── AppShell.css              # Fixed layer mounts & ShellFrame layout styles
    ├── tokens/
    │   └── index.ts                  # Typed JS token constants (TOKENS)
    ├── styles/
    │   ├── tokens.css                # CSS custom properties (palette, spacing, layers, motion)
    │   └── global.css                # Reset, static grain overlay, focus-visible, transition FX classes
    ├── router/
    │   ├── protocol.ts               # Client URI parser/normalizer for fictional protocols
    │   ├── routes.ts                 # Shell routes (CORE_ROUTES) & Ghost Browser route index (BROWSER_INDEXED_ROUTES)
    │   ├── useRoute.tsx              # Hash-backed React route provider (default glitch://internet)
    │   └── protocol.check.ts         # Assertion suite: protocol parsing & route resolution
    ├── state/
    │   ├── effectsPreference.tsx     # EffectsPreferenceProvider (reducedFx / prefers-reduced-motion)
    │   ├── discoveryContext.tsx      # DiscoveryProvider (DiscoveryEngine lifecycle & snapshot)
    │   ├── narrativeContext.tsx      # NarrativeProvider (NarrativeEngine clue graph & unlocks)
    │   ├── eventContext.tsx          # EventProvider (EventEngine + RandomEventEngine anomalies)
    │   ├── audioContext.tsx          # AudioProvider (gesture-gated AudioEngine + discovery/event hooks)
    │   └── desktopBridge.tsx         # DesktopBridgeProvider (inter-window Browser/Terminal/Desktop actions)
    ├── engines/
    │   ├── index.ts                  # Barrel exports & EngineRegistry contract
    │   ├── types.ts                  # Shared Lifecycle, Disposable, Unsubscribe interfaces
    │   ├── storage.ts                # createNamespacedStorage('glitch://') safe localStorage adapter
    │   ├── WindowManager.ts          # Window manager contract & types
    │   ├── windowManagerImpl.ts      # Window stacking, clampWindowBounds, maximize/minimize/restore
    │   ├── windowManager.check.ts    # Assertion suite: window lifecycle, z-index, clamping
    │   ├── DiscoveryEngine.ts        # Discovery tracker contract
    │   ├── discoveryEngineImpl.ts    # Optimistic persistence + rollback for visited URIs & discoveries
    │   ├── EventEngine.ts            # Typed event bus contract & GlitchEventMap
    │   ├── eventEngineImpl.ts        # Event emitter implementation
    │   ├── RandomEventEngine.ts      # Anomaly scheduler contract & trigger types
    │   ├── randomEventEngineImpl.ts  # Cooldowns, chains, clue/scope triggers & persisted one-shots
    │   ├── GlitchEffectEngine.ts     # Shared shader/canvas distortion interface
    │   └── TransitionManager.ts      # Channel-locked GSAP entrance/exit coordinator (overlap-safe)
    ├── events/
    │   ├── AnomalyCatalog.ts         # 22 anomaly definitions across signal/system/world/narrative/secret
    │   └── events.check.ts           # Assertion suite: catalog count, triggers, expirations, chains
    ├── mystery/
    │   ├── ClueRegistry.ts           # Interconnected clue graph (12 main + optional clues, 3 layers)
    │   ├── UnlockRegistry.ts         # Unlockable routes, documents, commands, transmissions
    │   ├── ProgressionEngine.ts      # Fixed-point clue evaluation & optimistic persistence
    │   ├── NarrativeEngine.ts        # Narrative state facade synced with DiscoveryEngine
    │   └── narrative.check.ts        # Assertion suite: clue prerequisites, chains, unlocks, persistence
    ├── audio/
    │   ├── AudioPresetRegistry.ts    # 11 world/app procedural room-tone presets
    │   ├── AudioContextManager.ts    # Gesture-gated AudioContext + DynamicsCompressor + volume buses
    │   ├── AmbientLayerManager.ts    # Continuous drone/LFO/noise layers & single SIGNAL carrier osc
    │   ├── SoundGenerator.ts         # 14 cooldown-gated procedural SFX synthesizers
    │   ├── AudioEngine.ts            # Coordinated AudioEngine + optimistic preference persistence
    │   ├── AudioEventAdapter.ts      # Maps EventEngine anomalies/glitches/discoveries to audio
    │   └── audio.check.ts            # Assertion suite: mock AudioContext, gesture gate, cleanup, prefs
    ├── components/
    │   ├── index.ts                  # Shared UI barrel exports
    │   ├── AtmosphereCanvas.tsx      # Full-viewport Canvas 2D parallax particle/scanline tear layer
    │   ├── CustomCursor.tsx          # Idle-stopping LERP desktop cursor (disabled on touch/reducedFx)
    │   ├── CorruptedWordmark.tsx     # Interactive GLITCH://INTERNET RGB-split wordmark (<wbr /> safe)
    │   ├── SignalFragments.tsx       # Ambient peripheral whispers
    │   ├── SystemStatus.tsx          # Cycling telemetry status indicator (overrideable by events)
    │   ├── ShellFrame.tsx / Surface.tsx # Reusable corrupted shell frame & container surfaces
    │   ├── AudioControls.tsx (.css)  # Keyboard-accessible volume/mute/ambient settings popover
    │   └── desktop/
    │       ├── WindowShell.tsx (.css)# Zero-rerender drag/8-edge resize window frame + GSAP motion
    │       ├── DesktopIcons.tsx      # Keyboard/mouse desktop icon rail + context menu trigger
    │       ├── DesktopDock.tsx       # Taskbar with active/minimized indicators, clock, Audio/FX controls
    │       └── ContextMenu.tsx       # Arrow/Escape keyboard-navigable context menu w/ focus restore
    ├── pages/
    │   ├── HomePage.tsx (.css)       # Origin landing protocol stage (glitch://internet)
    │   └── DesktopPage.tsx (.css)    # Virtual OS desktop workspace (glitch://gateway)
    ├── apps/
    │   ├── registry.ts               # DESKTOP_APPS catalog (7 mounted desktop modules)
    │   ├── renderApp.tsx             # Lazy-loaded desktop app switchboard
    │   ├── DesktopApps.css           # Shared app toolbars, badges, buttons, grids
    │   ├── FileSystemApp.tsx         # Virtual corrupted directory & file inspector
    │   ├── SystemMonitorApp.tsx      # Simulated signal/drift/memory telemetry
    │   ├── ConnectionLogApp.tsx      # Dynamic handshake & EventEngine log stream
    │   └── RecoveredNotesApp.tsx     # Recovered text fragments pointing to hidden URIs
    ├── browser/
    │   ├── GhostBrowserApp.tsx (.css)# GHOST BROWSER // 0.9 multi-tab protocol browser
    │   ├── BrowserEngine.ts          # Coordinates tabs, history, bookmarks, loading delays, suggestions
    │   ├── BrowserTabManager.ts      # Per-tab navigation stacks & scroll preservation
    │   ├── BrowserHistory.ts         # Searchable localStorage history (max 60 entries)
    │   ├── BrowserBookmarks.ts       # Optimistic localStorage bookmark persistence
    │   ├── browserEngine.check.ts    # Assertion suite: tabs, history, unknown protocol, bookmarks
    │   └── components/
    │       ├── BrowserTabs.tsx       # Roving-tabindex ARIA tablist
    │       ├── BrowserToolbar.tsx    # Back/Forward/Reload/Home/Save/Bookmarks/History bar
    │       ├── AddressBar.tsx        # ARIA combobox w/ debounced suggestions & keyboard navigation
    │       └── BrowserViewport.tsx   # Lazy world router, scroll memory, TransitionManager & drawers
    ├── worlds/
    │   ├── renderWorld.tsx           # Lazy-loaded switchboard for all 9 internal browser nodes
    │   ├── worlds.check.ts           # Assertion suite: directory entries, archive puzzles, signal math
    │   ├── void/                     # VOID:// (Three.js custom shader horizon + Canvas 2D fallback)
    │   ├── lost/                     # LOST:// (20+ delisted hosts, debounced search, status sort)
    │   ├── archive/                  # ARCHIVE:// (12+ records, 3 validated decryption puzzles)
    │   ├── dream/                    # DREAM:// (Three.js distorted arches + non-WebGL fallback)
    │   ├── error/                    # ERROR:// (Multi-state dynamic fault register + hidden routes)
    │   ├── signal/                   # SIGNAL:// (Oscilloscope Canvas 2D + live Web Audio tuner)
    │   └── lab/                      # GLITCH://LAB viewport wrapper (GlitchLabWorld)
    ├── lab/
    │   ├── GlitchLabEngine.ts        # Implements GlitchEffectEngine over EffectPipeline
    │   ├── EffectPipeline.ts         # Dual WebGL ping-pong shader + Canvas 2D pixel fallback pipeline
    │   ├── ShaderRegistry.ts         # GLSL fragment/vertex shaders for GPU glitch passes
    │   ├── canvasEffects.ts          # CPU ImageData effects (pixel sorting, digital rain, text corrupt)
    │   ├── BrushEngine.ts            # Interactive displacement/chromatic/corrupt distortion brush
    │   ├── PresetManager.ts          # 8 presets (DEAD SIGNAL, VHS DECAY, SYSTEM COLLAPSE, etc.)
    │   ├── ImageSourceManager.ts     # Procedural calibration/abstract generator + local file decode
    │   ├── ExportManager.ts          # Processed PNG download export
    │   ├── glitchLab.check.ts        # Assertion suite: pipeline layers, presets, brush, fallbacks
    │   └── components/               # LabPreview.tsx (pause-aware rAF) & LabControls.tsx
    ├── terminal/
    │   ├── TerminalApp.tsx (.css)    # Shell UI w/ debounced chips, history, touch bar, Abort
    │   ├── TerminalEngine.ts         # Command dispatcher, async cancellation, ambient whispers
    │   ├── CommandRegistry.ts        # Modular command registry (System, Nav, Discovery, FX, Archive, Adv)
    │   ├── SecretCommandRegistry.ts  # 10+ hidden commands omitted from default help
    │   ├── TerminalPuzzleEngine.ts   # Multi-step terminal reasoning puzzles tied to ClueRegistry
    │   ├── CommandParser.ts          # Tokenizer supporting quoted arguments
    │   ├── CommandHistory.ts         # Up/down cursor & persisted command history
    │   ├── AutocompleteEngine.ts     # Context-aware command & argument completion
    │   ├── CommandContext.ts         # Typed adapter linking Terminal to Router/Browser/Discovery/Audio
    │   └── terminal.check.ts         # Assertion suite: commands, parser, secrets, puzzles, history
    ├── journal/
    │   └── DiscoveryJournalApp.tsx (.css) # Dossier archive, redacted locks, clue links, search
    └── utils/
        ├── debouncedSearch.ts        # createDebounceController + useDebouncedValue hook
        ├── optimisticState.ts        # commitOptimistic rollback helper + createActionDeduper
        ├── responsiveLayout.ts       # Breakpoint classification + desktop/mobile window bounds
        └── ux.check.ts               # Assertion suite: debounce, rollback, transitions, viewports
```

---

## 3. Tech Stack & Key Dependencies

### Dependencies & Bundling Rules
- **Core Runtime Dependencies:**
  - `react` & `react-dom` (`19.3.1`): Component tree, Context state orchestration, `React.lazy` route/world splitting.
  - `gsap` (`3.15.1`): Entrance choreography, magnetic CTA (`gsap.quickTo`), WindowShell open/minimize/maximize transitions, and `TransitionManager` timelines.
  - `three` (`0.188.0`): Isolated to Three.js WebGL worlds (`VoidWebGLCanvas`, `DreamWebGLCanvas`) and GLITCH LAB's dual ping-pong `EffectPipeline`. Never loaded on initial Homepage (`vendor-three` split cleanly in `vite.config.ts`).
- **Build Splitting (`vite.config.ts`):**
  - `vendor-react`, `vendor-gsap`, and `vendor-three` isolated into separate chunks.
  - `DesktopPage`, `GhostBrowserApp`, `TerminalApp`, `DiscoveryJournalApp`, and all 6 worlds load dynamically via `React.lazy`.
- **Styling Architecture:**
  - Pure Modern CSS driven by [tokens.css](file:///d:/Project%2069/glitch-internet/src/styles/tokens.css) (`--color-void`, `--color-bg`, `--color-surface`, `--color-phosphor: #47e68b`, `--color-text-secondary: #a4ada7`, `--color-text-muted: #828c86`, sharp `0px` radii, monotonic z-index stack `--z-webgl-bg: 0` through `--z-cursor: 90`).
  - WCAG AA contrast calibrated across muted/secondary surfaces; reduced-motion rules enforced both via `html[data-fx-mode='reduced']` and `@media (prefers-reduced-motion: reduce)`.

### State Management & Provider Hierarchy
Mounted in [App.tsx](file:///d:/Project%2069/glitch-internet/src/app/App.tsx) in strict dependency order:
1. **`EffectsPreferenceProvider`** — Tracks OS `prefers-reduced-motion` + user override (`auto` / `full` / `reduced`), syncs `document.documentElement.dataset.fxMode`, rolls back toggle if storage fails.
2. **`DiscoveryProvider`** — Owns `DiscoveryEngine`; records visited URIs and discovered milestones with optimistic storage commits.
3. **`NarrativeProvider`** — Owns `NarrativeEngine` + `ProgressionEngine`; subscribes to `DiscoveryEngine` to run fixed-point clue evaluation across Mystery Layers 1–3 and expose `unlockedRewards`.
4. **`EventProvider`** — Owns `EventEngine` + `RandomEventEngine` loaded with the 22 definitions from `buildAnomalyCatalog`; syncs discovery count, active world/URI scope, clues, and `reducedFx`.
5. **`AudioProvider`** — Owns gesture-gated `AudioEngine` + `AudioEventAdapter`; unlocks safely on first trusted `pointerdown`/`keydown` and plays discovery chimes and anomaly cues.
6. **`RouteProvider`** — Hash-synced protocol router resolving `glitch://internet` (`root`) and `glitch://gateway` (`gateway`).
7. **`DesktopBridgeProvider`** (scoped inside [DesktopPage.tsx](file:///d:/Project%2069/glitch-internet/src/pages/DesktopPage.tsx)) — Bridges Terminal/Notes/Journal/Apps with WindowManager & active Ghost Browser controls without polluting global root providers.

### Client Persistence Keys (`glitch://` namespace via `storage.ts`)
| Key | Module | Purpose |
| :--- | :--- | :--- |
| `glitch://fx-mode` | `effectsPreference.tsx` | User visual effects mode (`auto` \| `full` \| `reduced`) |
| `glitch://discovery:snapshot` | `discoveryEngineImpl.ts` | Visited URIs and discovery timestamps |
| `glitch://mystery:progression:v1` | `ProgressionEngine.ts` | Unlocked narrative clues (`clueId -> timestamp`) |
| `glitch://events:state:v1` | `randomEventEngineImpl.ts` | Anomaly cooldown timestamps & completed one-shots |
| `glitch://audio:prefs:v1` | `AudioEngine.ts` | Master/Ambient/Effects/World volumes, mute, ambient toggle |
| `glitch://browser:bookmarks` | `BrowserBookmarks.ts` | User & default Ghost Browser bookmarks |
| `glitch://browser:bookmarks:init` | `BrowserBookmarks.ts` | Seed initialization marker |
| `glitch://browser:history` | `BrowserHistory.ts` | Browsing history (capped at `60` entries) |
| `glitch://terminal:history` | `CommandHistory.ts` | Persisted shell command history (capped at `100` entries) |

### Core Engines & Contracts
- **Windowing (`WindowManager` / `WindowShell`):** Zero-React-rerender DOM transform dragging/resizing during pointer moves, committing clamped bounds (`TOP_BAR_RESERVE_PX = 42`, `DOCK_RESERVE_PX = 64`) on pointer release.
- **Internal Routing (`protocol.ts` / `routes.ts`):** Purely client-side URI parsing for `glitch://`, `void://`, `lost://`, `archive://`, `dream://`, `error://`, `signal://`. Unknown/external schemes (`http:`, `https:`) resolve to `unknown-protocol` (`PROTOCOL REFUSED`) and are never sent to the network.
- **Event & Anomaly System (`EventEngine` / `RandomEventEngine`):** Priority/weight/cooldown scheduler supporting `scheduled`, `random`, `discovery`, `location`, `chain`, and `secret` triggers across 22 catalog entries in [AnomalyCatalog.ts](file:///d:/Project%2069/glitch-internet/src/events/AnomalyCatalog.ts).
- **Procedural Audio (`AudioEngine`):** Native Web Audio API graph (`ambientBus` + `sfxBus` -> `DynamicsCompressorNode` -> `masterGain` capped at `0.75`). Zero external audio files. Features 11 world presets, 14 cooldown-gated SFX, and a single reusable `SIGNAL://` carrier oscillator.
- **GLITCH LAB (`GlitchEffectEngine` / `EffectPipeline`):** 16 real-time effects (RGB separation, chromatic aberration, horizontal tear, vertical displacement, pixelation, digital noise, scanlines, wave distortion, color inversion, contrast corruption, glitch blocks, pixel sorting, CRT curvature, digital rain, text corruption, signal interference), 4 interactive brush modes (`smear`, `chromatic`, `corrupt`, `eraser`), 8 presets, WebGL ping-pong FBO rendering with automatic Canvas 2D fallback, and PNG export.
- **Transitions & Performance Safeguards:** All rAF loops (`AtmosphereCanvas`, `CustomCursor`, `VoidWebGLCanvas`, `DreamWebGLCanvas`, `SignalWorld`, `LabPreview`) pause/cancel when `document.hidden`, offscreen (`IntersectionObserver`), settled, or in reduced-FX mode. All WebGL components dispose geometries, materials, textures, render targets, and renderers cleanly on unmount.

### External APIs & Native Browser Integrations
- **External Network / REST / GraphQL APIs:** **None.** Zero backend calls; local image uploads read strictly through client-side `FileReader` / `ObjectURL` inside `ImageSourceManager`.
- **Browser Web APIs Used:**
  - `WebGL` / `WebGL2` (via Three.js `WebGLRenderer`, with graceful CSS/Canvas 2D fallbacks)
  - `CanvasRenderingContext2D` (`AtmosphereCanvas`, `SignalWorld`, `LabPreview`, `canvasEffects`)
  - `Web Audio API` (`AudioContext`, `OscillatorNode`, `GainNode`, `BiquadFilterNode`, `DynamicsCompressorNode`, `AudioBufferSourceNode`)
  - `window.localStorage` & `window.location.hash`
  - `ResizeObserver`, `IntersectionObserver`, `document.visibilityState`, `matchMedia`, and `Fullscreen API`

### Architectural Rules for Future Development
1. **Keep Node Check Suites Self-Contained:** Modules imported by `src/**/*.check.ts` are executed directly with `node --experimental-strip-types` and **must use explicit relative `.ts` imports** (never `@/` path aliases or JSX/CSS imports).
2. **Respect Engine & Provider Boundaries:** Extend `DiscoveryEngine`, `NarrativeEngine`, `EventEngine`, `RandomEventEngine`, `AudioEngine`, and `WindowManager` rather than creating parallel state stores. Wrap any new persistent user state with `commitOptimistic` from [optimisticState.ts](file:///d:/Project%2069/glitch-internet/src/utils/optimisticState.ts).
3. **Zero Idle Loops or Unbounded GPU Allocations:** New Canvas/WebGL views must cap DPR (`Math.min(window.devicePixelRatio || 1, 2)`), pause on `visibilitychange` + `IntersectionObserver`, throttle pointer-driven React state updates, and dispose GPU resources on unmount.
4. **Always Verify:** Run `npm run check` (all 10 suites), `npm run typecheck`, and `npm run build` after changes.

