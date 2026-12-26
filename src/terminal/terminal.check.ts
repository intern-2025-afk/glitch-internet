import { createDiscoveryEngine } from '../engines/discoveryEngineImpl.ts';
import type { ClientStorage } from '../engines/storage.ts';
import { resolveBrowserRoute } from '../router/routes.ts';
import type { TerminalSystemAdapter } from './CommandContext.ts';
import { parseCommandInput } from './CommandParser.ts';
import { createTerminalEngine } from './TerminalEngine.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`terminal.check failed: ${msg}`);
}

function createMemoryStorage(): ClientStorage {
  const map = new Map<string, string>();
  return {
    read<T>(key: string, fallback: T): T {
      const raw = map.get(key);
      return raw === undefined ? fallback : (JSON.parse(raw) as T);
    },
    write<T>(key: string, value: T): boolean {
      map.set(key, JSON.stringify(value));
      return true;
    },
    remove(key: string): void {
      map.delete(key);
    },
  };
}

// 1. Route check
const termRoute = resolveBrowserRoute('glitch://terminal');
assert(termRoute.status === 'indexed' && termRoute.nodeId === 'terminal', 'glitch://terminal indexed');

// 2. Quoted argument parser
const parsedQuoted = parseCommandInput('search "port 00" \'second arg\'');
assert(parsedQuoted.command === 'search', 'parses command');
assert(parsedQuoted.args[0] === 'port 00' && parsedQuoted.args[1] === 'second arg', 'preserves quoted args');
const unclosed = parseCommandInput('corrupt "unclosed');
assert(unclosed.hasUnclosedQuote === true, 'detects unclosed quote');

// 3. Full TerminalEngine + system adapter integration
const storage = createMemoryStorage();
const discovery = createDiscoveryEngine(storage);
discovery.init();

const navLog: string[] = [];
const openedApps: string[] = [];
const state = {
  reducedFx: false,
  burstCount: 0,
  exited: false,
};

const adapter: TerminalSystemAdapter = {
  bootTimeMs: Date.now() - 5000,
  currentUri: 'glitch://terminal',
  get reducedFx() {
    return state.reducedFx;
  },
  navigateBrowser(uri) {
    navLog.push(uri);
  },
  browserBack() {
    navLog.push('__BACK__');
    return true;
  },
  browserHome() {
    navLog.push('glitch://home');
  },
  openApp(appId) {
    openedApps.push(appId);
  },
  exitToOrigin() {
    state.exited = true;
  },
  setReducedFx(v) {
    state.reducedFx = v;
  },
  toggleReducedFx() {
    state.reducedFx = !state.reducedFx;
    return state.reducedFx;
  },
  triggerVisualBurst() {
    state.burstCount += 1;
  },
};

const term = createTerminalEngine({
  discovery,
  getSystem: () => adapter,
  storage,
});

// Verify help excludes secret commands
await term.execute('help');
const helpText = term.getSnapshot().lines.map((l) => l.text).join('\n');
for (const secret of ['wake', 'remember', 'forget', 'knock', 'listen', 'echo', 'mirror', '0000', 'mother', 'lastdoor']) {
  assert(!helpText.includes(secret), `help hides secret command ${secret}`);
}

// Required SYSTEM commands
for (const cmd of ['whoami', 'version', 'status', 'uptime', 'history', 'date']) {
  await term.execute(cmd);
}

// NAVIGATION commands
await term.execute('open void');
await term.execute('open archive');
await term.execute('open lab');
await term.execute('open browser');
await term.execute('home');
await term.execute('back');
assert(navLog.includes('void://') && navLog.includes('archive://') && navLog.includes('glitch://lab'), 'open navigates browser worlds');
assert(openedApps.includes('browser'), 'open browser launches browser app');

// DISCOVERY & ARCHIVE commands
await term.execute('discover void://monolith');
await term.execute('discoveries');
await term.execute('find signal');
await term.execute('map');
await term.execute('inspect ENC-01');
await term.execute('read ENC-01');
await term.execute('search "Port 00"');
await term.execute('decode hex "47 4C 49 54 43 48"');
assert(discovery.hasDiscovered('archive:puzzle-hex'), 'decode hex solves puzzle-hex');

// CORRUPTION commands
await term.execute('glitch reduced');
assert(state.reducedFx === true, 'glitch reduced updates fx state');
await term.execute('reality');
assert(Boolean(!state.reducedFx && state.burstCount > 0), 'reality triggers burst and full fx');
await term.execute('repair');
assert(Boolean(state.reducedFx), 'repair sets reduced fx');
await term.execute('corrupt "signal intact"');

// Invalid command + fuzzy suggestion
await term.execute('halp');
assert(term.getSnapshot().lines.some((l) => l.text.includes('Did you mean `help`')), 'fuzzy suggests help');

// Autocomplete
const ac = term.complete('op');
assert(ac.completedInput === 'open ', 'autocomplete completes open');
const argAc = term.complete('open ar');
assert(argAc.completedInput === 'open archive ', 'context-sensitive arg autocomplete');

// Secret commands & 3 Terminal Puzzles
await term.execute('wake');
await term.execute('remember');
await term.execute('forget');
await term.execute('knock');
await term.execute('knock');
await term.execute('knock');
assert(discovery.hasDiscovered('terminal:secret:knock3'), '3rd knock unlocks echo-well');
await term.execute('listen 03.14');
assert(term.puzzles.isSolved('puz-port00'), 'puzzle 1 solved via listen 03.14');
await term.execute('decrypt PORT_00_ECHO');
assert(term.puzzles.isSolved('puz-cipher'), 'puzzle 2 solved via decrypt');
await term.execute('lastdoor 1997-04');
assert(term.puzzles.isSolved('puz-lastdoor'), 'puzzle 3 solved via lastdoor 1997-04');
await term.execute('echo "hello port"');
await term.execute('mirror');
await term.execute('0000');
await term.execute('mother');
await term.execute('root');
const rootOut = term.getSnapshot().lines.at(-1)?.text ?? '';
assert(rootOut.includes('3/3') || rootOut.includes('ALL 3'), 'root acknowledges all 3 puzzles solved');

// Persistence across re-creation
const reloadedTerm = createTerminalEngine({ discovery, getSystem: () => adapter, storage });
assert(reloadedTerm.puzzles.getSolvedIds().length === 3, 'terminal puzzles persisted in storage');
assert(reloadedTerm.history.list().length > 5, 'command history persisted in storage');

// Cancellable async command (Ctrl+C)
const scanPromise = term.execute('scan');
assert(term.getSnapshot().runningCommand === 'scan', 'scan runs asynchronously');
const aborted = term.cancelRunning();
assert(aborted === true, 'Ctrl+C cancels running scan');
await scanPromise;

await term.execute('disconnect');
assert(Boolean(state.exited), 'disconnect invokes exitToOrigin');

term.dispose();
reloadedTerm.dispose();
discovery.dispose();
console.log('terminal.check.ts: all assertions passed');
