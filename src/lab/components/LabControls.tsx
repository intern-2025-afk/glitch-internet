import { useRef, type ChangeEvent, type CSSProperties } from 'react';
import { DitherHoldButton } from '@/components/DitherHoldButton';
import type { LabColorConfig, LabEffectLayer, LabEffectType } from '@/engines/GlitchEffectEngine';
import { LAB_PRESETS } from '@/lab/PresetManager';
import { LAB_EFFECT_CATALOG, type BrushConfig, type BrushMode } from '@/lab/types';
import { computeSliderPercent } from '@/utils/instrumentMath';

interface LabControlsProps {
  layers: readonly LabEffectLayer[];
  colorConfig: LabColorConfig;
  activePresetId: string | null;
  brushConfig: BrushConfig;
  brushActive: boolean;
  hasBrushStrokes: boolean;
  onSelectPreset: (presetId: string) => void;
  onRandomize: () => void;
  onResetAll: () => void;
  onExportPng: () => void;
  onUseTestPattern: () => void;
  onGenerateAbstract: () => void;
  onUploadImage: (file: File) => void;
  onToggleBrushActive: () => void;
  onChangeBrush: (patch: Partial<BrushConfig>) => void;
  onClearBrush: () => void;
  onChangeColor: (patch: Partial<LabColorConfig>) => void;
  onAddLayer: (type: LabEffectType) => void;
  onToggleLayer: (id: string) => void;
  onSetLayerIntensity: (id: string, intensity: number) => void;
  onMoveLayer: (id: string, dir: -1 | 1) => void;
  onResetLayer: (id: string) => void;
  onRemoveLayer: (id: string) => void;
}

const BRUSH_MODES: readonly BrushMode[] = ['smear', 'chromatic', 'corrupt', 'eraser'];

export function LabControls({
  layers,
  colorConfig,
  activePresetId,
  brushConfig,
  brushActive,
  hasBrushStrokes,
  onSelectPreset,
  onRandomize,
  onResetAll,
  onExportPng,
  onUseTestPattern,
  onGenerateAbstract,
  onUploadImage,
  onToggleBrushActive,
  onChangeBrush,
  onClearBrush,
  onChangeColor,
  onAddLayer,
  onToggleLayer,
  onSetLayerIntensity,
  onMoveLayer,
  onResetLayer,
  onRemoveLayer,
}: LabControlsProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addSelectRef = useRef<HTMLSelectElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadImage(file);
      e.target.value = '';
    }
  };

  return (
    <aside className="lab-controls" aria-label="Glitch Lab controls">
      {/* Top Action Strip */}
      <div className="lab-section">
        <div className="lab-section__head">
          <span className="app-badge app-badge--phosphor">PIPELINE ACTIONS</span>
        </div>
        <div className="lab-btn-row">
          <button type="button" className="app-btn app-btn--active" onClick={onRandomize}>
            RANDOMIZE
          </button>
          <DitherHoldButton
            label="RESET"
            holdingLabel="RESETTING..."
            armedLabel="CONFIRM RESET"
            onConfirm={onResetAll}
          />
          <button type="button" className="app-btn app-btn--active" onClick={onExportPng}>
            EXPORT PNG
          </button>
        </div>
      </div>

      {/* Input Sources */}
      <div className="lab-section">
        <div className="lab-section__head">
          <span className="app-badge">INPUT SOURCE (LOCAL ONLY)</span>
        </div>
        <div className="lab-btn-row">
          <button type="button" className="app-btn" onClick={onUseTestPattern}>
            TEST PATTERN
          </button>
          <button type="button" className="app-btn" onClick={onGenerateAbstract}>
            GEN ABSTRACT
          </button>
          <button
            type="button"
            className="app-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            UPLOAD IMAGE
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="lab-file-input"
            aria-label="Upload local image file"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {/* Presets */}
      <div className="lab-section">
        <div className="lab-section__head">
          <span className="app-badge">PRESETS ({LAB_PRESETS.length})</span>
        </div>
        <div className="lab-preset-grid">
          {LAB_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`app-btn ${activePresetId === preset.id ? 'app-btn--active' : ''}`}
              title={preset.description}
              onClick={() => onSelectPreset(preset.id)}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Distortion Brush */}
      <div className="lab-section">
        <div className="lab-section__head">
          <span className="app-badge">DISTORTION BRUSH</span>
          <div className="lab-btn-row">
            <button
              type="button"
              className={`app-btn notch-toggle ${brushActive ? 'app-btn--active' : ''}`}
              aria-pressed={brushActive}
              onClick={onToggleBrushActive}
            >
              {brushActive ? 'ARMED' : 'OFF'}
            </button>
            <button
              type="button"
              className="app-btn"
              disabled={!hasBrushStrokes}
              onClick={onClearBrush}
            >
              CLEAR BRUSH
            </button>
          </div>
        </div>

        <div className="lab-btn-row">
          {BRUSH_MODES.map((m) => (
            <button
              key={m}
              type="button"
              className={`app-btn ${brushConfig.mode === m ? 'app-btn--active' : ''}`}
              onClick={() => onChangeBrush({ mode: m })}
            >
              {m.toUpperCase()}
            </button>
          ))}
        </div>

        <label className="lab-slider-row">
          <span>SIZE: {brushConfig.size}px</span>
          <input
            type="range"
            className="inst-range"
            style={{ '--slider-pct': computeSliderPercent(brushConfig.size, 12, 140) } as CSSProperties}
            min={12}
            max={140}
            step={2}
            aria-label="Brush size in pixels"
            value={brushConfig.size}
            onChange={(e) => onChangeBrush({ size: Number(e.target.value) })}
          />
        </label>

        <label className="lab-slider-row">
          <span>INTENSITY: {Math.round(brushConfig.intensity * 100)}%</span>
          <input
            type="range"
            className="inst-range"
            style={{ '--slider-pct': computeSliderPercent(brushConfig.intensity, 0.05, 1) } as CSSProperties}
            min={0.05}
            max={1}
            step={0.05}
            aria-label="Brush intensity"
            value={brushConfig.intensity}
            onChange={(e) => onChangeBrush({ intensity: Number(e.target.value) })}
          />
        </label>

        <label className="lab-slider-row">
          <span>FALLOFF: {Math.round(brushConfig.falloff * 100)}%</span>
          <input
            type="range"
            className="inst-range"
            style={{ '--slider-pct': computeSliderPercent(brushConfig.falloff, 0, 1) } as CSSProperties}
            min={0}
            max={1}
            step={0.05}
            aria-label="Brush falloff"
            value={brushConfig.falloff}
            onChange={(e) => onChangeBrush({ falloff: Number(e.target.value) })}
          />
        </label>
      </div>

      {/* Color Controls */}
      <div className="lab-section">
        <div className="lab-section__head">
          <span className="app-badge">COLOR GRADE</span>
          <input
            type="color"
            aria-label="Accent color"
            className="lab-color-picker"
            value={colorConfig.accentHex}
            onChange={(e) => onChangeColor({ accentHex: e.target.value })}
          />
        </div>

        <label className="lab-slider-row">
          <span>TINT BIAS: {colorConfig.tintBias.toFixed(2)}</span>
          <input
            type="range"
            className="inst-range"
            style={{ '--slider-pct': computeSliderPercent(colorConfig.tintBias, -0.6, 0.6) } as CSSProperties}
            min={-0.6}
            max={0.6}
            step={0.05}
            aria-label="Tint bias"
            value={colorConfig.tintBias}
            onChange={(e) => onChangeColor({ tintBias: Number(e.target.value) })}
          />
        </label>

        <label className="lab-slider-row">
          <span>SATURATION: {colorConfig.saturation.toFixed(2)}x</span>
          <input
            type="range"
            className="inst-range"
            style={{ '--slider-pct': computeSliderPercent(colorConfig.saturation, 0, 2) } as CSSProperties}
            min={0}
            max={2}
            step={0.05}
            aria-label="Color saturation"
            value={colorConfig.saturation}
            onChange={(e) => onChangeColor({ saturation: Number(e.target.value) })}
          />
        </label>
      </div>

      {/* Effect Layer Stack */}
      <div className="lab-section">
        <div className="lab-section__head">
          <span className="app-badge app-badge--phosphor">EFFECT LAYERS ({layers.length})</span>
        </div>

        <div className="lab-add-row">
          <select
            ref={addSelectRef}
            aria-label="Select effect to add"
            className="lab-select"
            defaultValue={LAB_EFFECT_CATALOG[0]!.type}
          >
            {LAB_EFFECT_CATALOG.map((meta) => (
              <option key={meta.type} value={meta.type}>
                {meta.label} [{meta.category}]
              </option>
            ))}
          </select>
          <button
            type="button"
            className="app-btn app-btn--active"
            onClick={() => {
              const val = addSelectRef.current?.value as LabEffectType | undefined;
              if (val) onAddLayer(val);
            }}
          >
            + ADD LAYER
          </button>
        </div>

        <div className="lab-layers">
          {layers.map((layer, idx) => {
            const meta = LAB_EFFECT_CATALOG.find((m) => m.type === layer.type);
            return (
              <div
                key={layer.id}
                className={`lab-layer ${layer.enabled ? 'lab-layer--enabled' : ''}`}
              >
                <div className="lab-layer__top">
                  <button
                    type="button"
                    className={`app-btn notch-toggle ${layer.enabled ? 'app-btn--active' : ''}`}
                    aria-pressed={layer.enabled}
                    onClick={() => onToggleLayer(layer.id)}
                  >
                    {layer.enabled ? 'ON' : 'OFF'}
                  </button>
                  <span className="lab-layer__name">{meta?.label ?? layer.type}</span>
                  <div className="lab-layer__order">
                    <button
                      type="button"
                      className="app-btn"
                      aria-label={`Move ${meta?.label ?? layer.type} up`}
                      disabled={idx === 0}
                      onClick={() => onMoveLayer(layer.id, -1)}
                    >
                      ^
                    </button>
                    <button
                      type="button"
                      className="app-btn"
                      aria-label={`Move ${meta?.label ?? layer.type} down`}
                      disabled={idx === layers.length - 1}
                      onClick={() => onMoveLayer(layer.id, 1)}
                    >
                      v
                    </button>
                    <button
                      type="button"
                      className="app-btn"
                      title="Reset effect"
                      onClick={() => onResetLayer(layer.id)}
                    >
                      RST
                    </button>
                    <button
                      type="button"
                      className="app-btn"
                      aria-label={`Remove ${meta?.label ?? layer.type}`}
                      onClick={() => onRemoveLayer(layer.id)}
                    >
                      x
                    </button>
                  </div>
                </div>

                <label className="lab-slider-row">
                  <span>{Math.round(layer.intensity * 100)}%</span>
                  <input
                    type="range"
                    className="inst-range"
                    style={{ '--slider-pct': computeSliderPercent(layer.intensity, 0, 1) } as CSSProperties}
                    min={0}
                    max={1}
                    step={0.02}
                    value={layer.intensity}
                    aria-label={`${meta?.label ?? layer.type} intensity`}
                    onChange={(e) => onSetLayerIntensity(layer.id, Number(e.target.value))}
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

