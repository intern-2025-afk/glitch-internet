import type { DesktopAppId } from '../apps/registry.ts';
import type { DiscoveryEngine } from '../engines/DiscoveryEngine.ts';
import type { TerminalPuzzleEngine } from './TerminalPuzzleEngine.ts';

export type TerminalLineKind =
  | 'input'
  | 'info'
  | 'phosphor'
  | 'warn'
  | 'error'
  | 'corrupt';

export interface TerminalOutputLine {
  id: string;
  timestamp: string;
  kind: TerminalLineKind;
  text: string;
  linkUri?: string;
}

export interface TerminalLineInput {
  kind?: TerminalLineKind;
  text: string;
  linkUri?: string;
}

export interface TerminalSystemAdapter {
  readonly bootTimeMs: number;
  readonly currentUri: string;
  readonly reducedFx: boolean;
  readonly mysteryLayer?: 1 | 2 | 3;
  readonly unlockedRewards?: readonly string[];
  navigateBrowser(uri: string): void;
  browserBack(): boolean;
  browserHome(): void;
  openApp(appId: DesktopAppId): void;
  exitToOrigin(): void;
  closeTerminalWindow?(): void;
  setReducedFx(reduced: boolean): void;
  toggleReducedFx(): boolean;
  triggerVisualBurst(intensity?: number): void;
}

export interface CommandExecutionEnv {
  readonly discovery: DiscoveryEngine;
  readonly puzzles: TerminalPuzzleEngine;
  readonly system: TerminalSystemAdapter;
  readonly signal: AbortSignal;
  print(line: TerminalLineInput | string): void;
  clear(): void;
  getHistory(): readonly string[];
  listVisibleCommands(): readonly CommandDefinition[];
  isSecretDiscovered(name: string): boolean;
  markSecretDiscovered(name: string): void;
}

export interface CommandDefinition {
  name: string;
  aliases?: readonly string[];
  category: 'SYSTEM' | 'NAVIGATION' | 'DISCOVERY' | 'CORRUPTION' | 'ARCHIVE' | 'ADVANCED' | 'SECRET';
  description: string;
  usage: string;
  hidden?: boolean;
  cancellable?: boolean;
  suggestArgs?: (partial: string, ctx: CommandExecutionEnv) => readonly string[];
  execute(args: readonly string[], ctx: CommandExecutionEnv): void | Promise<void>;
}

