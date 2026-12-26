export interface ParsedCommand {
  raw: string;
  command: string;
  args: string[];
  hasUnclosedQuote: boolean;
}

/**
 * Tokenizes shell-style input supporting single and double quoted arguments
 * plus backslash escaping inside quotes.
 */
export function parseCommandInput(raw: string): ParsedCommand {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { raw, command: '', args: [], hasUnclosedQuote: false };
  }

  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let escaping = false;
  let tokenStarted = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]!;

    if (escaping) {
      current += ch;
      escaping = false;
      tokenStarted = true;
      continue;
    }

    if (ch === '\\' && quote !== "'") {
      escaping = true;
      tokenStarted = true;
      continue;
    }

    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      tokenStarted = true;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      tokenStarted = true;
      continue;
    }

    if (/\s/.test(ch)) {
      if (tokenStarted) {
        tokens.push(current);
        current = '';
        tokenStarted = false;
      }
      continue;
    }

    current += ch;
    tokenStarted = true;
  }

  if (tokenStarted) {
    tokens.push(current);
  }

  const [cmd = '', ...args] = tokens;
  return {
    raw,
    command: cmd.toLowerCase(),
    args,
    hasUnclosedQuote: quote !== null,
  };
}

