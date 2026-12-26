import type { DesktopAppId } from '../apps/registry.ts';
import { BROWSER_INDEXED_ROUTES, resolveBrowserRoute } from '../router/routes.ts';
import { ARCHIVE_DOCUMENTS } from '../worlds/archive/archiveData.ts';
import { LOST_DIRECTORY } from '../worlds/lost/lostDirectory.ts';
import { SIGNAL_TRANSMISSIONS } from '../worlds/signal/signalData.ts';
import type { CommandDefinition } from './CommandContext.ts';
import type { SecretCommandRegistry } from './SecretCommandRegistry.ts';

const OPEN_TARGETS: Record<string, { kind: 'browser' | 'app'; target: string }> = {
  void: { kind: 'browser', target: 'void://' },
  lost: { kind: 'browser', target: 'lost://' },
  archive: { kind: 'browser', target: 'archive://' },
  dream: { kind: 'browser', target: 'dream://' },
  error: { kind: 'browser', target: 'error://' },
  signal: { kind: 'browser', target: 'signal://' },
  lab: { kind: 'browser', target: 'glitch://lab' },
  home: { kind: 'browser', target: 'glitch://home' },
  terminal: { kind: 'browser', target: 'glitch://terminal' },
  journal: { kind: 'browser', target: 'glitch://journal' },
  browser: { kind: 'app', target: 'browser' },
  filesystem: { kind: 'app', target: 'filesystem' },
  fs: { kind: 'app', target: 'filesystem' },
  monitor: { kind: 'app', target: 'monitor' },
  netlog: { kind: 'app', target: 'netlog' },
  notes: { kind: 'app', target: 'notes' },
};

function sleepAbortable(ms: number, signal: AbortSignal): Promise<boolean> {
  if (ms <= 0 || signal.aborted) return Promise.resolve(!signal.aborted);
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function rot13(input: string): string {
  return input.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
  });
}

function decodeHexString(hex: string): string {
  const bytes = hex.trim().split(/\s+/).filter(Boolean);
  if (bytes.length === 0 || bytes.some((b) => !/^[0-9a-fA-F]{2}$/.test(b))) {
    return '';
  }
  return bytes.map((b) => String.fromCharCode(parseInt(b, 16))).join('');
}

export interface CommandRegistry {
  register(def: CommandDefinition): void;
  get(name: string): CommandDefinition | undefined;
  listVisible(): readonly CommandDefinition[];
  listAll(): readonly CommandDefinition[];
}

export function createCommandRegistry(secrets: SecretCommandRegistry): CommandRegistry {
  const commands = new Map<string, CommandDefinition>();
  const aliases = new Map<string, string>();

  const register = (def: CommandDefinition) => {
    const key = def.name.toLowerCase();
    commands.set(key, def);
    def.aliases?.forEach((a) => aliases.set(a.toLowerCase(), key));
  };

  const builtin: CommandDefinition[] = [
    // SYSTEM
    {
      name: 'help',
      aliases: ['?'],
      category: 'SYSTEM',
      description: 'List visible terminal commands or inspect command usage.',
      usage: 'help [command]',
      suggestArgs: (_p, ctx) => ctx.listVisibleCommands().map((c) => c.name),
      execute(args, ctx) {
        if (args[0]) {
          const target = commands.get(args[0].toLowerCase());
          if (!target || target.hidden) {
            ctx.print({ kind: 'warn', text: `No help entry for "${args[0]}".` });
            return;
          }
          ctx.print({ kind: 'phosphor', text: `${target.name.toUpperCase()} — ${target.description}` });
          ctx.print({ kind: 'info', text: `USAGE: ${target.usage}` });
          return;
        }
        const groups = new Map<string, CommandDefinition[]>();
        for (const cmd of ctx.listVisibleCommands()) {
          const list = groups.get(cmd.category) ?? [];
          list.push(cmd);
          groups.set(cmd.category, list);
        }
        ctx.print({ kind: 'phosphor', text: 'GLITCH://TERMINAL — AVAILABLE COMMANDS (TYPE `help <cmd>` FOR DETAILS)' });
        for (const [cat, list] of groups.entries()) {
          ctx.print({ kind: 'info', text: `[${cat}] ${list.map((c) => c.name).join(', ')}` });
        }
      },
    },
    {
      name: 'clear',
      aliases: ['cls'],
      category: 'SYSTEM',
      description: 'Clear terminal output buffer.',
      usage: 'clear',
      execute(_args, ctx) {
        ctx.clear();
      },
    },
    {
      name: 'whoami',
      category: 'SYSTEM',
      description: 'Display current local operator identity.',
      usage: 'whoami',
      execute(_args, ctx) {
        const solved = ctx.puzzles.getSolvedIds().length;
        ctx.print({
          kind: 'phosphor',
          text: `operator@unverified-local (clearance: TIER-${solved} // session: client-only)`,
        });
      },
    },
    {
      name: 'version',
      category: 'SYSTEM',
      description: 'Show protocol and shell build identifiers.',
      usage: 'version',
      execute(_args, ctx) {
        ctx.print({
          kind: 'info',
          text: 'GLITCH://TERMINAL v0.9.4-ARC // GHOST_ROUTER v0.9 // CLIENT-LOCAL',
        });
      },
    },
    {
      name: 'status',
      category: 'SYSTEM',
      description: 'Report live protocol, visual FX, puzzle, and discovery state.',
      usage: 'status',
      execute(_args, ctx) {
        const snap = ctx.discovery.getSnapshot();
        const solved = ctx.puzzles.getSolvedIds().length;
        ctx.print({ kind: 'phosphor', text: `ROUTE: ${ctx.system.currentUri}` });
        ctx.print({
          kind: 'info',
          text: `VISITED: ${snap.visitedUris.length} | DISCOVERIES: ${snap.records.length} | PUZZLES: ${solved}/3 | MYSTERY: L${ctx.system.mysteryLayer ?? 1}/3 | FX: ${ctx.system.reducedFx ? 'REDUCED' : 'FULL'}`,
        });
      },
    },
    {
      name: 'uptime',
      category: 'SYSTEM',
      description: 'Show active client session duration.',
      usage: 'uptime',
      execute(_args, ctx) {
        const sec = Math.max(0, Math.floor((Date.now() - ctx.system.bootTimeMs) / 1000));
        const mins = Math.floor(sec / 60);
        const rem = sec % 60;
        ctx.print({ kind: 'info', text: `SESSION UPTIME: ${mins}m ${rem}s (clock drift: -912ms)` });
      },
    },
    {
      name: 'history',
      category: 'SYSTEM',
      description: 'Display or search persisted command history.',
      usage: 'history [filter]',
      execute(args, ctx) {
        const q = args.join(' ').trim().toLowerCase();
        const list = ctx.getHistory().filter((item) => !q || item.toLowerCase().includes(q));
        if (list.length === 0) {
          ctx.print({ kind: 'info', text: 'History buffer empty.' });
          return;
        }
        list.slice(-15).forEach((entry, idx) => {
          ctx.print({ kind: 'info', text: `${String(idx + 1).padStart(2, '0')}  ${entry}` });
        });
      },
    },
    {
      name: 'date',
      category: 'SYSTEM',
      description: 'Display local timestamp alongside frozen 1997 reference.',
      usage: 'date',
      execute(_args, ctx) {
        ctx.print({ kind: 'info', text: `LOCAL: ${new Date().toISOString()}` });
        ctx.print({ kind: 'warn', text: 'CARRIER_REF: 1997-11-04T03:14:09Z [DESYNC]' });
      },
    },

    // NAVIGATION
    {
      name: 'open',
      category: 'NAVIGATION',
      description: 'Open a fictional world, protocol URI, or desktop application.',
      usage: 'open <void|lost|archive|dream|error|signal|lab|browser|uri>',
      suggestArgs: (_p, ctx) => [
        ...Object.keys(OPEN_TARGETS),
        ...ctx.discovery.getSnapshot().records.map((r) => r.uri),
      ],
      execute(args, ctx) {
        const raw = args[0]?.trim();
        if (!raw) {
          ctx.print({ kind: 'error', text: 'Usage: open <target> (e.g. open archive, open lab, open void://)' });
          return;
        }
        const mapped = OPEN_TARGETS[raw.toLowerCase()];
        if (mapped) {
          if (mapped.kind === 'app') {
            ctx.system.openApp(mapped.target as DesktopAppId);
            ctx.print({ kind: 'phosphor', text: `LAUNCHED DESKTOP MODULE: ${mapped.target.toUpperCase()}` });
            return;
          }
          ctx.system.navigateBrowser(mapped.target);
          ctx.print({ kind: 'phosphor', text: `NAVIGATED BROWSER -> ${mapped.target}`, linkUri: mapped.target });
          return;
        }
        const resolved = resolveBrowserRoute(raw);
        if (resolved.status === 'unknown-protocol' || resolved.status === 'invalid') {
          ctx.print({ kind: 'error', text: `REFUSED: ${resolved.title}` });
          return;
        }
        ctx.system.navigateBrowser(resolved.uri.normalized);
        ctx.print({ kind: 'phosphor', text: `NAVIGATED BROWSER -> ${resolved.uri.normalized}`, linkUri: resolved.uri.normalized });
      },
    },
    {
      name: 'home',
      category: 'NAVIGATION',
      description: 'Return Ghost Browser to glitch://home.',
      usage: 'home',
      execute(_args, ctx) {
        ctx.system.browserHome();
        ctx.print({ kind: 'phosphor', text: 'NAVIGATED -> glitch://home', linkUri: 'glitch://home' });
      },
    },
    {
      name: 'back',
      category: 'NAVIGATION',
      description: 'Step back in the active browser tab history.',
      usage: 'back',
      execute(_args, ctx) {
        const moved = ctx.system.browserBack();
        ctx.print({
          kind: moved ? 'phosphor' : 'warn',
          text: moved ? 'Stepped back in active browser tab.' : 'Already at earliest entry in active tab.',
        });
      },
    },

    // DISCOVERY
    {
      name: 'scan',
      category: 'DISCOVERY',
      description: 'Sweep sub-surface nodes for anomalies and undiscovered routes (cancellable).',
      usage: 'scan [sector]',
      cancellable: true,
      async execute(args, ctx) {
        const sector = args[0] ?? 'all';
        ctx.print({ kind: 'info', text: `Scanning carrier bands (${sector})... [Ctrl+C to abort]` });
        const ok1 = await sleepAbortable(320, ctx.signal);
        if (!ok1) return;

        const snap = ctx.discovery.getSnapshot();
        const unvisited = BROWSER_INDEXED_ROUTES.filter(
          (r) => !snap.visitedUris.includes(r.uri) && !r.hidden,
        );
        ctx.print({
          kind: 'phosphor',
          text: `SCAN COMPLETE: ${snap.records.length} discoveries recorded | ${unvisited.length} primary carriers unvisited.`,
        });
        if (unvisited.length > 0) {
          ctx.print({ kind: 'info', text: `UNVISITED: ${unvisited.map((u) => u.uri).join(', ')}` });
        }
        ctx.print({
          kind: 'warn',
          text: 'ANOMALY DETECTED: Carrier 03.14 MHz pulsing on port 00 (`listen 03.14` to lock).',
        });
      },
    },
    {
      name: 'discover',
      category: 'DISCOVERY',
      description: 'Inspect or register a discovered coordinate.',
      usage: 'discover [uri]',
      execute(args, ctx) {
        const uri = args[0];
        if (!uri) {
          ctx.print({ kind: 'info', text: 'Usage: discover <uri> or run `discoveries` to list all unlocked nodes.' });
          return;
        }
        const resolved = resolveBrowserRoute(uri);
        if (resolved.status !== 'indexed' && resolved.status !== 'unindexed') {
          ctx.print({ kind: 'error', text: `Invalid coordinate: ${uri}` });
          return;
        }
        ctx.discovery.markDiscovered({ id: `term:${resolved.uri.normalized}`, uri: resolved.uri.normalized, depth: 1 });
        ctx.print({ kind: 'phosphor', text: `RECORDED COORDINATE: ${resolved.uri.normalized}`, linkUri: resolved.uri.normalized });
      },
    },
    {
      name: 'discoveries',
      category: 'DISCOVERY',
      description: 'List persistent discoveries stored in DiscoveryEngine.',
      usage: 'discoveries',
      execute(_args, ctx) {
        const { records } = ctx.discovery.getSnapshot();
        if (records.length === 0) {
          ctx.print({ kind: 'info', text: 'No persistent discoveries recorded yet. Explore worlds or run `scan`.' });
          return;
        }
        ctx.print({ kind: 'phosphor', text: `PERSISTENT DISCOVERIES (${records.length}):` });
        records.forEach((rec, i) => {
          ctx.print({ kind: 'info', text: `${i + 1}. [${rec.id}] -> ${rec.uri}`, linkUri: rec.uri });
        });
      },
    },
    {
      name: 'find',
      category: 'DISCOVERY',
      description: 'Search across transmissions, lost domains, and archive entries.',
      usage: 'find <keyword>',
      suggestArgs: () => ['signal', 'port', 'sector', 'mirror', '1997'],
      execute(args, ctx) {
        const q = args.join(' ').trim().toLowerCase();
        if (!q) {
          ctx.print({ kind: 'error', text: 'Usage: find <keyword> (e.g. find signal)' });
          return;
        }
        const sigMatches = SIGNAL_TRANSMISSIONS.filter(
          (t) =>
            t.callsign.toLowerCase().includes(q) ||
            t.classification.toLowerCase().includes(q) ||
            t.decodedFragment.toLowerCase().includes(q) ||
            q === 'signal',
        );
        const lostMatches = LOST_DIRECTORY.filter(
          (l) => l.domain.toLowerCase().includes(q) || l.description.toLowerCase().includes(q),
        );
        const docMatches = ARCHIVE_DOCUMENTS.filter(
          (d) => d.title.toLowerCase().includes(q) || d.body.toLowerCase().includes(q),
        );

        ctx.print({
          kind: 'phosphor',
          text: `FIND "${q}": ${sigMatches.length} signals, ${lostMatches.length} lost hosts, ${docMatches.length} docs.`,
        });
        sigMatches.slice(0, 4).forEach((s) => {
          ctx.print({ kind: 'info', text: `  [SIG] ${s.freqMhz.toFixed(2)} MHz // ${s.callsign}`, linkUri: 'signal://' });
        });
        lostMatches.slice(0, 3).forEach((l) => {
          ctx.print({ kind: 'info', text: `  [LOST] ${l.domain} -> ${l.targetUri}`, linkUri: l.targetUri });
        });
        docMatches.slice(0, 3).forEach((d) => {
          ctx.print({ kind: 'info', text: `  [DOC] ${d.code} ${d.title}`, linkUri: 'archive://' });
        });
      },
    },
    {
      name: 'map',
      category: 'DISCOVERY',
      description: 'Render known protocol carrier topology.',
      usage: 'map',
      execute(_args, ctx) {
        const visited = new Set(ctx.discovery.getSnapshot().visitedUris);
        ctx.print({ kind: 'phosphor', text: 'GLITCH:// PROTOCOL TOPOLOGY' });
        BROWSER_INDEXED_ROUTES.filter((r) => !r.hidden).forEach((r) => {
          const mark = visited.has(r.uri) ? '[VISITED]' : '[UNVISITED]';
          ctx.print({ kind: 'info', text: `  ├── ${r.uri.padEnd(18, ' ')} ${mark}`, linkUri: r.uri });
        });
      },
    },
    {
      name: 'inspect',
      category: 'DISCOVERY',
      description: 'Inspect metadata for a protocol route or document code.',
      usage: 'inspect <uri|docCode>',
      suggestArgs: () => ['void://', 'archive://', 'signal://', 'CLASS-01', 'ENC-01'],
      execute(args, ctx) {
        const target = args[0]?.trim();
        if (!target) {
          ctx.print({ kind: 'error', text: 'Usage: inspect <uri|docCode>' });
          return;
        }
        const doc = ARCHIVE_DOCUMENTS.find((d) => d.code.toLowerCase() === target.toLowerCase());
        if (doc) {
          ctx.print({ kind: 'phosphor', text: `${doc.code} :: ${doc.title} [${doc.category}]` });
          ctx.print({ kind: 'info', text: `DATE: ${doc.date} | SECTOR: ${doc.sector} | INTEGRITY: ${doc.integrity}` });
          return;
        }
        const res = resolveBrowserRoute(target);
        ctx.print({ kind: 'phosphor', text: `URI: ${res.uri.normalized} | STATUS: ${res.status.toUpperCase()}` });
        ctx.print({ kind: 'info', text: res.summary });
      },
    },

    // CORRUPTION
    {
      name: 'glitch',
      category: 'CORRUPTION',
      description: 'Trigger visual burst or set global FX mode (full|reduced|toggle).',
      usage: 'glitch [full|reduced|toggle]',
      suggestArgs: () => ['full', 'reduced', 'toggle'],
      execute(args, ctx) {
        const mode = args[0]?.toLowerCase();
        if (mode === 'full') {
          ctx.system.setReducedFx(false);
          ctx.system.triggerVisualBurst(0.8);
          ctx.print({ kind: 'phosphor', text: 'VISUAL FX SET TO FULL.' });
          return;
        }
        if (mode === 'reduced') {
          ctx.system.setReducedFx(true);
          ctx.print({ kind: 'info', text: 'VISUAL FX SET TO REDUCED.' });
          return;
        }
        if (mode === 'toggle') {
          const next = ctx.system.toggleReducedFx();
          ctx.print({ kind: 'info', text: `VISUAL FX TOGGLED -> ${next ? 'REDUCED' : 'FULL'}.` });
          return;
        }
        ctx.system.triggerVisualBurst(0.95);
        ctx.print({ kind: 'corrupt', text: 'SIGNAL TEAR DISPATCHED ACROSS ACTIVE CANVAS.' });
      },
    },
    {
      name: 'distort',
      category: 'CORRUPTION',
      description: 'Open GLITCH://LAB or emit a distortion pulse.',
      usage: 'distort [open]',
      suggestArgs: () => ['open'],
      execute(args, ctx) {
        ctx.system.triggerVisualBurst(0.85);
        if (args[0]?.toLowerCase() === 'open') {
          ctx.system.navigateBrowser('glitch://lab');
          ctx.print({ kind: 'phosphor', text: 'OPENING GLITCH://LAB WORKSTATION', linkUri: 'glitch://lab' });
          return;
        }
        ctx.print({ kind: 'corrupt', text: 'DISTORTION PULSE APPLIED. Run `distort open` to launch glitch://lab.', linkUri: 'glitch://lab' });
      },
    },
    {
      name: 'repair',
      category: 'CORRUPTION',
      description: 'Stabilize visual effects to calm mode and verify route integrity.',
      usage: 'repair',
      execute(_args, ctx) {
        ctx.system.setReducedFx(true);
        ctx.print({ kind: 'phosphor', text: 'CALIBRATION STABILIZED: Visual FX switched to REDUCED mode.' });
      },
    },
    {
      name: 'corrupt',
      category: 'CORRUPTION',
      description: 'Corrupt provided text using sector glyph substitution.',
      usage: 'corrupt "<text>"',
      execute(args, ctx) {
        const input = args.join(' ').trim() || 'THE INDEX REMEMBERS';
        const glyphs = ['█', '▓', '░', '#', '§', '/'];
        const out = input
          .split('')
          .map((c, i) => (c !== ' ' && i % 4 === 1 ? glyphs[(i * 7) % glyphs.length]! : c))
          .join('');
        ctx.system.triggerVisualBurst(0.5);
        ctx.print({ kind: 'corrupt', text: out });
      },
    },
    {
      name: 'reality',
      category: 'CORRUPTION',
      description: 'Trigger a controlled full-system anomaly pulse and shift visual FX.',
      usage: 'reality',
      execute(_args, ctx) {
        ctx.system.setReducedFx(false);
        ctx.system.triggerVisualBurst(1);
        ctx.print({ kind: 'corrupt', text: 'REALITY INTEGRITY CHECK: FAILED. THE INTERNET IS NOT SUPPOSED TO LOOK LIKE THIS.' });
      },
    },

    // ARCHIVE
    {
      name: 'decrypt',
      category: 'ARCHIVE',
      description: 'Validate cipher answers or decrypt ROT-13 strings against ARCHIVE puzzles.',
      usage: 'decrypt <ciphertext|answer>',
      suggestArgs: () => ['CBEG_00_RPUB', 'PORT_00_ECHO', 'GLITCH'],
      execute(args, ctx) {
        const val = args.join(' ').trim();
        if (!val) {
          ctx.print({ kind: 'error', text: 'Usage: decrypt <ciphertext_or_solution>' });
          return;
        }
        const rot = rot13(val);
        ctx.print({ kind: 'info', text: `ROT-13 OUTPUT: ${rot}` });
        const check = ctx.puzzles.attemptCipherDecode(val, ctx.discovery);
        if (check.solved) {
          ctx.print({ kind: 'phosphor', text: check.message, linkUri: check.unlockUri });
        }
      },
    },
    {
      name: 'decode',
      category: 'ARCHIVE',
      description: 'Decode hex or rot13 payloads and verify puzzle solutions.',
      usage: 'decode <hex|rot13> "<payload>"',
      suggestArgs: () => ['hex', 'rot13'],
      execute(args, ctx) {
        const mode = args[0]?.toLowerCase();
        const payload = args.slice(1).join(' ').trim();
        if (!mode || !payload) {
          ctx.print({ kind: 'error', text: 'Usage: decode <hex|rot13> "<payload>"' });
          return;
        }
        if (mode === 'rot13') {
          const out = rot13(payload);
          ctx.print({ kind: 'phosphor', text: `DECODED (ROT-13): ${out}` });
          const check = ctx.puzzles.attemptCipherDecode(out, ctx.discovery);
          if (check.solved) ctx.print({ kind: 'phosphor', text: check.message, linkUri: check.unlockUri });
          return;
        }
        if (mode === 'hex') {
          const out = decodeHexString(payload);
          if (!out) {
            ctx.print({ kind: 'error', text: 'Invalid hex byte sequence (expected space-separated 2-digit bytes).' });
            return;
          }
          ctx.print({ kind: 'phosphor', text: `DECODED (ASCII): ${out}` });
          const check = ctx.puzzles.attemptCipherDecode(out, ctx.discovery);
          if (check.solved) ctx.print({ kind: 'phosphor', text: check.message, linkUri: check.unlockUri });
          return;
        }
        ctx.print({ kind: 'error', text: `Unsupported decoder "${mode}". Use hex or rot13.` });
      },
    },
    {
      name: 'read',
      category: 'ARCHIVE',
      description: 'Read a recovered document from ARCHIVE:// by document code.',
      usage: 'read <docCode>',
      suggestArgs: () => ARCHIVE_DOCUMENTS.map((d) => d.code),
      execute(args, ctx) {
        const code = args[0]?.trim().toLowerCase();
        if (!code) {
          ctx.print({ kind: 'error', text: 'Usage: read <docCode> (e.g. read ENC-01)' });
          return;
        }
        const doc = ARCHIVE_DOCUMENTS.find((d) => d.code.toLowerCase() === code);
        if (!doc) {
          ctx.print({ kind: 'warn', text: `Document "${args[0]}" not found in ARCHIVE://.` });
          return;
        }
        ctx.print({ kind: 'phosphor', text: `[${doc.code}] ${doc.title} (${doc.date})` });
        doc.body.split('\n').forEach((line) => ctx.print({ kind: 'info', text: line }));
      },
    },
    {
      name: 'search',
      category: 'ARCHIVE',
      description: 'Search ARCHIVE:// documents and LOST:// domains.',
      usage: 'search "<query>"',
      execute(args, ctx) {
        const q = args.join(' ').trim().toLowerCase();
        if (!q) {
          ctx.print({ kind: 'error', text: 'Usage: search "<query>"' });
          return;
        }
        const docs = ARCHIVE_DOCUMENTS.filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            d.body.toLowerCase().includes(q) ||
            d.code.toLowerCase().includes(q),
        );
        const hosts = LOST_DIRECTORY.filter(
          (h) => h.domain.toLowerCase().includes(q) || h.description.toLowerCase().includes(q),
        );
        ctx.print({ kind: 'phosphor', text: `SEARCH "${q}": ${docs.length} archive docs, ${hosts.length} lost entries.` });
        docs.slice(0, 5).forEach((d) => {
          ctx.print({ kind: 'info', text: `  [${d.code}] ${d.title}`, linkUri: 'archive://' });
        });
        hosts.slice(0, 5).forEach((h) => {
          ctx.print({ kind: 'info', text: `  [${h.domain}] -> ${h.targetUri}`, linkUri: h.targetUri });
        });
      },
    },

    // ADVANCED
    {
      name: 'trace',
      category: 'ADVANCED',
      description: 'Trace route hops through the fictional protocol router (cancellable).',
      usage: 'trace <uri>',
      cancellable: true,
      suggestArgs: () => ['void://monolith', 'archive://vault-04', 'signal://port-00', 'dream://deep-sleep'],
      async execute(args, ctx) {
        const target = args[0] ?? 'signal://port-00';
        const resolved = resolveBrowserRoute(target);
        ctx.print({ kind: 'info', text: `Tracing route to ${target}...` });
        if (!(await sleepAbortable(220, ctx.signal))) return;
        ctx.print({ kind: 'info', text: '  1  port-00.local       14ms' });
        if (!(await sleepAbortable(220, ctx.signal))) return;
        ctx.print({ kind: 'info', text: `  2  ${resolved.uri.scheme}://relay       42ms` });
        if (!(await sleepAbortable(180, ctx.signal))) return;
        ctx.print({
          kind: resolved.status === 'indexed' ? 'phosphor' : 'warn',
          text: `  3  ${resolved.uri.normalized} [${resolved.status.toUpperCase()}]`,
          linkUri: resolved.status === 'indexed' || resolved.status === 'unindexed' ? resolved.uri.normalized : undefined,
        });
      },
    },
    {
      name: 'ping',
      category: 'ADVANCED',
      description: 'Probe a fictional host or protocol URI (cancellable).',
      usage: 'ping <uri>',
      cancellable: true,
      suggestArgs: () => ['void://', 'signal://port-00', 'lost://', 'archive://'],
      async execute(args, ctx) {
        const target = args[0] ?? 'signal://port-00';
        const resolved = resolveBrowserRoute(target);
        ctx.print({ kind: 'info', text: `PING ${resolved.uri.normalized}...` });
        for (let i = 1; i <= 3; i++) {
          if (!(await sleepAbortable(200, ctx.signal))) return;
          const ms = resolved.status === 'indexed' ? 14 + i * 7 : 912;
          ctx.print({
            kind: resolved.status === 'indexed' ? 'phosphor' : 'warn',
            text: `seq=${i} status=${resolved.status} time=${ms}ms`,
          });
        }
      },
    },
    {
      name: 'connect',
      category: 'ADVANCED',
      description: 'Connect Ghost Browser to a target carrier URI.',
      usage: 'connect <uri>',
      suggestArgs: () => BROWSER_INDEXED_ROUTES.filter((r) => !r.hidden).map((r) => r.uri),
      execute(args, ctx) {
        const target = args[0];
        if (!target) {
          ctx.print({ kind: 'error', text: 'Usage: connect <uri>' });
          return;
        }
        const resolved = resolveBrowserRoute(target);
        if (resolved.status === 'unknown-protocol' || resolved.status === 'invalid') {
          ctx.print({ kind: 'error', text: `CONNECTION REFUSED: ${resolved.title}` });
          return;
        }
        ctx.system.navigateBrowser(resolved.uri.normalized);
        ctx.print({ kind: 'phosphor', text: `CONNECTED -> ${resolved.uri.normalized}`, linkUri: resolved.uri.normalized });
      },
    },
    {
      name: 'disconnect',
      category: 'ADVANCED',
      description: 'Drop desktop session and return to origin landing screen.',
      usage: 'disconnect',
      execute(_args, ctx) {
        ctx.print({ kind: 'warn', text: 'SEVERING GATEWAY SOCKET -> glitch://internet' });
        ctx.system.exitToOrigin();
      },
    },
    {
      name: 'sudo',
      category: 'ADVANCED',
      description: 'Attempt privileged carrier override or submit vault key.',
      usage: 'sudo <key|command>',
      execute(args, ctx) {
        const joined = args.join(' ').trim();
        if (!joined) {
          ctx.print({ kind: 'error', text: 'PERMISSION DENIED: Operator lacks root token.' });
          return;
        }
        const vault = ctx.puzzles.attemptLastDoor(joined, ctx.discovery);
        if (vault.solved) {
          ctx.print({ kind: 'phosphor', text: vault.message, linkUri: vault.unlockUri });
          return;
        }
        ctx.print({ kind: 'error', text: `SUDO REJECTED for "${joined}". This incident has been logged.` });
      },
    },
    {
      name: 'root',
      category: 'ADVANCED',
      description: 'Check root elevation status.',
      usage: 'root',
      execute(_args, ctx) {
        const solved = ctx.puzzles.getSolvedIds().length;
        ctx.print({
          kind: solved === 3 ? 'phosphor' : 'warn',
          text:
            solved === 3
              ? 'ELEVATION: ALL 3 TERMINAL PUZZLES SOLVED. Hidden sectors unsealed.'
              : `ELEVATION DENIED (${solved}/3 terminal puzzles solved).`,
        });
      },
    },
    {
      name: 'exit',
      aliases: ['quit'],
      category: 'ADVANCED',
      description: 'Close terminal window or return browser to glitch://home.',
      usage: 'exit',
      execute(_args, ctx) {
        if (ctx.system.closeTerminalWindow) {
          ctx.system.closeTerminalWindow();
          return;
        }
        ctx.system.browserHome();
      },
    },
  ];

  builtin.forEach(register);

  const resolve = (name: string): CommandDefinition | undefined => {
    const key = name.toLowerCase();
    const direct = commands.get(key);
    if (direct) return direct;
    const aliased = aliases.get(key);
    if (aliased) return commands.get(aliased);
    return secrets.get(key);
  };

  return {
    register,
    get: resolve,
    listVisible() {
      return [...commands.values()].filter((c) => !c.hidden);
    },
    listAll() {
      return [...commands.values(), ...secrets.list()];
    },
  };
}
