import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiscoveryEngine } from '@/engines/DiscoveryEngine';
import type { LabColorConfig, LabEffectLayer, LabEffectType } from '@/engines/GlitchEffectEngine';
import { createBrushEngine } from '@/lab/BrushEngine';
import { LabControls } from '@/lab/components/LabControls';
import { LabPreview } from '@/lab/components/LabPreview';
import { createExportManager } from '@/lab/ExportManager';
import { createGlitchLabEngine } from '@/lab/GlitchLabEngine';
import { createImageSourceManager } from '@/lab/ImageSourceManager';
import {
  applyPresetById,
  createDefaultLayers,
  DEFAULT_COLOR_CONFIG,
  randomizeLabState,
} from '@/lab/PresetManager';
import type { BrushConfig } from '@/lab/types';
import { useAudio } from '@/state/audioContext';
import { useEffectsPreference } from '@/state/effectsPreference';
import { useEvents } from '@/state/eventContext';
import './GlitchLabWorld.css';

interface GlitchLabWorldProps {
  onNavigate: (uri: string) => void;
  discovery: DiscoveryEngine;
}

export function GlitchLabWorld({ onNavigate, discovery }: GlitchLabWorldProps) {
  const { reducedFx } = useEffectsPreference();
  const { worldAnomaly } = useEvents();
  const { engine: audio } = useAudio();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const engine = useMemo(
    () => createGlitchLabEngine(createDefaultLayers(), { ...DEFAULT_COLOR_CONFIG }),
    [],
  );
  const brush = useMemo(() => createBrushEngine(768, 480), []);
  const sourceManager = useMemo(() => createImageSourceManager(768, 480), []);
  const exportManager = useMemo(() => createExportManager(), []);

  const [layers, setLayers] = useState<readonly LabEffectLayer[]>(() => engine.getLayers());
  const [colorConfig, setColorConfig] = useState<LabColorConfig>(() => engine.getColorConfig());
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [brushConfig, setBrushConfig] = useState<BrushConfig>({
    mode: 'smear',
    size: 56,
    intensity: 0.75,
    falloff: 0.65,
  });
  const [brushActive, setBrushActive] = useState(true);
  const [hasStrokes, setHasStrokes] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [renderNonce, setRenderNonce] = useState(1);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const syncFromEngine = useCallback(() => {
    setLayers([...engine.getLayers()]);
    setColorConfig({ ...engine.getColorConfig() });
    setRenderNonce((n) => n + 1);
  }, [engine]);

  useEffect(() => {
    engine.init();
    discovery.markDiscovered({ id: 'lab:visited', uri: 'glitch://lab', depth: 1 });
    return () => {
      engine.dispose();
      sourceManager.dispose();
    };
  }, [engine, sourceManager, discovery]);

  useEffect(() => {
    engine.setReducedMotion(reducedFx);
    setRenderNonce((n) => n + 1);
  }, [engine, reducedFx]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const handleToggleFullscreen = () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      if (rootRef.current?.requestFullscreen) {
        rootRef.current.requestFullscreen().catch(() => {
          // CSS fixed fullscreen class already active as fallback.
        });
      }
    } else {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  const handleSelectPreset = (presetId: string) => {
    const next = applyPresetById(presetId);
    if (!next) return;
    audio.playSfx('select');
    engine.setLayers(next.layers);
    engine.setColorConfig(next.color);
    setActivePresetId(presetId);
    setStatusNote(`PRESET LOADED: ${next.preset.name}`);
    syncFromEngine();
  };

  const handleRandomize = () => {
    const next = randomizeLabState();
    audio.playSfx('glitch');
    engine.setLayers(next.layers);
    engine.setColorConfig(next.color);
    setActivePresetId(null);
    setStatusNote('RANDOMIZED PIPELINE');
    syncFromEngine();
  };

  const handleResetAll = () => {
    engine.setLayers(createDefaultLayers());
    engine.setColorConfig({ ...DEFAULT_COLOR_CONFIG });
    brush.clear();
    setHasStrokes(false);
    setActivePresetId(null);
    setStatusNote('PIPELINE RESET');
    syncFromEngine();
  };

  const handleExportPng = () => {
    const canvas = outputCanvasRef.current;
    if (!canvas) return;
    engine.renderFrame(sourceManager.canvas, brush, reducedFx ? 0 : performance.now() * 0.001);
    const ok = exportManager.exportPng(canvas);
    if (ok) {
      discovery.markDiscovered({ id: 'lab:exported', uri: 'glitch://lab', depth: 2 });
      setStatusNote('EXPORTED PROCESSED PNG');
    } else {
      setStatusNote('EXPORT FAILED');
    }
  };

  const handleUploadImage = (file: File) => {
    sourceManager
      .loadUploadedFile(file)
      .then(() => {
        setStatusNote(`LOADED LOCAL IMAGE: ${file.name}`);
        setRenderNonce((n) => n + 1);
      })
      .catch(() => {
        setStatusNote('FAILED TO DECODE IMAGE FILE');
      });
  };

  return (
    <div ref={rootRef} className="lab-world">
      <div className="lab-preview-col">
        <div className="app-toolbar">
          <div className="app-toolbar__group">
            <span className="app-badge app-badge--phosphor">GLITCH://LAB // v0.9</span>
            {worldAnomaly?.world === 'lab' && (
              <span className="app-badge app-badge--warn">{worldAnomaly.message}</span>
            )}
            {statusNote && (
              <span className="app-badge" role="status" aria-live="polite">
                {statusNote}
              </span>
            )}
          </div>
          <button type="button" className="app-btn" onClick={() => onNavigate('glitch://home')}>
            GLITCH://HOME
          </button>
        </div>

        <LabPreview
          engine={engine}
          brush={brush}
          sourceManager={sourceManager}
          brushConfig={brushConfig}
          brushActive={brushActive}
          renderNonce={renderNonce}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onCanvasReady={(c) => {
            outputCanvasRef.current = c;
          }}
          onBrushStroke={() => setHasStrokes(true)}
        />
      </div>

      <LabControls
        layers={layers}
        colorConfig={colorConfig}
        activePresetId={activePresetId}
        brushConfig={brushConfig}
        brushActive={brushActive}
        hasBrushStrokes={hasStrokes}
        onSelectPreset={handleSelectPreset}
        onRandomize={handleRandomize}
        onResetAll={handleResetAll}
        onExportPng={handleExportPng}
        onUseTestPattern={() => {
          sourceManager.renderTestPattern();
          setStatusNote('SOURCE: CALIBRATION PATTERN');
          setRenderNonce((n) => n + 1);
        }}
        onGenerateAbstract={() => {
          sourceManager.renderAbstract();
          setStatusNote('SOURCE: PROCEDURAL ABSTRACT');
          setRenderNonce((n) => n + 1);
        }}
        onUploadImage={handleUploadImage}
        onToggleBrushActive={() => setBrushActive((v) => !v)}
        onChangeBrush={(patch) => setBrushConfig((prev) => ({ ...prev, ...patch }))}
        onClearBrush={() => {
          brush.clear();
          setHasStrokes(false);
          setRenderNonce((n) => n + 1);
        }}
        onChangeColor={(patch) => {
          const next = { ...engine.getColorConfig(), ...patch };
          engine.setColorConfig(next);
          setActivePresetId(null);
          syncFromEngine();
        }}
        onAddLayer={(type: LabEffectType) => {
          engine.addLayer(type);
          setActivePresetId(null);
          syncFromEngine();
        }}
        onToggleLayer={(id) => {
          engine.toggleLayer(id);
          setActivePresetId(null);
          syncFromEngine();
        }}
        onSetLayerIntensity={(id, val) => {
          engine.setLayerIntensity(id, val);
          setActivePresetId(null);
          syncFromEngine();
        }}
        onMoveLayer={(id, dir) => {
          engine.moveLayer(id, dir);
          setActivePresetId(null);
          syncFromEngine();
        }}
        onResetLayer={(id) => {
          engine.resetLayer(id);
          setActivePresetId(null);
          syncFromEngine();
        }}
        onRemoveLayer={(id) => {
          engine.removeLayer(id);
          setActivePresetId(null);
          syncFromEngine();
        }}
      />
    </div>
  );
}

