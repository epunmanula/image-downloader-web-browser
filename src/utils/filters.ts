import type {
  FilterState,
  ImageFormat,
  ResolutionPreset,
  ScannedImage,
} from '../types/image';

export const DEFAULT_FILTERS: FilterState = {
  search: '',
  useRegex: false,
  formats: [],
  minWidth: 0,
  maxWidth: 0,
  minHeight: 0,
  maxHeight: 0,
  resolutionPreset: 'all',
  orientation: 'all',
  onlyLinks: false,
  hideDataUrls: false,
  deduplicateFilenames: false,
  sortBy: 'order',
};

export function getPresetBounds(preset: ResolutionPreset): {
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
} {
  switch (preset) {
    case 'icons':
      return { minWidth: 0, maxWidth: 128, minHeight: 0, maxHeight: 128 };
    case 'medium':
      return { minWidth: 300, maxWidth: 0, minHeight: 200, maxHeight: 0 };
    case 'hd':
      return { minWidth: 800, maxWidth: 0, minHeight: 450, maxHeight: 0 };
    case 'fhd':
      return { minWidth: 1200, maxWidth: 0, minHeight: 720, maxHeight: 0 };
    case 'all':
    default:
      return { minWidth: 0, maxWidth: 0, minHeight: 0, maxHeight: 0 };
  }
}

export function applyImageFilters(
  images: ScannedImage[],
  filters: FilterState
): ScannedImage[] {
  const query = filters.search.trim();
  let regex: RegExp | null = null;

  if (query && filters.useRegex) {
    try {
      regex = new RegExp(query, 'i');
    } catch {
      regex = null;
    }
  } else if (query && query.includes('*')) {
    // Support simple glob wildcards even when regex toggle is off
    const escaped = query
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');
    regex = new RegExp(escaped, 'i');
  }

  const lowerQuery = query.toLowerCase();

  let filtered = images.filter((img) => {
    if (filters.onlyLinks && !img.fromLink) return false;
    if (filters.hideDataUrls && img.isDataUrl) return false;

    if (filters.formats.length > 0 && !filters.formats.includes(img.format)) {
      return false;
    }

    if (filters.minWidth > 0 && img.width < filters.minWidth) return false;
    if (filters.maxWidth > 0 && img.width > filters.maxWidth) return false;
    if (filters.minHeight > 0 && img.height < filters.minHeight) return false;
    if (filters.maxHeight > 0 && img.height > filters.maxHeight) return false;

    if (filters.orientation !== 'all') {
      if (img.width === 0 || img.height === 0) return false;
      if (filters.orientation === 'landscape' && img.width <= img.height) return false;
      if (filters.orientation === 'portrait' && img.height <= img.width) return false;
      if (filters.orientation === 'square' && Math.abs(img.width - img.height) > 4) {
        return false;
      }
    }

    if (query) {
      const haystack = `${img.filename} ${img.title || ''} ${img.url} ${img.alt} ${img.domain}`;
      if (regex) {
        if (!regex.test(haystack)) return false;
      } else if (!haystack.toLowerCase().includes(lowerQuery)) {
        return false;
      }
    }

    return true;
  });

  if (filters.deduplicateFilenames) {
    const byName = new Map<string, ScannedImage>();
    for (const img of filtered) {
      const key = img.filename.toLowerCase();
      const existing = byName.get(key);
      if (!existing || img.width * img.height > existing.width * existing.height) {
        byName.set(key, img);
      }
    }
    filtered = Array.from(byName.values());
  }

  const sorted = [...filtered];
  switch (filters.sortBy) {
    case 'largest':
      sorted.sort((a, b) => b.width * b.height - a.width * a.height);
      break;
    case 'smallest':
      sorted.sort((a, b) => a.width * a.height - b.width * b.height);
      break;
    case 'name':
      sorted.sort((a, b) => a.filename.localeCompare(b.filename));
      break;
    case 'order':
    default:
      sorted.sort((a, b) => a.order - b.order);
      break;
  }

  return sorted;
}

export function computeFormatCounts(
  images: ScannedImage[]
): Partial<Record<ImageFormat, number>> {
  const counts: Partial<Record<ImageFormat, number>> = {};
  for (const img of images) {
    counts[img.format] = (counts[img.format] || 0) + 1;
  }
  return counts;
}
