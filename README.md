# GLITCH://INTERNET

A client-side experimental desktop and fictional protocol browser built around an abandoned alternate internet.

Live demo: https://glitchynet.ccrk007.workers.dev

## Screenshots

### Landing gateway
![GLITCH://INTERNET landing page](https://raw.githubusercontent.com/intern-2025-afk/glitch-internet/assets/landing.png)

### Desktop and system monitor
![GLITCH://INTERNET desktop environment](https://raw.githubusercontent.com/intern-2025-afk/glitch-internet/assets/desktop.png)

### Fictional world (`void://`)
![VOID protocol world inside Ghost Browser](https://raw.githubusercontent.com/intern-2025-afk/glitch-internet/assets/void-world.png)

## Features

- Corrupted desktop environment with draggable, resizable windows, dock controls, and four utilities (`FILE_SYSTEM.SYS`, `SYS_MONITOR.BIN`, `CONN_LOG.DAT`, `RECOVERED_NOTES.TXT`).
- Client-side browser (`GHOST BROWSER // 0.9`) with tabs, bookmarks, history, and six fictional protocol sites (`void://`, `lost://`, `archive://`, `dream://`, `error://`, `signal://`).
- Lazy-loaded Three.js WebGL scenes for `void://` and `dream://` with Canvas 2D wireframe fallbacks when WebGL is disabled.
- Real-time distortion lab (`glitch://lab`), command shell (`glitch://terminal`), and clue schematic journal (`glitch://journal`).
- Procedural Web Audio ambience and sound effects, 22 cataloged anomaly events, `localStorage` state, and `prefers-reduced-motion` support.

## Tech Stack

React 19, TypeScript, Vite 6, Three.js, GSAP, Canvas 2D, Web Audio API, and `localStorage`.

## Setup and Commands

Requires Node.js v22 or newer and npm.

```bash
git clone https://github.com/intern-2025-afk/glitch-internet.git
cd glitch-internet
npm install
npm run dev
```

Verification and build commands:

```bash
npm run check
npm run typecheck
npm run build
```

## Why I built this

I built this to learn how to make interactive 3D experiences in the browser. A glitchy internet was a fun excuse to experiment with things I hadn't tried before. The hardest part was keeping the code and theme consistent, and I used the free Ponytail skill from GitHub to help.

## License

Licensed under the [MIT License](LICENSE).
