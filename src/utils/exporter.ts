import JSZip from 'jszip';
import type {
  DownloadSettings,
  ExportFormatMode,
  ImageFormat,
  ScannedImage,
} from '../types/image';
import { applyPattern, formatDownloadPath, splitFilename } from './filename';

export interface ZipBuildResult {
  blob: Blob;
  added: number;
  skipped: number;
  failedUrls: string[];
}

export async function fetchImageBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return await response.blob();
}

export async function probeImageSize(url: string): Promise<number | null> {
  if (url.startsWith('data:')) {
    const commaIdx = url.indexOf(',');
    if (commaIdx === -1) return null;
    const payload = url.slice(commaIdx + 1);
    if (url.slice(0, commaIdx).includes(';base64')) {
      return Math.floor((payload.length * 3) / 4);
    }
    return new Blob([decodeURIComponent(payload)]).size;
  }

  try {
    const res = await fetch(url, { method: 'HEAD' });
    const len = res.headers.get('content-length');
    if (len) {
      const num = parseInt(len, 10);
      return Number.isFinite(num) ? num : null;
    }
  } catch {
    // ignore probe errors
  }
  return null;
}

export function resolveConversionTarget(
  format: ImageFormat,
  mode: ExportFormatMode
): 'jpeg' | 'png' | null {
  if (mode === 'original' || format === 'svg' || format === 'gif') {
    return null;
  }
  if (mode === 'avif-to-jpg') {
    return format === 'avif' ? 'jpeg' : null;
  }
  if (mode === 'windows-safe') {
    return format === 'avif' || format === 'webp' || format === 'unknown'
      ? 'jpeg'
      : null;
  }
  if (mode === 'all-jpg') {
    return format === 'jpg' ? null : 'jpeg';
  }
  if (mode === 'all-png') {
    return format === 'png' ? null : 'png';
  }
  return null;
}

async function loadImageViaBlob(url: string): Promise<{ element: HTMLImageElement; revoke: () => void }> {
  const blob = await fetchImageBlob(url);
  const objectUrl = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ element: img, revoke: () => URL.revokeObjectURL(objectUrl) });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image'));
    };
    img.src = objectUrl;
  });
}

export async function renderToFormatDataUrl(
  url: string,
  targetFormat: 'png' | 'jpeg' | 'webp',
  quality = 0.94
): Promise<string> {
  const { element, revoke } = await loadImageViaBlob(url);
  try {
    const width = element.naturalWidth || element.width || 512;
    const height = element.naturalHeight || element.height || 512;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    if (targetFormat === 'jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(element, 0, 0, width, height);
    return canvas.toDataURL(`image/${targetFormat}`, quality);
  } finally {
    revoke();
  }
}

export async function renderToFormatBlob(
  url: string,
  targetFormat: 'png' | 'jpeg' | 'webp',
  quality = 0.94
): Promise<Blob> {
  const { element, revoke } = await loadImageViaBlob(url);
  try {
    const width = element.naturalWidth || element.width || 512;
    const height = element.naturalHeight || element.height || 512;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    if (targetFormat === 'jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(element, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Canvas encoding failed'))),
        `image/${targetFormat}`,
        quality
      );
    });
  } finally {
    revoke();
  }
}

export async function prepareDownloadItem(
  image: ScannedImage,
  index: number,
  settings: DownloadSettings
): Promise<{ url: string; filename: string; converted: boolean }> {
  const target = resolveConversionTarget(image.format, settings.exportFormat);
  if (!target) {
    return {
      url: image.url,
      filename: formatDownloadPath(image, index, settings),
      converted: false,
    };
  }

  try {
    const dataUrl = await renderToFormatDataUrl(image.url, target, 0.94);
    const ext = target === 'jpeg' ? 'jpg' : 'png';
    return {
      url: dataUrl,
      filename: formatDownloadPath(image, index, settings, ext),
      converted: true,
    };
  } catch {
    return {
      url: image.url,
      filename: formatDownloadPath(image, index, settings),
      converted: false,
    };
  }
}

export async function buildZipArchive(
  images: ScannedImage[],
  settings: DownloadSettings,
  onProgress?: (done: number, total: number) => void
): Promise<ZipBuildResult> {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  let added = 0;
  let skipped = 0;
  const failedUrls: string[] = [];

  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    try {
      const target = resolveConversionTarget(img.format, settings.exportFormat);
      let blob: Blob;
      let overrideExt: string | undefined;

      if (target) {
        try {
          blob = await renderToFormatBlob(img.url, target, 0.94);
          overrideExt = target === 'jpeg' ? 'jpg' : 'png';
        } catch {
          blob = await fetchImageBlob(img.url);
        }
      } else {
        blob = await fetchImageBlob(img.url);
      }

      let entryName = applyPattern(settings.filenamePattern, img, i, overrideExt);

      // Deduplicate filenames inside the ZIP archive
      if (usedNames.has(entryName.toLowerCase())) {
        const { base, ext } = splitFilename(entryName, overrideExt || img.extension);
        let counter = 2;
        while (usedNames.has(`${base}_${counter}.${ext}`.toLowerCase())) {
          counter += 1;
        }
        entryName = `${base}_${counter}.${ext}`;
      }

      usedNames.add(entryName.toLowerCase());
      zip.file(entryName, blob);
      added += 1;
    } catch {
      skipped += 1;
      failedUrls.push(img.url);
    }

    onProgress?.(i + 1, images.length);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  return { blob, added, skipped, failedUrls };
}

export async function copyImageToClipboard(url: string): Promise<void> {
  const pngBlob = await renderToFormatBlob(url, 'png', 1);
  await navigator.clipboard.write([
    new ClipboardItem({ 'image/png': pngBlob }),
  ]);
}
