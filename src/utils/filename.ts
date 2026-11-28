import type { DownloadSettings, ScannedImage } from '../types/image';

export const DEFAULT_DOWNLOAD_SETTINGS: DownloadSettings = {
  subfolder: 'EmmE',
  filenamePattern: '{name}',
  conflictAction: 'uniquify',
  zipExportName: 'emme_{domain}_{date}.zip',
  exportFormat: 'windows-safe',
};

export function sanitizeSegment(segment: string): string {
  return segment
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_')
    .replace(/\.{2,}/g, '_')
    .replace(/^[\s.]+|[\s.]+$/g, '');
}

export function sanitizeSubfolder(subfolder: string): string {
  return subfolder
    .split(/[/\\]+/)
    .map((part) => part.trim())
    .filter((part) => Boolean(part) && part !== '.' && part !== '..')
    .map((part) => sanitizeSegment(part))
    .filter(Boolean)
    .join('/');
}

export function splitFilename(filename: string, fallbackExt: string): { base: string; ext: string } {
  const clean = sanitizeSegment(filename) || 'image';
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < clean.length - 1) {
    return {
      base: clean.slice(0, dotIdx),
      ext: clean.slice(dotIdx + 1).toLowerCase(),
    };
  }
  return { base: clean, ext: fallbackExt || 'jpg' };
}

export function applyPattern(
  pattern: string,
  image: ScannedImage,
  index: number,
  overrideExt?: string
): string {
  const { base, ext } = splitFilename(image.filename, image.extension);
  const finalExt = overrideExt || ext;
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const safeDomain = sanitizeSegment(image.domain || 'page');
  const safeTitle = sanitizeSegment(image.title || image.alt || base) || base;

  const rawPattern = (pattern || '{name}').trim();
  const resolved = rawPattern
    .replace(/\{name\}/gi, base)
    .replace(/\{title\}/gi, safeTitle)
    .replace(/\{domain\}/gi, safeDomain)
    .replace(/\{index3\}/gi, String(index + 1).padStart(3, '0'))
    .replace(/\{index\}/gi, String(index + 1))
    .replace(/\{width\}/gi, String(image.width || 0))
    .replace(/\{height\}/gi, String(image.height || 0))
    .replace(/\{dims\}/gi, `${image.width || 0}x${image.height || 0}`)
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{ext\}/gi, finalExt);

  const sanitizedName = sanitizeSegment(resolved) || `emme_${index + 1}`;
  if (rawPattern.toLowerCase().includes('{ext}')) {
    return sanitizedName;
  }
  return `${sanitizedName}.${finalExt}`;
}

export function formatDownloadPath(
  image: ScannedImage,
  index: number,
  settings: DownloadSettings,
  overrideExt?: string
): string {
  const folder = sanitizeSubfolder(settings.subfolder);
  const file = applyPattern(settings.filenamePattern, image, index, overrideExt);
  return folder ? `${folder}/${file}` : file;
}

export function formatZipFilename(pattern: string, domain: string): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const safeDomain = sanitizeSegment(domain || 'page');
  const resolved = (pattern || 'emme_{domain}_{date}.zip')
    .replace(/\{domain\}/gi, safeDomain)
    .replace(/\{date\}/gi, dateStr);
  const clean = sanitizeSegment(resolved) || `emme_${safeDomain}_${dateStr}.zip`;
  return clean.toLowerCase().endsWith('.zip') ? clean : `${clean}.zip`;
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || Number.isNaN(bytes) || bytes <= 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
