import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, AlertCircle } from 'lucide-react';
import type { EmmESettings, FilterState, ScannedImage } from './types/image';
import {
  DEFAULT_FILTERS,
  applyImageFilters,
  computeFormatCounts,
} from './utils/filters';
import { formatZipFilename } from './utils/filename';
import { buildZipArchive, prepareDownloadItem } from './utils/exporter';
import {
  DEFAULT_SETTINGS,
  downloadBatchFiles,
  downloadSingleFile,
  loadSettings,
  openSidePanelView,
  saveSettings,
  scanActiveTab,
} from './utils/chromeBridge';
import { HeaderBar } from './components/HeaderBar';
import { FilterBar } from './components/FilterBar';
import { ImageCard } from './components/ImageCard';
import { LightboxModal } from './components/LightboxModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { ActionDock } from './components/ActionDock';

export const App: React.FC = () => {
  const isSidePanel = useMemo(
    () => document.body.classList.contains('emme-sidepanel'),
    []
  );

  const [settings, setSettings] = useState<EmmESettings>(DEFAULT_SETTINGS);
  const [images, setImages] = useState<ScannedImage[]>([]);
  const [pageDomain, setPageDomain] = useState<string>('scanning...');
  const [warning, setWarning] = useState<string | null>(null);
  const [scanning, setScanning] = useState<boolean>(true);
  const [scrolling, setScrolling] = useState<boolean>(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [inspectedImage, setInspectedImage] = useState<ScannedImage | null>(null);
  const [busyMode, setBusyMode] = useState<'idle' | 'downloading' | 'zipping'>('idle');
  const [progressText, setProgressText] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);

  const lastClickedIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const runScan = useCallback(async (autoScroll = false) => {
    if (autoScroll) setScrolling(true);
    setScanning(true);
    setWarning(null);
    try {
      const result = await scanActiveTab(autoScroll);
      setImages(result.images);
      setPageDomain(result.pageDomain);
      if (result.warning) setWarning(result.warning);
      // Keep only selections that still exist
      const validIds = new Set(result.images.map((img) => img.id));
      setSelectedIds((prev) => {
        const next = new Set<string>();
        prev.forEach((id) => {
          if (validIds.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err) {
      setWarning(err instanceof Error ? err.message : 'Unable to scan this page.');
      setImages([]);
    } finally {
      setScanning(false);
      setScrolling(false);
    }
  }, []);

  useEffect(() => {
    loadSettings().then((loaded) => setSettings(loaded));
    runScan(false);
  }, [runScan]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  const updateSettings = useCallback((next: EmmESettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const formatCounts = useMemo(() => computeFormatCounts(images), [images]);
  const filteredImages = useMemo(
    () => applyImageFilters(images, filters),
    [images, filters]
  );

  const selectedFilteredImages = useMemo(
    () => filteredImages.filter((img) => selectedIds.has(img.id)),
    [filteredImages, selectedIds]
  );

  const handleToggleSelect = useCallback(
    (id: string, shiftKey: boolean) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (shiftKey && lastClickedIdRef.current) {
          const anchorIdx = filteredImages.findIndex((i) => i.id === lastClickedIdRef.current);
          const targetIdx = filteredImages.findIndex((i) => i.id === id);
          if (anchorIdx !== -1 && targetIdx !== -1) {
            const [start, end] = anchorIdx < targetIdx ? [anchorIdx, targetIdx] : [targetIdx, anchorIdx];
            const shouldSelect = !prev.has(id);
            for (let idx = start; idx <= end; idx++) {
              if (shouldSelect) next.add(filteredImages[idx].id);
              else next.delete(filteredImages[idx].id);
            }
            return next;
          }
        }

        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      lastClickedIdRef.current = id;
    },
    [filteredImages]
  );

  const handleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredImages.forEach((img) => next.add(img.id));
      return next;
    });
  };

  const handleSelectNone = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredImages.forEach((img) => next.delete(img.id));
      return next;
    });
  };

  const handleInvertSelection = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredImages.forEach((img) => {
        if (next.has(img.id)) next.delete(img.id);
        else next.add(img.id);
      });
      return next;
    });
  };

  const handleQuickDownload = async (image: ScannedImage) => {
    try {
      const idx = filteredImages.findIndex((i) => i.id === image.id);
      const item = await prepareDownloadItem(image, Math.max(0, idx), settings.download);
      await downloadSingleFile(item.url, item.filename, settings.download.conflictAction);
      notify(
        item.converted
          ? `Converted & saved ${item.filename.split('/').pop()}`
          : `Saved ${image.filename}`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save image');
    }
  };

  const handleCopyUrl = async (url: string) => {
    await navigator.clipboard.writeText(url);
    notify('Copied image URL');
  };

  const handleDownloadSelected = async () => {
    if (selectedFilteredImages.length === 0) return;
    setBusyMode('downloading');
    setProgressText(`Preparing 0 / ${selectedFilteredImages.length}...`);

    try {
      const items: Array<{ url: string; filename: string }> = [];
      let convertedCount = 0;
      for (let i = 0; i < selectedFilteredImages.length; i++) {
        const prepared = await prepareDownloadItem(
          selectedFilteredImages[i],
          i,
          settings.download
        );
        if (prepared.converted) convertedCount += 1;
        items.push({ url: prepared.url, filename: prepared.filename });
        setProgressText(`Preparing ${i + 1} / ${selectedFilteredImages.length}...`);
      }

      setProgressText(`Downloading ${items.length} images...`);
      const summary = await downloadBatchFiles(items, settings.download.conflictAction);
      if (summary.failed > 0) {
        notify(`Saved ${summary.started}, ${summary.failed} failed`);
      } else if (convertedCount > 0) {
        notify(`Saved ${summary.started} images (${convertedCount} converted to JPG/PNG)`);
      } else {
        notify(`Started ${summary.started} downloads`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Batch download failed');
    } finally {
      setBusyMode('idle');
      setProgressText('');
    }
  };

  const handleDownloadZip = async () => {
    if (selectedFilteredImages.length === 0) return;
    setBusyMode('zipping');
    setProgressText(`Packing 0 / ${selectedFilteredImages.length}...`);

    try {
      const result = await buildZipArchive(
        selectedFilteredImages,
        settings.download,
        (done, total) => setProgressText(`Packing ${done} / ${total}...`)
      );

      if (result.added === 0) {
        notify('Could not fetch selected images for ZIP');
        return;
      }

      const zipUrl = URL.createObjectURL(result.blob);
      const zipFilename = formatZipFilename(settings.download.zipExportName, pageDomain);
      const subfolder = settings.download.subfolder.trim().replace(/^\/+|\/+$/g, '');
      const fullZipPath = subfolder ? `${subfolder}/${zipFilename}` : zipFilename;

      try {
        await downloadSingleFile(zipUrl, fullZipPath, 'uniquify');
        notify(
          result.skipped > 0
            ? `ZIP saved (${result.added} packed, ${result.skipped} skipped)`
            : `ZIP saved (${result.added} images)`
        );
      } finally {
        setTimeout(() => URL.revokeObjectURL(zipUrl), 15000);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ZIP export failed');
    } finally {
      setBusyMode('idle');
      setProgressText('');
    }
  };

  return (
    <div className={`emme-shell ${isSidePanel ? 'is-sidepanel' : 'is-popup'}`}>
      <HeaderBar
        pageDomain={pageDomain}
        totalCount={images.length}
        filteredCount={filteredImages.length}
        scanning={scanning}
        scrolling={scrolling}
        isSidePanel={isSidePanel}
        theme={settings.theme}
        settingsOpen={settingsOpen}
        onRescan={() => runScan(false)}
        onScrollAndScan={() => runScan(true)}
        onOpenSidePanel={() => {
          openSidePanelView();
          window.close();
        }}
        onToggleTheme={() =>
          updateSettings({
            ...settings,
            theme: settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onToggleSettings={() => setSettingsOpen((prev) => !prev)}
      />

      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        sampleImage={filteredImages[0] || images[0]}
        pageDomain={pageDomain}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <FilterBar
        filters={filters}
        formatCounts={formatCounts}
        columns={settings.columns}
        filteredCount={filteredImages.length}
        selectedCount={selectedFilteredImages.length}
        onChangeFilters={setFilters}
        onChangeColumns={(columns) => updateSettings({ ...settings, columns })}
        onSelectAll={handleSelectAll}
        onSelectNone={handleSelectNone}
        onInvertSelection={handleInvertSelection}
        onResetFilters={() => setFilters(DEFAULT_FILTERS)}
      />

      {warning && (
        <div className="emme-banner">
          <AlertCircle size={14} />
          <span>{warning}</span>
        </div>
      )}

      <main className="emme-grid-scroll">
        {scanning && images.length === 0 ? (
          <div className="emme-empty-state">
            <div className="emme-spinner" />
            <p>Scanning webpage for images...</p>
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="emme-empty-state">
            <ImageIcon size={28} strokeWidth={1.5} />
            <p>
              {images.length === 0
                ? 'No images detected on this page yet. Try Deep Scan to load lazy images.'
                : 'No images match your current filters.'}
            </p>
            {images.length > 0 && (
              <button
                type="button"
                className="emme-btn-secondary"
                onClick={() => setFilters(DEFAULT_FILTERS)}
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className={`emme-grid cols-${settings.columns}`}>
            {filteredImages.map((img) => (
              <ImageCard
                key={img.id}
                image={img}
                selected={selectedIds.has(img.id)}
                showDimensions={settings.showDimensions}
                onToggleSelect={handleToggleSelect}
                onInspect={setInspectedImage}
                onQuickDownload={handleQuickDownload}
                onCopyUrl={handleCopyUrl}
              />
            ))}
          </div>
        )}
      </main>

      <ActionDock
        selectedCount={selectedFilteredImages.length}
        subfolder={settings.download.subfolder}
        exportFormat={settings.download.exportFormat}
        busyMode={busyMode}
        progressText={progressText}
        onChangeExportFormat={(exportFormat) =>
          updateSettings({
            ...settings,
            download: { ...settings.download, exportFormat },
          })
        }
        onDownloadSelected={handleDownloadSelected}
        onDownloadZip={handleDownloadZip}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <LightboxModal
        image={inspectedImage}
        images={filteredImages}
        downloadSettings={settings.download}
        onClose={() => setInspectedImage(null)}
        onSelectImage={setInspectedImage}
        onNotify={notify}
      />

      {toast && (
        <div className="emme-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
};
