import React, { useEffect, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  Copy,
  ClipboardCheck,
  ExternalLink,
  Check,
  Sparkles,
} from 'lucide-react';
import type { DownloadSettings, ScannedImage } from '../types/image';
import { formatBytes, formatDownloadPath } from '../utils/filename';
import {
  copyImageToClipboard,
  probeImageSize,
  renderToFormatDataUrl,
} from '../utils/exporter';
import { downloadSingleFile } from '../utils/chromeBridge';

interface LightboxModalProps {
  image: ScannedImage | null;
  images: ScannedImage[];
  downloadSettings: DownloadSettings;
  onClose: () => void;
  onSelectImage: (img: ScannedImage) => void;
  onNotify: (msg: string) => void;
}

type BackdropMode = 'checker' | 'dark' | 'light';

export const LightboxModal: React.FC<LightboxModalProps> = ({
  image,
  images,
  downloadSettings,
  onClose,
  onSelectImage,
  onNotify,
}) => {
  const [backdrop, setBackdrop] = useState<BackdropMode>('checker');
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [converting, setConverting] = useState<string | null>(null);

  const currentIdx = image ? images.findIndex((item) => item.id === image.id) : -1;

  useEffect(() => {
    if (!image) return;
    let cancelled = false;
    setFileSize(null);
    probeImageSize(image.url).then((bytes) => {
      if (!cancelled) setFileSize(bytes);
    });
    return () => {
      cancelled = true;
    };
  }, [image?.id, image?.url]);

  useEffect(() => {
    if (!image) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && currentIdx > 0) {
        onSelectImage(images[currentIdx - 1]);
      } else if (e.key === 'ArrowRight' && currentIdx >= 0 && currentIdx < images.length - 1) {
        onSelectImage(images[currentIdx + 1]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [image, currentIdx, images, onClose, onSelectImage]);

  if (!image) return null;

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(image.url);
    setCopiedUrl(true);
    onNotify('Image URL copied');
    setTimeout(() => setCopiedUrl(false), 1500);
  };

  const handleCopyImage = async () => {
    try {
      await copyImageToClipboard(image.url);
      setCopiedImg(true);
      onNotify('Image copied to clipboard as PNG');
      setTimeout(() => setCopiedImg(false), 1500);
    } catch {
      onNotify('Could not copy image pixels — try copying URL instead');
    }
  };

  const handleDownloadOriginal = async () => {
    try {
      const targetPath = formatDownloadPath(image, Math.max(0, currentIdx), downloadSettings);
      await downloadSingleFile(image.url, targetPath, downloadSettings.conflictAction);
      onNotify(`Saved ${image.filename}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Download failed');
    }
  };

  const handleConvertAndSave = async (target: 'png' | 'jpeg' | 'webp') => {
    setConverting(target);
    try {
      const dataUrl = await renderToFormatDataUrl(image.url, target, 0.94);
      const ext = target === 'jpeg' ? 'jpg' : target;
      const targetPath = formatDownloadPath(image, Math.max(0, currentIdx), downloadSettings, ext);
      await downloadSingleFile(dataUrl, targetPath, downloadSettings.conflictAction);
      onNotify(`Converted & saved as .${ext.toUpperCase()}`);
    } catch {
      onNotify(`Conversion to ${target.toUpperCase()} blocked by source format`);
    } finally {
      setConverting(null);
    }
  };

  return (
    <div className="emme-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="emme-lightbox" onClick={(e) => e.stopPropagation()}>
        <div className="emme-lightbox-top">
          <div className="emme-lightbox-title">
            <span className="emme-lightbox-name">{image.filename}</span>
            <span className="emme-lightbox-meta">
              {image.width > 0 ? `${image.width}×${image.height}` : 'Dimensions pending'} ·{' '}
              {image.format.toUpperCase()} · {formatBytes(fileSize)} · via {image.source}
            </span>
          </div>

          <div className="emme-lightbox-controls">
            <div className="emme-backdrop-switch" role="group" aria-label="Preview background">
              {(['checker', 'dark', 'light'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={backdrop === mode ? 'is-active' : ''}
                  onClick={() => setBackdrop(mode)}
                >
                  {mode[0].toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="emme-icon-btn"
              onClick={onClose}
              aria-label="Close inspector"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className={`emme-lightbox-stage is-${backdrop}`}>
          {currentIdx > 0 && (
            <button
              type="button"
              className="emme-stage-nav is-prev"
              onClick={() => onSelectImage(images[currentIdx - 1])}
              aria-label="Previous image"
            >
              <ChevronLeft size={18} />
            </button>
          )}

          <img src={image.url} alt={image.alt || image.filename} />

          {currentIdx >= 0 && currentIdx < images.length - 1 && (
            <button
              type="button"
              className="emme-stage-nav is-next"
              onClick={() => onSelectImage(images[currentIdx + 1])}
              aria-label="Next image"
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>

        <div className="emme-lightbox-footer">
          <div className="emme-lightbox-actions">
            <button type="button" className="emme-btn-primary" onClick={handleDownloadOriginal}>
              <Download size={14} />
              <span>Download Original</span>
            </button>

            <button type="button" className="emme-btn-secondary" onClick={handleCopyImage}>
              {copiedImg ? <ClipboardCheck size={14} /> : <Copy size={14} />}
              <span>{copiedImg ? 'Copied' : 'Copy Image'}</span>
            </button>

            <button type="button" className="emme-btn-secondary" onClick={handleCopyUrl}>
              {copiedUrl ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedUrl ? 'URL Copied' : 'Copy URL'}</span>
            </button>

            {!image.isDataUrl && (
              <a
                className="emme-btn-secondary"
                href={image.url}
                target="_blank"
                rel="noreferrer"
                title="Open source image in new tab"
              >
                <ExternalLink size={14} />
                <span>Open</span>
              </a>
            )}
          </div>

          <div className="emme-convert-row">
            <span className="emme-convert-label">
              <Sparkles size={12} />
              Convert & Save:
            </span>
            {(['png', 'jpeg', 'webp'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                className="emme-chip-btn"
                disabled={converting !== null}
                onClick={() => handleConvertAndSave(fmt)}
              >
                {converting === fmt ? '...' : fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
