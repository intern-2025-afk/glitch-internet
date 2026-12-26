import { DEFAULT_GLITCH_URI, parseGlitchUri, type ParsedGlitchUri } from './protocol.ts';

export type GlitchRouteId = 'root' | 'gateway' | 'unindexed' | 'corrupted';

export interface GlitchRouteDefinition {
  id: GlitchRouteId;
  host: string;
  pattern: string;
  label: string;
}

export interface ResolvedGlitchRoute {
  id: GlitchRouteId;
  status: 'ok' | 'unindexed' | 'corrupted';
  label: string;
  uri: ParsedGlitchUri;
  params: Record<string, string>;
}

/**
 * Registry of foundational shell routes.
 */
export const CORE_ROUTES: readonly GlitchRouteDefinition[] = [
  {
    id: 'root',
    host: 'internet',
    pattern: '/',
    label: 'ORIGIN PROTOCOL',
  },
  {
    id: 'gateway',
    host: 'gateway',
    pattern: '/',
    label: 'HANDSHAKE GATEWAY',
  },
];

export type BrowserNodeId =
  | 'home'
  | 'lab'
  | 'terminal'
  | 'journal'
  | 'void'
  | 'lost'
  | 'archive'
  | 'dream'
  | 'error'
  | 'signal';

export interface BrowserIndexedEntry {
  id: BrowserNodeId;
  scheme: string;
  host: string;
  path: string;
  uri: string;
  title: string;
  summary: string;
  hidden?: boolean;
}

export type BrowserRouteStatus =
  | 'indexed'
  | 'unindexed'
  | 'unknown-protocol'
  | 'invalid';

export interface ResolvedBrowserRoute {
  status: BrowserRouteStatus;
  nodeId: BrowserNodeId | null;
  title: string;
  summary: string;
  uri: ParsedGlitchUri;
}

/**
 * Indexed internal destinations exposed to Ghost Browser // 0.9.
 */
export const BROWSER_INDEXED_ROUTES: readonly BrowserIndexedEntry[] = [
  {
    id: 'home',
    scheme: 'glitch',
    host: 'home',
    path: '/',
    uri: 'glitch://home',
    title: 'GLITCH://HOME — DIRECTORY INDEX',
    summary: 'Primary directory of unmapped internal protocol carriers.',
  },
  {
    id: 'lab',
    scheme: 'glitch',
    host: 'lab',
    path: '/',
    uri: 'glitch://lab',
    title: 'GLITCH://LAB — VISUAL CORRUPTION LAB',
    summary: 'Real-time WebGL shader & pixel manipulation workstation.',
  },
  {
    id: 'terminal',
    scheme: 'glitch',
    host: 'terminal',
    path: '/',
    uri: 'glitch://terminal',
    title: 'GLITCH://TERMINAL — COMMAND SHELL',
    summary: 'Direct protocol command interface linked to local system engines.',
  },
  {
    id: 'journal',
    scheme: 'glitch',
    host: 'journal',
    path: '/',
    uri: 'glitch://journal',
    title: 'GLITCH://JOURNAL — DISCOVERY ARCHIVE',
    summary: 'Recovered mystery fragments, clue relationships, and progression dossier.',
  },
  {
    id: 'void',
    scheme: 'void',
    host: '',
    path: '/',
    uri: 'void://',
    title: 'VOID:// — NULL CARRIER',
    summary: 'Infinite-depth dark spatial sector with sparse phosphor signals.',
  },
  {
    id: 'void',
    scheme: 'void',
    host: 'monolith',
    path: '/',
    uri: 'void://monolith',
    title: 'VOID://MONOLITH — HIDDEN OBJECT',
    summary: 'Anomalous dark obelisk emitting unallocated sector coordinates.',
    hidden: true,
  },
  {
    id: 'void',
    scheme: 'void',
    host: 'echo-well',
    path: '/',
    uri: 'void://echo-well',
    title: 'VOID://ECHO-WELL — DEEP DRIFT',
    summary: 'Sub-spatial cavity repeating packet timestamps from 1997.',
    hidden: true,
  },
  {
    id: 'void',
    scheme: 'void',
    host: 'null-anchor',
    path: '/',
    uri: 'void://null-anchor',
    title: 'VOID://NULL-ANCHOR — ZERO POINT',
    summary: 'Origin tether holding the fragmented void geometry in place.',
    hidden: true,
  },
  {
    id: 'lost',
    scheme: 'lost',
    host: '',
    path: '/',
    uri: 'lost://',
    title: 'LOST:// — ABANDONED DIRECTORY',
    summary: 'Missing website index preserving orphaned hosts outside public DNS.',
  },
  {
    id: 'lost',
    scheme: 'lost',
    host: 'entry',
    path: '/:slug',
    uri: 'lost://entry/:slug',
    title: 'LOST://ENTRY — ARCHIVED HOST TRACE',
    summary: 'Recovered trace of an abandoned destination.',
    hidden: true,
  },
  {
    id: 'archive',
    scheme: 'archive',
    host: '',
    path: '/',
    uri: 'archive://',
    title: 'ARCHIVE:// — RECOVERED RECORDS',
    summary: 'Classified files, redacted memos, and encrypted message fragments.',
  },
  {
    id: 'archive',
    scheme: 'archive',
    host: 'vault-04',
    path: '/',
    uri: 'archive://vault-04',
    title: 'ARCHIVE://VAULT-04 — SEALED PARTITION',
    summary: 'Decrypted fourth partition unlocked from archival puzzle verification.',
    hidden: true,
  },
  {
    id: 'dream',
    scheme: 'dream',
    host: '',
    path: '/',
    uri: 'dream://',
    title: 'DREAM:// — IMPOSSIBLE ARCHITECTURE',
    summary: 'Surreal spatial environment with shifting dream states and passages.',
  },
  {
    id: 'dream',
    scheme: 'dream',
    host: 'atrium',
    path: '/',
    uri: 'dream://atrium',
    title: 'DREAM://ATRIUM — SUSPENDED HALL',
    summary: 'Upper inverted atrium suspended above phosphor fog.',
    hidden: true,
  },
  {
    id: 'dream',
    scheme: 'dream',
    host: 'stairwell',
    path: '/',
    uri: 'dream://stairwell',
    title: 'DREAM://STAIRWELL — NON-EUCLIDEAN DESCENT',
    summary: 'Repeating architectural passage looping back into itself.',
    hidden: true,
  },
  {
    id: 'dream',
    scheme: 'dream',
    host: 'deep-sleep',
    path: '/',
    uri: 'dream://deep-sleep',
    title: 'DREAM://DEEP-SLEEP — SUBSTRATE LAYER',
    summary: 'Deepest latent buffer beneath the dream carrier.',
    hidden: true,
  },
  {
    id: 'error',
    scheme: 'error',
    host: '',
    path: '/',
    uri: 'error://',
    title: 'ERROR:// — FAULT REGISTER',
    summary: 'Dynamic corrupted error environment and recovery terminal.',
  },
  {
    id: 'signal',
    scheme: 'signal',
    host: '',
    path: '/',
    uri: 'signal://',
    title: 'SIGNAL:// — PORT 00 BEACON',
    summary: 'Frequency-tunable transmission receiver and fragment decoder.',
  },
  {
    id: 'signal',
    scheme: 'signal',
    host: 'port-00',
    path: '/',
    uri: 'signal://port-00',
    title: 'SIGNAL://PORT-00 — CARRIER ORIGIN',
    summary: 'Unallocated sub-surface port transmission lock.',
    hidden: true,
  },
];

function matchPattern(pattern: string, path: string): Record<string, string> | null {
  const patternSegs = pattern.split('/').filter(Boolean);
  const pathSegs = path.split('/').filter(Boolean);
  if (patternSegs.length !== pathSegs.length) return null;

  const params: Record<string, string> = {};
  for (let i = 0; i < patternSegs.length; i++) {
    const pSeg = patternSegs[i];
    const actualSeg = pathSegs[i];
    if (!pSeg || actualSeg === undefined) return null;

    if (pSeg.startsWith(':')) {
      params[pSeg.slice(1)] = decodeURIComponent(actualSeg);
    } else if (pSeg !== actualSeg) {
      return null;
    }
  }
  return params;
}

export function resolveGlitchRoute(
  rawUri: string = DEFAULT_GLITCH_URI,
  routes: readonly GlitchRouteDefinition[] = CORE_ROUTES,
): ResolvedGlitchRoute {
  const uri = parseGlitchUri(rawUri);
  if (!uri.valid || uri.scheme !== 'glitch') {
    return {
      id: 'corrupted',
      status: 'corrupted',
      label: 'MALFORMED SIGNAL',
      uri,
      params: {},
    };
  }

  for (const route of routes) {
    if (route.host !== uri.host) continue;
    const params = matchPattern(route.pattern, uri.path);
    if (params) {
      return {
        id: route.id,
        status: 'ok',
        label: route.label,
        uri,
        params,
      };
    }
  }

  return {
    id: 'unindexed',
    status: 'unindexed',
    label: 'UNINDEXED NODE',
    uri,
    params: {},
  };
}

export function resolveBrowserRoute(rawUri: string): ResolvedBrowserRoute {
  const uri = parseGlitchUri(rawUri);

  if (!uri.valid) {
    if (uri.reason === 'unknown-scheme') {
      return {
        status: 'unknown-protocol',
        nodeId: null,
        title: `REFUSED // ${uri.scheme.toUpperCase()}://`,
        summary: 'External and unmapped protocols are blocked inside Ghost Browser.',
        uri,
      };
    }
    return {
      status: 'invalid',
      nodeId: null,
      title: 'SYNTAX FAULT // MALFORMED ADDRESS',
      summary: 'The entered address could not be parsed as a fictional protocol URI.',
      uri,
    };
  }

  const matched = BROWSER_INDEXED_ROUTES.find(
    (entry) =>
      entry.scheme === uri.scheme &&
      entry.host === uri.host &&
      matchPattern(entry.path, uri.path) !== null,
  );

  if (matched) {
    return {
      status: 'indexed',
      nodeId: matched.id,
      title: matched.title,
      summary: matched.summary,
      uri,
    };
  }

  // Any sub-path under `error://` resolves dynamically into the corrupted ERROR:// world.
  if (uri.scheme === 'error') {
    return {
      status: 'indexed',
      nodeId: 'error',
      title: `ERROR:// — FAULT [${(uri.host || '0x404').toUpperCase()}]`,
      summary: 'Dynamic protocol fault state triggered inside error://.',
      uri,
    };
  }

  return {
    status: 'unindexed',
    nodeId: null,
    title: `UNINDEXED // ${uri.normalized}`,
    summary: 'Valid protocol header, but no node currently answers at this coordinate.',
    uri,
  };
}
