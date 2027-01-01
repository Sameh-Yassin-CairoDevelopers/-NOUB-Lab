/**
 * Client-side background removal utility for studio logos and sponsor product packaging.
 * Converts uploaded PNG/JPG images with white backgrounds into clean, anti-aliased transparent cutouts
 * cached in memory for both HTML5 2D Canvas (Three.js textures / WebM export) and DOM <img> tags.
 */

export type CutoutMode = 'chroma-logo' | 'flood-product';

export interface ProcessedCutout {
  canvas: HTMLCanvasElement;
  dataUrl: string;
}

const cutoutCache = new WeakMap<HTMLImageElement, Map<CutoutMode, ProcessedCutout>>();

function getCachedEntry(img: HTMLImageElement, mode: CutoutMode): ProcessedCutout | null {
  return cutoutCache.get(img)?.get(mode) ?? null;
}

function setCachedEntry(img: HTMLImageElement, mode: CutoutMode, entry: ProcessedCutout) {
  let byMode = cutoutCache.get(img);
  if (!byMode) {
    byMode = new Map<CutoutMode, ProcessedCutout>();
    cutoutCache.set(img, byMode);
  }
  byMode.set(mode, entry);
}

/**
 * Produces a transparent cutout canvas & data URL from an already-loaded HTMLImageElement.
 * - 'chroma-logo': removes neutral white/near-white pixels globally (including enclosed letters like 4/B)
 *   while feathering edges smoothly so colored marks pop on dark or colored backgrounds without halos.
 * - 'flood-product': edge flood-fills outer white studio background so white typography/details
 *   inside the product packaging remain 100% solid and intact.
 */
export function getTransparentCutout(
  img: HTMLImageElement | null | undefined,
  mode: CutoutMode = 'flood-product',
): ProcessedCutout | null {
  if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return null;
  }

  const cached = getCachedEntry(img, mode);
  if (cached) return cached;

  try {
    const maxDim = 512;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(2, Math.round(img.naturalWidth * scale));
    const h = Math.max(2, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    if (mode === 'chroma-logo') {
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        if (a === 0) continue;

        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const chroma = maxC - minC;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (lum > 205 && chroma < 32) {
          if (lum >= 240) {
            data[i + 3] = 0;
          } else {
            const t = (240 - lum) / 35; // 0..1 opacity on anti-aliased edge
            const factor = Math.max(0, Math.min(1, t));
            data[i + 3] = Math.round(a * factor);
            // Gentle de-fringe away from white
            if (factor > 0.08 && chroma > 4) {
              const boost = Math.min(1, factor);
              data[i] = Math.max(0, Math.round((r - 255 * (1 - boost)) / boost));
              data[i + 1] = Math.max(0, Math.round((g - 255 * (1 - boost)) / boost));
              data[i + 2] = Math.max(0, Math.round((b - 255 * (1 - boost)) / boost));
            }
          }
        }
      }
    } else {
      // Border-connected BFS flood fill so white artwork inside packaging stays untouched
      const visited = new Uint8Array(w * h);
      const isBg = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const isOuterWhite = (idx: number): boolean => {
        const p = idx * 4;
        if (data[p + 3] < 20) return true;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        return lum > 224 && chroma < 34;
      };

      const pushIfWhite = (idx: number) => {
        if (!visited[idx] && isOuterWhite(idx)) {
          visited[idx] = 1;
          isBg[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        pushIfWhite(x);
        pushIfWhite((h - 1) * w + x);
      }
      for (let y = 1; y < h - 1; y++) {
        pushIfWhite(y * w);
        pushIfWhite(y * w + (w - 1));
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0) pushIfWhite(idx - 1);
        if (x < w - 1) pushIfWhite(idx + 1);
        if (y > 0) pushIfWhite(idx - w);
        if (y < h - 1) pushIfWhite(idx + w);
      }

      // Clear background pixels and feather 1px boundary ring
      for (let idx = 0; idx < w * h; idx++) {
        const p = idx * 4;
        if (isBg[idx]) {
          data[p + 3] = 0;
          continue;
        }
        const x = idx % w;
        const y = (idx - x) / w;
        const touchesBg =
          (x > 0 && isBg[idx - 1]) ||
          (x < w - 1 && isBg[idx + 1]) ||
          (y > 0 && isBg[idx - w]) ||
          (y < h - 1 && isBg[idx + w]);

        if (touchesBg) {
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum > 185 && chroma < 45) {
            const fade = Math.max(0.15, Math.min(0.85, (235 - lum) / 55));
            data[p + 3] = Math.round(data[p + 3] * fade);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const entry: ProcessedCutout = {
      canvas,
      dataUrl: canvas.toDataURL('image/png'),
    };
    setCachedEntry(img, mode, entry);
    return entry;
  } catch {
    return null;
  }
}

const dataUrlPromiseCache = new Map<string, Promise<string | null>>();

/**
 * Loads an image URL and returns a transparent PNG data URL with white background removed.
 */
export function loadCutoutDataUrl(
  src: string | null | undefined,
  mode: CutoutMode = 'flood-product',
): Promise<string | null> {
  if (!src || typeof document === 'undefined') return Promise.resolve(null);
  const key = `${mode}::${src}`;
  const existing = dataUrlPromiseCache.get(key);
  if (existing) return existing;

  const promise = new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const cut = getTransparentCutout(img, mode);
      resolve(cut ? cut.dataUrl : src);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

  dataUrlPromiseCache.set(key, promise);
  return promise;
}

