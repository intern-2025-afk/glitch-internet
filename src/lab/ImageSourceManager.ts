import type { LabInputSourceKind } from './types';

export interface ImageSourceManager {
  readonly width: number;
  readonly height: number;
  readonly canvas: HTMLCanvasElement;
  getSourceKind(): LabInputSourceKind;
  getLabel(): string;
  renderTestPattern(): void;
  renderAbstract(seed?: number): void;
  loadUploadedFile(file: File): Promise<void>;
  dispose(): void;
}

export function createImageSourceManager(width = 768, height = 480): ImageSourceManager {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  let kind: LabInputSourceKind = 'test-pattern';
  let label = 'CALIBRATION PATTERN // 00';
  let objectUrl: string | null = null;

  const revokePreviousUrl = () => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  };

  const renderTestPattern = () => {
    revokePreviousUrl();
    kind = 'test-pattern';
    label = 'CALIBRATION PATTERN // 00';

    ctx.fillStyle = '#070908';
    ctx.fillRect(0, 0, width, height);

    // Fine coordinate grid
    ctx.strokeStyle = 'rgba(216, 221, 217, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
      ctx.stroke();
    }

    // SMPTE-inspired brutalist color & phosphor bars
    const bars = ['#d8ddd9', '#d99b38', '#59d8e6', '#47e68b', '#d94a56', '#333b37', '#0e1210'];
    const barW = Math.floor((width - 96) / bars.length);
    bars.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(48 + i * barW, 48, barW - 4, 72);
    });

    // Central geometric reticle & gradient sphere for sorting/aberration visibility
    const cx = width / 2;
    const cy = height / 2 + 24;
    const grad = ctx.createRadialGradient(cx - 24, cy - 24, 14, cx, cy, 128);
    grad.addColorStop(0, '#47e68b');
    grad.addColorStop(0.45, '#1d5438');
    grad.addColorStop(0.8, '#d94a56');
    grad.addColorStop(1, '#080a09');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#d8ddd9';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(48, 144, width - 96, height - 192);

    ctx.beginPath();
    ctx.arc(cx, cy, 134, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(71, 230, 139, 0.7)';
    ctx.stroke();

    // Calibration typography
    ctx.fillStyle = '#d8ddd9';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('GLITCH://LAB_REF', 66, 200);
    ctx.fillStyle = '#8c948e';
    ctx.font = '14px monospace';
    ctx.fillText('SECTOR 04 // CHROMA + LUMINANCE TEST TARGET // 768x480', 66, 224);
    ctx.fillStyle = '#47e68b';
    ctx.fillText('PORT 00 :: CARRIER LOCK [CALIBRATED]', 66, height - 66);
  };

  const renderAbstract = (seed = Math.random() * 1000) => {
    revokePreviousUrl();
    kind = 'abstract';
    label = `PROCEDURAL SYNTH #${Math.floor(seed) % 999}`;

    const rand = (() => {
      let s = Math.floor(seed * 997) + 13;
      return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
    })();

    ctx.fillStyle = '#060707';
    ctx.fillRect(0, 0, width, height);

    const palette = ['#47e68b', '#d94a56', '#d99b38', '#59d8e6', '#d8ddd9'];
    for (let i = 0; i < 28; i++) {
      const col = palette[Math.floor(rand() * palette.length)]!;
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.12 + rand() * 0.45;
      const x = rand() * width * 0.85;
      const y = rand() * height * 0.85;
      const w = 30 + rand() * 240;
      const h = 8 + rand() * 160;
      if (rand() < 0.35) {
        ctx.beginPath();
        ctx.arc(x, y, w * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, w, h);
      }
    }

    ctx.globalAlpha = 0.75;
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = palette[Math.floor(rand() * palette.length)]!;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, rand() * height);
      ctx.lineTo(width, rand() * height);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#d8ddd9';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`ANOMALY_SYNTH // ${label}`, 36, height - 36);
  };

  const loadUploadedFile = async (file: File) => {
    revokePreviousUrl();
    const url = URL.createObjectURL(file);
    objectUrl = url;

    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#060707';
        ctx.fillRect(0, 0, width, height);
        const scale = Math.min(width / img.width, height / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (width - drawW) / 2;
        const dy = (height - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        kind = 'upload';
        label = `LOCAL: ${file.name}`;
        resolve();
      };
      img.onerror = () => {
        revokePreviousUrl();
        reject(new Error('Failed to decode local image file'));
      };
      img.src = url;
    });
  };

  renderTestPattern();

  return {
    width,
    height,
    canvas,
    getSourceKind: () => kind,
    getLabel: () => label,
    renderTestPattern,
    renderAbstract,
    loadUploadedFile,
    dispose: revokePreviousUrl,
  };
}

