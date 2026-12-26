import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { BrowserRouteStatus } from '@/router/routes';
import { useDebouncedValue } from '@/utils/debouncedSearch';
import type { AddressSuggestion } from '../BrowserEngine';

interface AddressBarProps {
  currentUri: string;
  status: BrowserRouteStatus;
  getSuggestions: (query: string) => readonly AddressSuggestion[];
  onNavigate: (uri: string) => void;
}

const STATUS_BADGE: Record<BrowserRouteStatus, { text: string; cls: string }> = {
  indexed: { text: 'INDEXED', cls: 'app-badge--phosphor' },
  unindexed: { text: 'UNINDEXED', cls: 'app-badge--warn' },
  'unknown-protocol': { text: 'REFUSED', cls: 'app-badge--error' },
  invalid: { text: 'ERR', cls: 'app-badge--error' },
};

export function AddressBar({
  currentUri,
  status,
  getSuggestions,
  onNavigate,
}: AddressBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrapRef = useRef<HTMLFormElement | null>(null);
  const [draft, setDraft] = useState(currentUri);
  const { debounced: debouncedDraft } = useDebouncedValue(draft, 120);
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);

  useEffect(() => {
    setDraft(currentUri);
    setOpen(false);
    setHighlightIdx(-1);
  }, [currentUri]);

  useEffect(() => {
    const onDocPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setHighlightIdx(-1);
      }
    };
    document.addEventListener('pointerdown', onDocPointerDown);
    return () => document.removeEventListener('pointerdown', onDocPointerDown);
  }, []);

  const suggestions = useMemo(
    () => (open ? getSuggestions(debouncedDraft) : []),
    [open, debouncedDraft, getSuggestions],
  );
  const badge = STATUS_BADGE[status];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const chosen =
      highlightIdx >= 0 && suggestions[highlightIdx] ? suggestions[highlightIdx]!.uri : draft;
    setOpen(false);
    setHighlightIdx(-1);
    onNavigate(chosen);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      if (suggestions.length > 0) {
        setHighlightIdx((prev) => (prev + 1) % suggestions.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setHighlightIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      }
      return;
    }

    if (e.key === 'Escape') {
      setOpen(false);
      setHighlightIdx(-1);
      setDraft(currentUri);
      inputRef.current?.blur();
    }
  };

  return (
    <form ref={wrapRef} className="gb-address" onSubmit={handleSubmit} role="search">
      <span className={`app-badge gb-address__badge ${badge.cls}`}>{badge.text}</span>

      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        aria-controls="gb-address-suggestions"
        aria-activedescendant={
          highlightIdx >= 0 ? `gb-sugg-${highlightIdx}` : undefined
        }
        className="gb-address__input"
        aria-label="Protocol address bar"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        value={draft}
        onFocus={(e) => {
          setOpen(true);
          e.currentTarget.select();
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          setOpen(true);
          setHighlightIdx(-1);
        }}
        onKeyDown={handleKeyDown}
        placeholder="glitch://home | void:// | lost:// | archive://"
      />

      <button type="submit" className="app-btn gb-address__go">
        GO
      </button>

      {open && suggestions.length > 0 && (
        <ul
          id="gb-address-suggestions"
          className="gb-suggestions"
          role="listbox"
          aria-label="Address suggestions"
        >
          {suggestions.map((item, idx) => (
            <li key={`${item.source}-${item.uri}`}>
              <button
                id={`gb-sugg-${idx}`}
                type="button"
                role="option"
                aria-selected={idx === highlightIdx}
                className={`gb-suggestion ${idx === highlightIdx ? 'gb-suggestion--active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setOpen(false);
                  onNavigate(item.uri);
                }}
              >
                <span className="gb-suggestion__uri">{item.uri}</span>
                <span className="gb-suggestion__meta">
                  [{item.status === 'unindexed' ? 'UNINDEXED' : item.source.toUpperCase()}]
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

