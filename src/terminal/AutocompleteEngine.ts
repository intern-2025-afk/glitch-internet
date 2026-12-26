import type { CommandDefinition, CommandExecutionEnv } from './CommandContext.ts';
import { parseCommandInput } from './CommandParser.ts';

export interface AutocompleteResult {
  completedInput: string;
  suggestions: readonly string[];
}

function editDistance(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (__, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost,
      );
    }
  }
  return dp[a.length]![b.length]!;
}

function longestCommonPrefix(values: readonly string[]): string {
  if (values.length === 0) return '';
  let prefix = values[0]!;
  for (let i = 1; i < values.length; i++) {
    const cur = values[i]!;
    while (!cur.startsWith(prefix) && prefix.length > 0) {
      prefix = prefix.slice(0, -1);
    }
  }
  return prefix;
}

export interface AutocompleteEngine {
  complete(rawInput: string, env: CommandExecutionEnv): AutocompleteResult;
  suggestFuzzyCommand(unknownName: string, commands: readonly CommandDefinition[]): string | null;
}

export function createAutocompleteEngine(
  resolveCommand: (name: string) => CommandDefinition | undefined,
  getAllCommands: () => readonly CommandDefinition[],
): AutocompleteEngine {
  return {
    complete(rawInput, env) {
      const hasTrailingSpace = /\s$/.test(rawInput);
      const parsed = parseCommandInput(rawInput);

      // Command-name completion
      if (!parsed.command || (parsed.args.length === 0 && !hasTrailingSpace)) {
        const prefix = parsed.command;
        const candidates = getAllCommands()
          .filter((c) => !c.hidden || env.isSecretDiscovered(c.name))
          .map((c) => c.name)
          .filter((name) => name.startsWith(prefix))
          .sort();

        if (candidates.length === 1) {
          return { completedInput: `${candidates[0]} `, suggestions: candidates };
        }
        if (candidates.length > 1) {
          const lcp = longestCommonPrefix(candidates);
          return {
            completedInput: lcp.length > prefix.length ? lcp : rawInput,
            suggestions: candidates,
          };
        }
        return { completedInput: rawInput, suggestions: [] };
      }

      // Context-sensitive argument completion
      const cmd = resolveCommand(parsed.command);
      if (!cmd?.suggestArgs) {
        return { completedInput: rawInput, suggestions: [] };
      }

      const partial = hasTrailingSpace ? '' : (parsed.args[parsed.args.length - 1] ?? '');
      const argCandidates = cmd
        .suggestArgs(partial, env)
        .filter((opt) => opt.toLowerCase().startsWith(partial.toLowerCase()));

      if (argCandidates.length === 0) {
        return { completedInput: rawInput, suggestions: [] };
      }

      const baseTokens = hasTrailingSpace
        ? [parsed.command, ...parsed.args]
        : [parsed.command, ...parsed.args.slice(0, -1)];

      if (argCandidates.length === 1) {
        return {
          completedInput: `${[...baseTokens, argCandidates[0]].join(' ')} `,
          suggestions: argCandidates,
        };
      }

      const lcp = longestCommonPrefix(argCandidates);
      return {
        completedInput:
          lcp.length > partial.length
            ? [...baseTokens, lcp].join(' ')
            : rawInput,
        suggestions: argCandidates,
      };
    },

    suggestFuzzyCommand(unknownName, commands) {
      const clean = unknownName.trim().toLowerCase();
      if (!clean) return null;
      let best: { name: string; dist: number } | null = null;
      for (const cmd of commands) {
        if (cmd.hidden) continue;
        const dist = editDistance(clean, cmd.name);
        if (dist <= 2 && (!best || dist < best.dist)) {
          best = { name: cmd.name, dist };
        }
      }
      return best ? best.name : null;
    },
  };
}

