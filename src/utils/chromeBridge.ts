import type {
  BatchDownloadRequest,
  EmmESettings,
  ScannedImage,
  SingleDownloadRequest,
} from '../types/image';
import { DEFAULT_DOWNLOAD_SETTINGS } from './filename';

const SETTINGS_KEY = 'emme_settings_v1';

export const DEFAULT_SETTINGS: EmmESettings = {
  theme: 'dark',
  columns: 3,
  showDimensions: true,
  download: DEFAULT_DOWNLOAD_SETTINGS,
};

export function isExtensionEnvironment(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
}

export async function loadSettings(): Promise<EmmESettings> {
  if (!isExtensionEnvironment() || !chrome.storage?.local) {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          download: { ...DEFAULT_DOWNLOAD_SETTINGS, ...(parsed.download || {}) },
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  }

  return new Promise((resolve) => {
    chrome.storage.local.get(SETTINGS_KEY, (data) => {
      const stored = data?.[SETTINGS_KEY] as Partial<EmmESettings> | undefined;
      if (!stored) {
        resolve(DEFAULT_SETTINGS);
        return;
      }
      resolve({
        ...DEFAULT_SETTINGS,
        ...stored,
        download: { ...DEFAULT_DOWNLOAD_SETTINGS, ...(stored.download || {}) },
      });
    });
  });
}

export async function saveSettings(settings: EmmESettings): Promise<void> {
  if (!isExtensionEnvironment() || !chrome.storage?.local) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    return;
  }
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

export interface ScanResult {
  images: ScannedImage[];
  pageTitle: string;
  pageUrl: string;
  pageDomain: string;
  warning?: string;
}

const DEMO_IMAGES: ScannedImage[] = [
  {
    id: 'demo-1',
    url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=85',
    filename: 'alpine_valley_sunset.jpg',
    extension: 'jpg',
    format: 'jpg',
    width: 1600,
    height: 1067,
    source: 'srcset',
    alt: 'Alpine valley landscape at golden hour',
    fromLink: true,
    isDataUrl: false,
    domain: 'images.unsplash.com',
    order: 0,
  },
  {
    id: 'demo-2',
    url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1400&q=85',
    filename: 'starry_mountain_peak.jpg',
    extension: 'jpg',
    format: 'jpg',
    width: 1400,
    height: 933,
    source: 'img',
    alt: 'Snowy mountain ridge under starry sky',
    fromLink: false,
    isDataUrl: false,
    domain: 'images.unsplash.com',
    order: 1,
  },
  {
    id: 'demo-3',
    url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=900&q=85',
    filename: 'studio_neon_portrait.webp',
    extension: 'webp',
    format: 'webp',
    width: 900,
    height: 1200,
    source: 'background',
    alt: 'Minimalist ocean cliff twilight',
    fromLink: false,
    isDataUrl: false,
    domain: 'images.unsplash.com',
    order: 2,
  },
  {
    id: 'demo-4',
    url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" rx="48" fill="#0f172a"/><circle cx="120" cy="120" r="68" fill="none" stroke="#2dd4bf" stroke-width="14"/><circle cx="120" cy="120" r="24" fill="#2dd4bf"/></svg>'),
    filename: 'emme_aperture_badge.svg',
    extension: 'svg',
    format: 'svg',
    width: 240,
    height: 240,
    source: 'svg',
    alt: 'EmmE Aperture Vector Mark',
    fromLink: false,
    isDataUrl: true,
    domain: 'demo.emme.local',
    order: 3,
  },
];

export async function scanActiveTab(autoScroll = false): Promise<ScanResult> {
  if (!isExtensionEnvironment() || !chrome.tabs || !chrome.scripting) {
    return {
      images: DEMO_IMAGES,
      pageTitle: 'EmmE Studio Preview Mode',
      pageUrl: 'https://demo.emme.local/gallery',
      pageDomain: 'demo.emme.local',
      warning: 'Running outside Chrome extension context — showing preview gallery.',
    };
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error('No active browser tab found.');
  }

  const pageUrl = tab.url || '';
  const pageTitle = tab.title || 'Active Tab';
  let pageDomain = 'page';
  try {
    pageDomain = new URL(pageUrl).hostname || 'page';
  } catch {
    pageDomain = 'page';
  }

  if (
    pageUrl.startsWith('chrome://') ||
    pageUrl.startsWith('edge://') ||
    pageUrl.startsWith('chrome-extension://') ||
    pageUrl.startsWith('about:')
  ) {
    return {
      images: [],
      pageTitle,
      pageUrl,
      pageDomain,
      warning: 'Browser internal pages cannot be scanned due to Chrome security restrictions. Open any normal website to scan images.',
    };
  }

  if (autoScroll) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: async () => {
          const originalY = window.scrollY;
          const maxScroll = Math.min(document.documentElement.scrollHeight, 12000);
          const step = Math.max(window.innerHeight * 0.8, 500);
          for (let y = 0; y <= maxScroll; y += step) {
            window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
            await new Promise((r) => setTimeout(r, 160));
          }
          window.scrollTo({ top: originalY, behavior: 'instant' as ScrollBehavior });
          await new Promise((r) => setTimeout(r, 180));
        },
      });
    } catch {
      // Proceed to scan even if scroll helper fails
    }
  }

  const injectionResults = await chrome.scripting.executeScript({
    target: { tabId: tab.id, allFrames: true },
    files: ['scanner.js'],
  });

  const merged = new Map<string, ScannedImage>();
  let orderCounter = 0;

  for (const frameResult of injectionResults) {
    const items = frameResult?.result as ScannedImage[] | undefined;
    if (!Array.isArray(items)) continue;
    for (const item of items) {
      const existing = merged.get(item.url);
      if (!existing) {
        merged.set(item.url, { ...item, order: orderCounter++ });
      } else if (item.width * item.height > existing.width * existing.height) {
        merged.set(item.url, {
          ...item,
          order: existing.order,
          fromLink: existing.fromLink || item.fromLink,
          alt: existing.alt || item.alt,
        });
      }
    }
  }

  return {
    images: Array.from(merged.values()),
    pageTitle,
    pageUrl,
    pageDomain,
  };
}

export async function downloadSingleFile(
  url: string,
  filename: string,
  conflictAction: 'uniquify' | 'overwrite' | 'prompt' = 'uniquify'
): Promise<void> {
  if (!isExtensionEnvironment()) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.split('/').pop() || 'emme-image';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  const req: SingleDownloadRequest = {
    type: 'DOWNLOAD_SINGLE',
    url,
    filename,
    conflictAction,
  };

  const response = await chrome.runtime.sendMessage(req);
  if (!response?.ok) {
    throw new Error(response?.error || 'Download failed');
  }
}

export async function downloadBatchFiles(
  items: Array<{ url: string; filename: string }>,
  conflictAction: 'uniquify' | 'overwrite' | 'prompt'
): Promise<{ started: number; failed: number; errors: string[] }> {
  if (!isExtensionEnvironment()) {
    for (const item of items.slice(0, 3)) {
      await downloadSingleFile(item.url, item.filename, conflictAction);
    }
    return { started: items.length, failed: 0, errors: [] };
  }

  const req: BatchDownloadRequest = {
    type: 'DOWNLOAD_BATCH',
    items,
    conflictAction,
  };

  const response = await chrome.runtime.sendMessage(req);
  if (!response?.ok) {
    throw new Error(response?.error || 'Batch download failed');
  }

  return {
    started: response.started || 0,
    failed: response.failed || 0,
    errors: response.errors || [],
  };
}

export async function openSidePanelView(): Promise<void> {
  if (!isExtensionEnvironment()) return;
  const currentWindow = await chrome.windows.getCurrent();
  await chrome.runtime.sendMessage({
    type: 'OPEN_SIDEPANEL',
    windowId: currentWindow.id,
  });
}
