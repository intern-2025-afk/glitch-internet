export interface ExportManager {
  exportPng(canvas: HTMLCanvasElement, prefix?: string): boolean;
}

export function createExportManager(): ExportManager {
  return {
    exportPng(canvas, prefix = 'glitch-lab') {
      if (typeof document === 'undefined') return false;
      try {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const filename = `${prefix}-${stamp}.png`;
        canvas.toBlob((blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 'image/png');
        return true;
      } catch {
        return false;
      }
    },
  };
}

