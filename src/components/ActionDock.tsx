import React from 'react';
import { Download, FileArchive, FolderOpen } from 'lucide-react';
import type { ExportFormatMode } from '../types/image';

interface ActionDockProps {
  selectedCount: number;
  subfolder: string;
  exportFormat: ExportFormatMode;
  busyMode: 'idle' | 'downloading' | 'zipping';
  progressText: string;
  onChangeExportFormat: (mode: ExportFormatMode) => void;
  onDownloadSelected: () => void;
  onDownloadZip: () => void;
  onOpenSettings: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  selectedCount,
  subfolder,
  exportFormat,
  busyMode,
  progressText,
  onChangeExportFormat,
  onDownloadSelected,
  onDownloadZip,
  onOpenSettings,
}) => {
  const isBusy = busyMode !== 'idle';

  return (
    <footer className="emme-dock">
      <div className="emme-dock-info">
        <div className="emme-dock-count">
          {isBusy ? (
            <span className="emme-dock-progress">{progressText}</span>
          ) : selectedCount > 0 ? (
            <>
              <strong>{selectedCount}</strong> image{selectedCount === 1 ? '' : 's'} selected
            </>
          ) : (
            <span className="emme-muted">Select images to download</span>
          )}
        </div>

        <button
          type="button"
          className="emme-folder-pill"
          onClick={onOpenSettings}
          title="Change save subfolder or naming template"
        >
          <FolderOpen size={11} />
          <span>{subfolder ? `Downloads/${subfolder}` : 'Downloads/'}</span>
        </button>
      </div>

      <div className="emme-dock-actions">
        <select
          className="emme-select-compact emme-format-mode-select"
          value={exportFormat}
          disabled={isBusy}
          onChange={(e) => onChangeExportFormat(e.target.value as ExportFormatMode)}
          title="Output file format (Win-Safe converts AVIF & WEBP to JPG so Windows Photos opens them)"
          aria-label="Export file format"
        >
          <option value="windows-safe">Win-Safe (JPG)</option>
          <option value="avif-to-jpg">AVIF → JPG</option>
          <option value="all-jpg">All → JPG</option>
          <option value="all-png">All → PNG</option>
          <option value="original">Original Format</option>
        </select>

        <button
          type="button"
          className="emme-btn-secondary"
          disabled={selectedCount === 0 || isBusy}
          onClick={onDownloadZip}
          title="Pack selected images into a single ZIP archive"
        >
          <FileArchive size={15} />
          <span>{busyMode === 'zipping' ? 'Packing...' : 'Save ZIP'}</span>
        </button>

        <button
          type="button"
          className="emme-btn-primary"
          disabled={selectedCount === 0 || isBusy}
          onClick={onDownloadSelected}
        >
          <Download size={15} />
          <span>
            {busyMode === 'downloading'
              ? 'Saving...'
              : selectedCount > 0
                ? `Download (${selectedCount})`
                : 'Download'}
          </span>
        </button>
      </div>
    </footer>
  );
};
