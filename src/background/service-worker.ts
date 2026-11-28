import type {
  BatchDownloadRequest,
  OpenSidePanelRequest,
  SingleDownloadRequest,
} from '../types/image';

const CONTEXT_OPEN_SIDEPANEL = 'emme-open-sidepanel';
const CONTEXT_QUICK_SAVE = 'emme-quick-save-image';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_OPEN_SIDEPANEL,
      title: 'Open EmmE Image Downloader (Side Panel)',
      contexts: ['page', 'image'],
    });

    chrome.contextMenus.create({
      id: CONTEXT_QUICK_SAVE,
      title: 'Quick Save Image with EmmE',
      contexts: ['image'],
    });
  });

  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === CONTEXT_OPEN_SIDEPANEL && tab?.windowId !== undefined) {
    chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
    return;
  }

  if (info.menuItemId === CONTEXT_QUICK_SAVE && info.srcUrl) {
    const fallbackName = inferFilenameFromUrl(info.srcUrl);
    chrome.downloads.download({
      url: info.srcUrl,
      filename: `EmmE/${fallbackName}`,
      conflictAction: 'uniquify',
    });
  }
});

function inferFilenameFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const segment = parsed.pathname.split('/').filter(Boolean).pop() || 'emme_image.jpg';
    const clean = decodeURIComponent(segment).replace(/[<>:"/\\|?*]+/g, '_');
    if (/\.[a-z0-9]{2,5}$/i.test(clean)) return clean;
    return `${clean}.jpg`;
  } catch {
    return 'emme_image.jpg';
  }
}

function downloadSingle(
  url: string,
  filename: string,
  conflictAction: 'uniquify' | 'overwrite' | 'prompt' = 'uniquify'
): Promise<number> {
  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url,
        filename,
        conflictAction,
        saveAs: false,
      },
      (downloadId) => {
        if (chrome.runtime.lastError || downloadId === undefined) {
          reject(new Error(chrome.runtime.lastError?.message || 'Download failed'));
          return;
        }
        resolve(downloadId);
      }
    );
  });
}

async function handleBatchDownload(req: BatchDownloadRequest) {
  let started = 0;
  let failed = 0;
  const errors: string[] = [];

  for (let i = 0; i < req.items.length; i++) {
    const item = req.items[i];
    try {
      await downloadSingle(item.url, item.filename, req.conflictAction || 'uniquify');
      started += 1;
    } catch (err) {
      failed += 1;
      errors.push(`${item.filename}: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }

    // Gentle pacing for large batches so Chrome downloads queue stays responsive
    if ((i + 1) % 5 === 0) {
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  return { started, failed, errors };
}

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!message || typeof message !== 'object' || !('type' in message)) {
    return false;
  }

  const msg = message as BatchDownloadRequest | SingleDownloadRequest | OpenSidePanelRequest;

  if (msg.type === 'DOWNLOAD_SINGLE') {
    downloadSingle(msg.url, msg.filename, msg.conflictAction || 'uniquify')
      .then((downloadId) => sendResponse({ ok: true, downloadId }))
      .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : 'Download error' }));
    return true;
  }

  if (msg.type === 'DOWNLOAD_BATCH') {
    handleBatchDownload(msg)
      .then((summary) => sendResponse({ ok: true, ...summary }))
      .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : 'Batch error' }));
    return true;
  }

  if (msg.type === 'OPEN_SIDEPANEL') {
    const windowPromise =
      msg.windowId !== undefined
        ? Promise.resolve(msg.windowId)
        : chrome.windows.getCurrent().then((w) => w.id);

    windowPromise
      .then((windowId) => {
        if (windowId === undefined) throw new Error('No active window');
        return chrome.sidePanel.open({ windowId });
      })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : 'Side panel error' }));
    return true;
  }

  return false;
});
