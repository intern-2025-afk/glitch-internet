import { formatGlitchUri, parseGlitchUri } from './protocol.ts';
import { resolveBrowserRoute, resolveGlitchRoute } from './routes.ts';

function assertEqual<T>(actual: T, expected: T, label: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const root = parseGlitchUri('glitch://internet');
assertEqual(root.valid, true, 'root valid');
assertEqual(root.host, 'internet', 'root host');
assertEqual(root.path, '/', 'root path');
assertEqual(root.normalized, 'glitch://internet', 'root normalized');

const withPathAndQuery = parseGlitchUri('glitch://Archive.Node/sector/04/?mode=raw');
assertEqual(withPathAndQuery.valid, true, 'archive valid');
assertEqual(withPathAndQuery.host, 'archive.node', 'archive host');
assertEqual(withPathAndQuery.path, '/sector/04', 'archive path');
assertEqual(withPathAndQuery.segments, ['sector', '04'], 'archive segments');
assertEqual(withPathAndQuery.query.mode, 'raw', 'archive query.mode');
assertEqual(
  formatGlitchUri({ host: 'archive.node', segments: ['sector', '04'], query: { mode: 'raw' } }),
  'glitch://archive.node/sector/04?mode=raw',
  'formatGlitchUri',
);

const invalidScheme = parseGlitchUri('https://example.com');
assertEqual(invalidScheme.valid, false, 'invalid scheme');

const resolvedRoot = resolveGlitchRoute('glitch://internet');
assertEqual(resolvedRoot.status, 'ok', 'resolved root status');
assertEqual(resolvedRoot.id, 'root', 'resolved root id');

const resolvedGateway = resolveGlitchRoute('glitch://gateway');
assertEqual(resolvedGateway.status, 'ok', 'resolved gateway status');
assertEqual(resolvedGateway.id, 'gateway', 'resolved gateway id');

const resolvedUnindexed = resolveGlitchRoute('glitch://lost-node/void');
assertEqual(resolvedUnindexed.status, 'unindexed', 'resolved unindexed status');
assertEqual(resolvedUnindexed.id, 'unindexed', 'resolved unindexed id');

const resolvedCorrupted = resolveGlitchRoute('http://bad');
assertEqual(resolvedCorrupted.status, 'corrupted', 'resolved corrupted status');

const voidRoot = parseGlitchUri('void://');
assertEqual(voidRoot.valid, true, 'void:// valid');
assertEqual(voidRoot.scheme, 'void', 'void:// scheme');
assertEqual(voidRoot.normalized, 'void://', 'void:// normalized');

for (const addr of ['glitch://home', 'glitch://lab', 'glitch://terminal', 'glitch://journal', 'void://', 'lost://', 'archive://', 'dream://', 'error://', 'signal://']) {
  const res = resolveBrowserRoute(addr);
  assertEqual(res.status, 'indexed', `browser indexed ${addr}`);
}

const unindexedBrowser = resolveBrowserRoute('glitch://sector-04/vault');
assertEqual(unindexedBrowser.status, 'unindexed', 'browser unindexed');

const errorSub = resolveBrowserRoute('error://stack-overflow');
assertEqual(errorSub.status, 'indexed', 'error:// subroute indexed');
assertEqual(errorSub.nodeId, 'error', 'error:// subroute nodeId');

const voidHidden = resolveBrowserRoute('void://monolith');
assertEqual(voidHidden.status, 'indexed', 'void://monolith indexed');
assertEqual(voidHidden.nodeId, 'void', 'void://monolith nodeId');

const unknownProto = resolveBrowserRoute('https://example.com');
assertEqual(unknownProto.status, 'unknown-protocol', 'browser unknown protocol');

const invalidSyntax = resolveBrowserRoute('not valid url');
assertEqual(invalidSyntax.status, 'invalid', 'browser invalid syntax');

console.log('protocol.check.ts: all assertions passed');
