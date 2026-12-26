import type { ClientStorage } from '../engines/storage.ts';
import type { DiscoveryEngine } from '../engines/DiscoveryEngine.ts';
import type { Disposable, Unsubscribe } from '../engines/types.ts';
import { createAutocompleteEngine, type AutocompleteEngine } from './AutocompleteEngine.ts';
import type {
  CommandExecutionEnv,
  TerminalLineInput,
  TerminalOutputLine,
  TerminalSystemAdapter,
} from './CommandContext.ts';
import { createCommandHistory, type CommandHistory } from './CommandHistory.ts';
import { parseCommandInput } from './CommandParser.ts';
import { createCommandRegistry, type CommandRegistry } from './CommandRegistry.ts';
import { createSecretCommandRegistry, type SecretCommandRegistry } from './SecretCommandRegistry.ts';
import { createTerminalPuzzleEngine, type TerminalPuzzleEngine } from './TerminalPuzzleEngine.ts';

export interface TerminalSnapshot {
  lines: readonly TerminalOutputLine[];
  runningCommand: string | null;
}

export interface TerminalEngine extends Disposable {
  readonly history: CommandHistory;
  readonly registry: CommandRegistry;
  readonly secrets: SecretCommandRegistry;
  readonly puzzles: TerminalPuzzleEngine;
  readonly autocompleteEngine: AutocompleteEngine;
  getSnapshot(): TerminalSnapshot;
  execute(rawInput: string): Promise<void>;
  cancelRunning(): boolean;
  complete(rawInput: string): { completedInput: string; suggestions: readonly string[] };
  clear(): void;
  emitAtmosphereWhisper(text: string): void;
  subscribe(listener: (snapshot: TerminalSnapshot) => void): Unsubscribe;
}

function nowStamp(): string {
  return new Date().toTimeString().slice(0, 8);
}

export function createTerminalEngine(params: {
  discovery: DiscoveryEngine;
  getSystem: () => TerminalSystemAdapter;
  storage?: ClientStorage;
}): TerminalEngine {
  const history = createCommandHistory(params.storage);
  const secrets = createSecretCommandRegistry();
  const registry = createCommandRegistry(secrets);
  const puzzles = createTerminalPuzzleEngine(params.storage);
  const autocompleteEngine = createAutocompleteEngine(
    (name) => registry.get(name),
    () => registry.listAll(),
  );

  let lineSeq = 1;
  let runningController: AbortController | null = null;
  let runningCommand: string | null = null;
  const discoveredSecrets = new Set<string>();
  const listeners = new Set<(snap: TerminalSnapshot) => void>();

  const makeLine = (input: TerminalLineInput | string): TerminalOutputLine => {
    const normalized: TerminalLineInput =
      typeof input === 'string' ? { kind: 'info', text: input } : input;
    return {
      id: `term-line-${lineSeq++}`,
      timestamp: nowStamp(),
      kind: normalized.kind ?? 'info',
      text: normalized.text,
      linkUri: normalized.linkUri,
    };
  };

  let lines: TerminalOutputLine[] = [
    makeLine({ kind: 'phosphor', text: 'GLITCH://TERMINAL v0.9.4-ARC — CLIENT SHELL READY' }),
    makeLine({ kind: 'info', text: 'Type `help` for commands, `Tab` to autocomplete, `Ctrl+C` to cancel.' }),
  ];

  const getSnapshot = (): TerminalSnapshot => ({
    lines,
    runningCommand,
  });

  const emit = () => {
    const snap = getSnapshot();
    listeners.forEach((l) => l(snap));
  };

  const print = (input: TerminalLineInput | string) => {
    lines = [...lines, makeLine(input)].slice(-240);
    emit();
  };

  const clear = () => {
    lines = [];
    emit();
  };

  const buildEnv = (signal: AbortSignal): CommandExecutionEnv => ({
    discovery: params.discovery,
    puzzles,
    system: params.getSystem(),
    signal,
    print,
    clear,
    getHistory: () => history.list(),
    listVisibleCommands: () => registry.listVisible(),
    isSecretDiscovered: (name) => discoveredSecrets.has(name.toLowerCase()),
    markSecretDiscovered: (name) => discoveredSecrets.add(name.toLowerCase()),
  });

  return {
    history,
    registry,
    secrets,
    puzzles,
    autocompleteEngine,
    getSnapshot,

    async execute(rawInput) {
      const trimmed = rawInput.trim();
      if (!trimmed) return;

      history.push(trimmed);
      print({ kind: 'input', text: `> ${trimmed}` });

      const parsed = parseCommandInput(trimmed);
      if (parsed.hasUnclosedQuote) {
        print({ kind: 'error', text: 'SYNTAX ERROR: Unclosed quote in command arguments.' });
        return;
      }

      const def = registry.get(parsed.command);
      if (!def) {
        const fuzzy = autocompleteEngine.suggestFuzzyCommand(
          parsed.command,
          registry.listVisible(),
        );
        print({
          kind: 'error',
          text: fuzzy
            ? `Unknown command "${parsed.command}". Did you mean \`${fuzzy}\`?`
            : `Unknown command "${parsed.command}". Type \`help\` for available commands.`,
        });
        return;
      }

      if (runningController) {
        runningController.abort();
      }
      const controller = new AbortController();
      runningController = controller;
      runningCommand = def.name;
      emit();

      try {
        await def.execute(parsed.args, buildEnv(controller.signal));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Execution fault';
        print({ kind: 'error', text: `FAULT: ${message}` });
      } finally {
        if (runningController === controller) {
          runningController = null;
          runningCommand = null;
          emit();
        }
      }
    },

    cancelRunning() {
      if (!runningController) return false;
      runningController.abort();
      runningController = null;
      const name = runningCommand ?? 'process';
      runningCommand = null;
      print({ kind: 'warn', text: `^C Aborted ${name}.` });
      return true;
    },

    complete(rawInput) {
      const dummy = new AbortController();
      return autocompleteEngine.complete(rawInput, buildEnv(dummy.signal));
    },

    clear,

    emitAtmosphereWhisper(text) {
      if (runningController) return;
      print({ kind: 'corrupt', text });
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(getSnapshot());
      return () => {
        listeners.delete(listener);
      };
    },

    dispose() {
      runningController?.abort();
      runningController = null;
      listeners.clear();
    },
  };
}

