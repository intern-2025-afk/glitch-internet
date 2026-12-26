import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useRoute } from '@/router/useRoute';
import { useAudio } from '@/state/audioContext';
import { useDesktopBridge } from '@/state/desktopBridge';
import { useDiscovery } from '@/state/discoveryContext';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import { useNarrative } from '@/state/narrativeContext';
import { useDebouncedValue } from '@/utils/debouncedSearch';
import type { TerminalSystemAdapter } from './CommandContext';
import { createTerminalEngine, type TerminalSnapshot } from './TerminalEngine';
import './Terminal.css';

interface TerminalAppProps {
  /** Provided when mounted inside Ghost Browser at glitch://terminal. */
  browserUri?: string;
  onBrowserNavigate?: (uri: string) => void;
  isDesktopWindow?: boolean;
}

const ATMOSPHERE_WHISPERS = [
  '[proc:00] unindexed packet buffered at 03.14 MHz',
  '[watchdog] mirror-07 clock drift exceeds -912ms',
  '[daemon] someone left port 00 listening...',
];

export function TerminalApp({
  browserUri,
  onBrowserNavigate,
  isDesktopWindow = false,
}: TerminalAppProps) {
  const { navigate: navigateShell } = useRoute();
  const { engine: discovery } = useDiscovery();
  const { snapshot: narrative } = useNarrative();
  const { eventEngine } = useEvents();
  const { engine: audio } = useAudio();
  const fx = useEffectsPreference();
  const { reducedFx } = fx;
  const bridge = useDesktopBridge();

  const bootTimeRef = useRef(bridge?.bootTimeMs ?? Date.now());
  const outputRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const systemRef = useRef<TerminalSystemAdapter>({
    bootTimeMs: bootTimeRef.current,
    currentUri: browserUri ?? 'glitch://terminal',
    reducedFx: fx.reducedFx,
    navigateBrowser: () => {},
    browserBack: () => false,
    browserHome: () => {},
    openApp: () => {},
    exitToOrigin: () => {},
    setReducedFx: () => {},
    toggleReducedFx: () => false,
    triggerVisualBurst: () => {},
  });

  systemRef.current = {
    bootTimeMs: bootTimeRef.current,
    currentUri: browserUri ?? 'glitch://terminal',
    reducedFx: fx.reducedFx,
    mysteryLayer: narrative.currentLayer,
    unlockedRewards: narrative.unlockedRewards,
    navigateBrowser: (uri) => {
      if (onBrowserNavigate) {
        onBrowserNavigate(uri);
        return;
      }
      bridge?.navigateBrowser(uri);
    },
    browserBack: () => bridge?.browserBack() ?? false,
    browserHome: () => {
      if (onBrowserNavigate) {
        onBrowserNavigate('glitch://home');
        return;
      }
      bridge?.browserHome();
    },
    openApp: (appId) => {
      bridge?.openApp(appId);
    },
    exitToOrigin: () => {
      if (bridge) {
        bridge.exitToOrigin();
      } else {
        navigateShell('glitch://internet');
      }
    },
    closeTerminalWindow: isDesktopWindow && bridge ? () => bridge.closeApp('terminal') : undefined,
    setReducedFx: (reduced) => {
      if (fx.reducedFx !== reduced) {
        fx.toggleFx();
      }
    },
    toggleReducedFx: () => {
      const next = !fx.reducedFx;
      fx.toggleFx();
      return next;
    },
    triggerVisualBurst: () => {
      bridge?.triggerBurst();
    },
  };

  const engine = useMemo(
    () =>
      createTerminalEngine({
        discovery,
        getSystem: () => systemRef.current,
      }),
    [discovery],
  );

  const [snapshot, setSnapshot] = useState<TerminalSnapshot>(() => engine.getSnapshot());
  const [input, setInput] = useState('');
  const { debounced: debouncedInput } = useDebouncedValue(input, 130);
  const [suggestions, setSuggestions] = useState<readonly string[]>([]);
  const prevLinesLenRef = useRef(snapshot.lines.length);

  useEffect(() => {
    if (suggestions.length > 0) {
      setSuggestions(engine.complete(debouncedInput).suggestions);
    }
  }, [debouncedInput, engine, suggestions.length]);

  useEffect(() => {
    const unsub = engine.subscribe((next) => {
      if (next.lines.length > prevLinesLenRef.current) {
        const last = next.lines[next.lines.length - 1];
        if (last?.kind === 'error') {
          audio.playSfx('terminal-error');
        }
      }
      prevLinesLenRef.current = next.lines.length;
      setSnapshot(next);
    });
    const unsubWhisper = eventEngine.on('terminal:whisper', (payload) => {
      engine.emitAtmosphereWhisper(payload.text);
    });
    return () => {
      unsubWhisper();
      unsub();
      engine.dispose();
    };
  }, [engine, eventEngine]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [snapshot.lines.length]);

  useEffect(() => {
    if (reducedFx) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (Math.random() < 0.35) {
        const msg =
          ATMOSPHERE_WHISPERS[Math.floor(Math.random() * ATMOSPHERE_WHISPERS.length)]!;
        engine.emitAtmosphereWhisper(msg);
      }
    }, 22000);
    return () => window.clearInterval(id);
  }, [engine, reducedFx]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cmd = input;
    setInput('');
    setSuggestions([]);
    engine.history.resetCursor();
    if (cmd.trim()) audio.playSfx('terminal-exec');
    void engine.execute(cmd);
  };

  const handleAutocomplete = () => {
    const result = engine.complete(input);
    setInput(result.completedInput);
    setSuggestions(result.suggestions);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      handleAutocomplete();
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setInput(engine.history.stepUp(input));
      setSuggestions([]);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setInput(engine.history.stepDown());
      setSuggestions([]);
      return;
    }

    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      engine.clear();
      return;
    }

    if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      if (engine.cancelRunning()) {
        e.preventDefault();
      }
      return;
    }

    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      audio.playSfx('terminal-key');
    }
  };

  return (
    <div
      className="term-shell"
      onClick={() => {
        inputRef.current?.focus();
      }}
    >
      <div className="term-header">
        <span className="app-badge app-badge--phosphor">GLITCH://TERMINAL // SHELL</span>
        <div className="app-toolbar__group">
          {snapshot.runningCommand && (
            <button
              type="button"
              className="app-btn app-btn--active"
              onClick={() => engine.cancelRunning()}
            >
              ^C ABORT ({snapshot.runningCommand})
            </button>
          )}
          <button type="button" className="app-btn" onClick={() => engine.clear()}>
            CLEAR
          </button>
        </div>
      </div>

      <div ref={outputRef} className="term-output" role="log" aria-live="polite">
        {snapshot.lines.map((line) => (
          <div key={line.id} className={`term-line term-line--${line.kind}`}>
            <span className="term-line__ts">{line.timestamp}</span>
            <span className="term-line__text">{line.text}</span>
            {line.linkUri && (
              <button
                type="button"
                className="term-line__link"
                onClick={(e) => {
                  e.stopPropagation();
                  systemRef.current.navigateBrowser(line.linkUri!);
                }}
              >
                OPEN
              </button>
            )}
          </div>
        ))}
      </div>

      {suggestions.length > 0 && (
        <div className="term-suggestions" aria-label="Autocomplete suggestions">
          {suggestions.slice(0, 8).map((item) => (
            <button
              key={item}
              type="button"
              className="app-btn"
              onClick={() => {
                const tokens = input.trim().split(/\s+/);
                if (tokens.length <= 1 && !/\s$/.test(input)) {
                  setInput(`${item} `);
                } else {
                  const base = /\s$/.test(input) ? tokens : tokens.slice(0, -1);
                  setInput(`${[...base, item].join(' ')} `);
                }
                setSuggestions([]);
                inputRef.current?.focus();
              }}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      <div className="term-touch-bar" role="toolbar" aria-label="Terminal hardware keys">
        <button
          type="button"
          className="hw-keycap"
          aria-label="Escape clear input"
          onClick={() => {
            audio.playSfx('terminal-key');
            setInput('');
            setSuggestions([]);
            inputRef.current?.focus();
          }}
        >
          ESC
        </button>
        <button
          type="button"
          className="hw-keycap"
          aria-label="Tab autocomplete"
          onClick={() => {
            audio.playSfx('terminal-key');
            handleAutocomplete();
            inputRef.current?.focus();
          }}
        >
          TAB
        </button>
        <button
          type="button"
          className={`hw-keycap ${snapshot.runningCommand ? 'hw-keycap--active' : ''}`}
          aria-label="Control C interrupt command"
          title="Ctrl+C"
          onClick={() => {
            engine.cancelRunning();
            inputRef.current?.focus();
          }}
        >
          ^C
        </button>
        <button
          type="button"
          className="hw-keycap"
          aria-label="Control L clear terminal"
          title="Ctrl+L"
          onClick={() => {
            audio.playSfx('terminal-key');
            engine.clear();
            inputRef.current?.focus();
          }}
        >
          ^L
        </button>
        <button
          type="button"
          className="hw-keycap"
          aria-label="Previous command in history"
          onClick={() => {
            audio.playSfx('terminal-key');
            setInput(engine.history.stepUp(input));
            setSuggestions([]);
            inputRef.current?.focus();
          }}
        >
          ↑
        </button>
        <button
          type="button"
          className="hw-keycap"
          aria-label="Next command in history"
          onClick={() => {
            audio.playSfx('terminal-key');
            setInput(engine.history.stepDown());
            setSuggestions([]);
            inputRef.current?.focus();
          }}
        >
          ↓
        </button>
        <button
          type="button"
          className={`hw-keycap hw-keycap--enter ${input.trim().length > 0 ? 'hw-keycap--active' : ''}`}
          aria-label="Execute command"
          onClick={() => {
            const cmd = input;
            setInput('');
            setSuggestions([]);
            engine.history.resetCursor();
            if (cmd.trim()) audio.playSfx('terminal-exec');
            void engine.execute(cmd);
            inputRef.current?.focus();
          }}
        >
          ENTER
        </button>
      </div>

      <form className="term-prompt-row" onSubmit={handleSubmit}>
        <span className="term-prompt__prefix" aria-hidden="true">
          glitch://&gt;
        </span>
        <input
          ref={inputRef}
          type="text"
          className="term-prompt__input"
          aria-label="Terminal command input"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder="help | open archive | scan | decrypt ..."
        />
        <span className="term-cursor" aria-hidden="true" />
      </form>
    </div>
  );
}
