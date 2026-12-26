import { splitMatchSegments } from '@/utils/searchTrace';

interface TraceTextProps {
  text: string;
  query: string;
}

/**
 * Renders inline highlighted search match spans using existing `.search-trace-mark` styles.
 */
export function TraceText({ text, query }: TraceTextProps) {
  if (!query.trim()) return <>{text}</>;
  const segments = splitMatchSegments(text, query);
  return (
    <>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark key={i} className="search-trace-mark">
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}

