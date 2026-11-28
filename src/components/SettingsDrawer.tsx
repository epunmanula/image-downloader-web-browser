import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import type { EmmESettings, ExportFormatMode, ScannedImage } from '../types/image';
import { DEFAULT_SETTINGS } from '../utils/chromeBridge';
import { resolveConversionTarget } from '../utils/exporter';
import { formatDownloadPath, formatZipFilename } from '../utils/filename';

interface SettingsDrawerProps {
  open: boolean;
  settings: EmmESettings;
  sampleImage?: ScannedImage;
  pageDomain: string;
  onChange: (next: EmmESettings) => void;
  onClose: () => void;
}

const PATTERN_TOKENS = ['{name}', '{title}', '{index3}', '{domain}', '{dims}', '{date}'];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  settings,
  sampleImage,
  pageDomain,
  onChange,
  onClose,
}) => {
  if (!open) return null;

  const previewSample: ScannedImage = sampleImage || {
    id: 'preview',
    url: 'https://example.com/photo.jpg',
    filename: 'mountain_view.jpg',
    extension: 'jpg',
    format: 'jpg',
    width: 1920,
    height: 1080,
    source: 'img',
    alt: 'Mountain view',
    fromLink: false,
    isDataUrl: false,
    domain: pageDomain || 'example.com',
    order: 0,
  };

  const conversionTarget = resolveConversionTarget(
    previewSample.format,
    settings.download.exportFormat
  );
  const overrideExt = conversionTarget
    ? conversionTarget === 'jpeg'
      ? 'jpg'
      : 'png'
    : undefined;
  const previewPath = formatDownloadPath(previewSample, 0, settings.download, overrideExt);
  const previewZip = formatZipFilename(settings.download.zipExportName, pageDomain);

  const appendToken = (token: string) => {
    const current = settings.download.filenamePattern.trim();
    const separator = current && !current.endsWith('_') && !current.endsWith('-') ? '_' : '';
    onChange({
      ...settings,
      download: {
        ...settings.download,
        filenamePattern: `${current}${separator}${token}`,
      },
    });
  };

  return (
    <section className="emme-settings-drawer" aria-label="Download and display settings">
      <div className="emme-settings-header">
        <h2>Download & Studio Settings</h2>
        <div className="emme-settings-header-actions">
          <button
            type="button"
            className="emme-text-btn"
            onClick={() => onChange(DEFAULT_SETTINGS)}
            title="Reset settings to defaults"
          >
            <RotateCcw size={12} />
            <span>Defaults</span>
          </button>
          <button
            type="button"
            className="emme-icon-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="emme-settings-grid">
        <label className="emme-field">
          <span>Save subfolder (inside Chrome Downloads)</span>
          <input
            type="text"
            value={settings.download.subfolder}
            placeholder="EmmE"
            onChange={(e) =>
              onChange({
                ...settings,
                download: { ...settings.download, subfolder: e.target.value },
              })
            }
          />
        </label>

        <label className="emme-field">
          <span>Filename template</span>
          <input
            type="text"
            value={settings.download.filenamePattern}
            placeholder="{name}"
            onChange={(e) =>
              onChange({
                ...settings,
                download: { ...settings.download, filenamePattern: e.target.value },
              })
            }
          />
        </label>

        <div className="emme-token-row">
          <span className="emme-token-label">Insert token:</span>
          {PATTERN_TOKENS.map((tok) => (
            <button
              key={tok}
              type="button"
              className="emme-token-chip"
              onClick={() => appendToken(tok)}
            >
              {tok}
            </button>
          ))}
        </div>

        <div className="emme-preview-line">
          <span>Output path preview:</span>
          <code>Downloads/{previewPath}</code>
        </div>

        <div className="emme-settings-row-2">
          <label className="emme-field">
            <span>Output format conversion</span>
            <select
              value={settings.download.exportFormat}
              onChange={(e) =>
                onChange({
                  ...settings,
                  download: {
                    ...settings.download,
                    exportFormat: e.target.value as ExportFormatMode,
                  },
                })
              }
            >
              <option value="windows-safe">Windows-Safe (AVIF/WEBP → JPG)</option>
              <option value="avif-to-jpg">AVIF → JPG only</option>
              <option value="all-jpg">Convert all raster → JPG</option>
              <option value="all-png">Convert all raster → PNG</option>
              <option value="original">Keep original format</option>
            </select>
          </label>

          <label className="emme-field">
            <span>Duplicate filename action</span>
            <select
              value={settings.download.conflictAction}
              onChange={(e) =>
                onChange({
                  ...settings,
                  download: {
                    ...settings.download,
                    conflictAction: e.target.value as 'uniquify' | 'overwrite' | 'prompt',
                  },
                })
              }
            >
              <option value="uniquify">Auto-number (uniquify)</option>
              <option value="overwrite">Overwrite existing</option>
              <option value="prompt">Ask where to save</option>
            </select>
          </label>
        </div>

        <label className="emme-field">
          <span>ZIP archive name</span>
          <input
            type="text"
            value={settings.download.zipExportName}
            placeholder="emme_{domain}_{date}.zip"
            onChange={(e) =>
              onChange({
                ...settings,
                download: { ...settings.download, zipExportName: e.target.value },
              })
            }
          />
        </label>

        <div className="emme-preview-line">
          <span>ZIP preview:</span>
          <code>{previewZip}</code>
        </div>

        <label className="emme-checkbox-label">
          <input
            type="checkbox"
            checked={settings.showDimensions}
            onChange={(e) =>
              onChange({ ...settings, showDimensions: e.target.checked })
            }
          />
          <span>Show pixel dimensions on thumbnail cards</span>
        </label>
      </div>
    </section>
  );
};
