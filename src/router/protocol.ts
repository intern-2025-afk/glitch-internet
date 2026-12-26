export const GLITCH_PROTOCOL = 'glitch://' as const;
export const DEFAULT_GLITCH_URI = 'glitch://internet' as const;

export const FICTIONAL_SCHEMES = [
  'glitch',
  'void',
  'lost',
  'archive',
  'dream',
  'error',
  'signal',
] as const;

export type FictionalScheme = (typeof FICTIONAL_SCHEMES)[number];

export interface ParsedGlitchUri {
  raw: string;
  normalized: string;
  scheme: string;
  host: string;
  path: string;
  segments: string[];
  query: Record<string, string>;
  valid: boolean;
  reason?: 'empty' | 'unknown-scheme' | 'invalid-syntax';
}

function isFictionalScheme(scheme: string): scheme is FictionalScheme {
  return (FICTIONAL_SCHEMES as readonly string[]).includes(scheme);
}

/**
 * Parses and normalizes fictional protocol URIs (`glitch://`, `void://`, `lost://`,
 * `archive://`, `dream://`, `error://`, `signal://`) as well as bare `host/path`
 * shorthand (which defaults to `glitch://`).
 * External or unknown schemes (e.g. `https://`) are rejected with `reason: 'unknown-scheme'`.
 */
export function parseGlitchUri(input: string): ParsedGlitchUri {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      raw: input,
      normalized: DEFAULT_GLITCH_URI,
      scheme: 'glitch',
      host: 'internet',
      path: '/',
      segments: [],
      query: {},
      valid: false,
      reason: 'empty',
    };
  }

  const schemeMatch = trimmed.match(/^([a-z][a-z0-9+.-]*):\/\//i);
  const scheme = schemeMatch ? schemeMatch[1]!.toLowerCase() : 'glitch';

  if (schemeMatch && !isFictionalScheme(scheme)) {
    return {
      raw: input,
      normalized: trimmed,
      scheme,
      host: '',
      path: '/',
      segments: [],
      query: {},
      valid: false,
      reason: 'unknown-scheme',
    };
  }

  const withoutScheme = schemeMatch
    ? trimmed.slice(schemeMatch[0].length)
    : trimmed.replace(/^\/+/, '');

  const [authorityAndPath = '', rawQuery = ''] = withoutScheme.split('?', 2);
  const slashIndex = authorityAndPath.indexOf('/');
  const rawHost = slashIndex === -1 ? authorityAndPath : authorityAndPath.slice(0, slashIndex);
  const rawPath = slashIndex === -1 ? '' : authorityAndPath.slice(slashIndex);

  const host = rawHost.trim().toLowerCase();
  // Non-glitch fictional protocols allow bare root addresses such as `void://`.
  const allowEmptyHost = scheme !== 'glitch';
  const validHost =
    (allowEmptyHost && host === '') || /^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(host);

  const segments = rawPath
    .split('/')
    .map((segment) => segment.trim())
    .filter(Boolean);

  const invalidSegments = segments.some((s) => /\s/.test(s));
  const valid = validHost && !invalidSegments;

  const path = segments.length > 0 ? `/${segments.join('/')}` : '/';

  const query: Record<string, string> = {};
  if (rawQuery) {
    const search = new URLSearchParams(rawQuery);
    search.forEach((value, key) => {
      query[key] = value;
    });
  }

  const normalized = valid
    ? formatGlitchUri({ scheme, host, segments, query })
    : trimmed;

  return {
    raw: input,
    normalized,
    scheme,
    host: valid ? host : '',
    path,
    segments,
    query,
    valid,
    reason: valid ? undefined : 'invalid-syntax',
  };
}

export function formatGlitchUri(parts: {
  scheme?: string;
  host: string;
  segments?: string[];
  query?: Record<string, string>;
}): string {
  const scheme = (parts.scheme ?? 'glitch').trim().toLowerCase() || 'glitch';
  const host = parts.host.trim().toLowerCase();
  const resolvedHost = scheme === 'glitch' && !host ? 'internet' : host;
  const pathPart = parts.segments && parts.segments.length > 0 ? `/${parts.segments.join('/')}` : '';
  const queryEntries = parts.query ? Object.entries(parts.query) : [];
  const queryString =
    queryEntries.length > 0 ? `?${new URLSearchParams(queryEntries).toString()}` : '';

  return `${scheme}://${resolvedHost}${pathPart}${queryString}`;
}
