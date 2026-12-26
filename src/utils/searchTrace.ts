export interface MatchSegment {
  text: string;
  match: boolean;
}

/**
 * Splits `text` into matched and unmatched segments for accessible inline search traces
 * without allocating regular expressions or mutating DOM state on every keystroke.
 */
export function splitMatchSegments(
  text: string,
  query: string,
  maxMatches = 4,
): readonly MatchSegment[] {
  const q = query.trim();
  if (!q || !text) return [{ text, match: false }];

  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const segments: MatchSegment[] = [];
  let cursor = 0;
  let hits = 0;

  while (cursor < text.length && hits < maxMatches) {
    const idx = lowerText.indexOf(lowerQ, cursor);
    if (idx === -1) break;
    if (idx > cursor) {
      segments.push({ text: text.slice(cursor, idx), match: false });
    }
    segments.push({ text: text.slice(idx, idx + q.length), match: true });
    cursor = idx + q.length;
    hits += 1;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: false });
  }
  return segments.length > 0 ? segments : [{ text, match: false }];
}

