# GLITCH://INTERNET

> *"THE INTERNET IS NOT SUPPOSED TO LOOK LIKE THIS."*

**GLITCH://INTERNET** is a purely client-side, experimental fictional internet and abandoned-protocol environment built with React, TypeScript, Vite, Three.js, GSAP, Canvas 2D, and procedural Web Audio synthesis.

Visitors enter through an unmapped landing gateway (`glitch://internet`), step into a damaged operating-system desktop (`glitch://gateway`), and explore interconnected worlds, tools, corrupted records, signals, and an overarching three-layer mystery (`Project Meridien`) that operates completely offline in the browser with no backend, database, or external APIs.

---

## Concept & Features

- **Abandoned Protocol Gateway (`glitch://internet`)**: Full-viewport near-black landing experience with chromatic aberration, mouse-reactive Canvas 2D atmospheric particles, sparse coordinate registration traces, hardware audio controls, FX intensity toggle, and GSAP transition choreography.
- **Corrupted Desktop & WindowManager (`glitch://gateway`)**: Draggable, 8-edge resizable windows with zero-rerender drag physics, z-index stacking, minimize/maximize/restore, desktop icons, right-click context menus, bottom dock with live `WindowManager` active/running/minimized rail indicators, and built-in desktop utilities:
  - `FILE_SYSTEM.SYS` — fictional mounts, recovered fragments, and unreadable sectors
  - `SYS_MONITOR.BIN` — clearly labeled fictional protocol telemetry with SVG `RadialGauge` dials and live drift waveform
  - `CONN_LOG.DAT` — dynamic inbound anomaly and handshake stream
  - `RECOVERED_NOTES.TXT` — operator notes pointing toward hidden destinations
- **GHOST BROWSER // 0.9**: Client-side custom protocol browser with multi-tab independent history, debounced address-bar autocomplete, persisted bookmarks and history, `UplinkLoader` stepped telemetry chrome, and `DitherHoldButton` press-and-hold safeguard on irreversible history wiping.
- **Six Fictional Worlds**:
  - `void://` — Lazy-loaded Three.js spatial void with floating wireframe polyhedra, custom GLSL horizon shader, Canvas 2D wireframe fallback when WebGL is unavailable, interactive coordinate nodes, hidden sectors, and brief Signal-Drop telemetry ticks on anomaly events.
  - `lost://` — 22-entry delisted DNS directory with debounced search, status/discovery sorting, inline match traces, and unexpected protocol redirects.
  - `archive://` — Classified and redacted documents behind CRT monitor-glass framing, search match tracing, and 3 verifiable decryption puzzles.
  - `dream://` — Three.js layered architectural dream state and shader backdrop (with Canvas 2D architectural wireframe fallback), clickable anomalies, and hidden dream passages.
  - `error://` — Multi-theme fault cascade (`red`, `amber`, `phosphor`, `panic`) featuring CRT noise-tear framing, interactive recovery attempts, hidden stack jumps, and a short GSAP Glitch Fall title reveal.
  - `signal://` — Sub-surface carrier frequency receiver (`0.00–99.99 MHz`) with Canvas 2D oscilloscope, synchronized Web Audio carrier oscillator, compact radial carrier meter, live MHz readout coupling, rectangular calibrated tuning slider, hardware step/preset keycaps, and enciphered broadcasts.
- **GLITCH LAB (`glitch://lab`)**: Dual WebGL/Canvas 2D real-time visual corruption pipeline featuring 16 layered effects, distortion brush (`smear`, `chromatic`, `corrupt`, `eraser`), 8 presets, local image upload (client-only), PNG export, calibrated range sliders, and dithered press-and-hold pipeline reset.
- **TERMINAL (`glitch://terminal`)**: Command registry shell wired to real router, browser, discovery, lab, and narrative engines—complete with history navigation, debounced autocomplete, mobile hardware keycaps (`ESC`, `TAB`, `^C`, `^L`, `↑`, `↓`, `ENTER`), secret commands, and interactive puzzles.
- **Discovery Journal & Central Mystery (`glitch://journal`)**: 15-clue narrative graph across 3 layers plus optional branches, cross-world prerequisites and unlocks, debounced clue filtering, interactive forensic Clue Relationship Schematic, and an accessible `EDGE MATRIX` view.
- **Dynamic Event & Procedural Web Audio Engines**: 22 cataloged anomalies (signal, system, world, narrative, and secret triggers with cooldowns and expiration) and gesture-gated native Web Audio ambience + 14 procedural sound generators.
- **Accessibility & Reduced Motion**: Keyboard navigation, visible focus states, ARIA live regions/meters, automatic `prefers-reduced-motion` detection, manual FX calm mode (`data-fx-mode="reduced"`), non-WebGL Canvas 2D fallbacks, and zero backend dependencies.

---

## Technology Stack

- **Framework & UI:** React 19 (`^19.0.0`), TypeScript (`^5.7.2`)
- **Build Tooling:** Vite 6 (`^6.0.0`), `@vitejs/plugin-react`
- **3D & Shaders:** Three.js (`^0.188.0`, lazy-loaded), custom GLSL ES shaders
- **Motion:** GSAP (`^3.15.1`) with `gsap.context()` / `gsap.matchMedia()` cleanup
- **2D Graphics & Sound:** Native HTML5 Canvas 2D & native Web Audio API (no external audio assets)
- **Persistence:** Client-side `localStorage` via namespaced storage adapter (`glitch://`)
- **Testing:** Node.js native TypeScript assertion suites (`node --experimental-strip-types`)

---

## Screenshots

> Add captured screenshots in this section once media files are committed or linked.

| Surface | Preview |
|---|---|
| Landing Gateway (`glitch://internet`) | `[Placeholder: screenshot of GLITCH://INTERNET landing gateway]` |
| Corrupted Desktop (`glitch://gateway`) | `[Placeholder: screenshot of Desktop OS with WindowManager & Dock]` |
| Fictional Worlds (`void://`, `signal://`, `archive://`) | `[Placeholder: screenshot collage of GHOST BROWSER worlds]` |
| GLITCH LAB, Terminal & Discovery Journal | `[Placeholder: screenshot of Lab pipeline, Terminal, and Clue Schematic]` |

---

## Installation

Prerequisites: **Node.js v22+** (required for `--experimental-strip-types` test execution) and **npm**.

```bash
git clone https://github.com/<your-username>/glitch-internet.git
cd glitch-internet
npm install
```

---

## Local Development

Start the Vite development server:

```bash
npm run dev
```

Then open the local URL printed by Vite (typically `http://localhost:5173`).

---

## Build & Verification Commands

Run all 10 standalone assertion suites (`protocol`, `windowManager`, `browserEngine`, `worlds`, `glitchLab`, `terminal`, `narrative`, `events`, `audio`, `ux`):

```bash
npm run check
```

Run strict TypeScript type-checking:

```bash
npm run typecheck
```

Create a production bundle in `dist/`:

```bash
npm run build
```

Preview the built production bundle locally:

```bash
npm run preview
```

---

## Project Structure

```text
glitch-internet/
├── .agents/                    # Project Agent Skills configuration
├── index.html                  # Application HTML shell
├── package.json                # Dependencies and npm scripts
├── package-lock.json           # Locked npm dependency graph
├── skills-lock.json            # Installed skill lockfile
├── tsconfig.json               # Strict TypeScript compiler configuration
├── vite.config.ts              # Vite configuration & vendor chunk splitting
├── brain.md                    # Architectural blueprint
├── THREEUI_COMPLETE_DESIGN_AUDIT.md
└── src/
    ├── app/                    # Application shell and root provider tree
    ├── apps/                   # Desktop apps (FileSystem, SystemMonitor, ConnectionLog, Notes)
    ├── audio/                  # Procedural Web Audio engine, presets & event adapter
    ├── browser/                # Ghost Browser 0.9 tabs, history, bookmarks, address bar
    ├── components/             # Shared UI & hardware primitives (RadialGauge, DitherHoldButton, etc.)
    ├── engines/                # WindowManager, DiscoveryEngine, EventEngine, Storage, Transitions
    ├── events/                 # Dynamic anomaly catalog (22 event definitions)
    ├── journal/                # Discovery Journal & interactive Clue Relationship Schematic
    ├── lab/                    # Glitch Lab shader/Canvas 2D effect pipeline & distortion brush
    ├── mystery/                # Unified ClueRegistry, UnlockRegistry, Narrative/Progression engines
    ├── pages/                  # Homepage & Desktop Environment views
    ├── router/                 # Custom protocol URI parser & hash router
    ├── state/                  # React context providers for engines & preferences
    ├── styles/                 # Design tokens, global styles & hardware primitives
    ├── terminal/               # Terminal command engine, parser, autocomplete, secrets & puzzles
    ├── tokens/                 # Typed TypeScript design-token constants
    ├── utils/                  # Debounced search, search trace, 2D wireframes, responsive helpers
    └── worlds/                 # VOID, LOST, ARCHIVE, DREAM, ERROR, SIGNAL & GLITCH LAB views
```

---

## Credits & License

- Built as an experimental client-side interactive web project (`GLITCH://INTERNET`).
- Architecture and implementation reference documents (`brain.md`, `THREEUI_COMPLETE_DESIGN_AUDIT.md`) and `.agents/` skill definitions are preserved inside the repository.

### License

This repository **currently has no explicit open-source license** selected. All rights remain with the project author unless a `LICENSE` file is added explicitly.

