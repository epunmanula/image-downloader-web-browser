import React, { useState } from 'react';
import {
  Check,
  Download,
  Maximize2,
  Copy,
  ImageOff,
  Link2,
} from 'lucide-react';
import type { ScannedImage } from '../types/image';

interface ImageCardProps {
  image: ScannedImage;
  selected: boolean;
  showDimensions: boolean;
  onToggleSelect: (id: string, shiftKey: boolean) => void;
  onInspect: (image: ScannedImage) => void;
  onQuickDownload: (image: ScannedImage) => void;
  onCopyUrl: (url: string) => void;
}

export const ImageCard: React.FC<ImageCardProps> = ({
  image,
  selected,
  showDimensions,
  onToggleSelect,
  onInspect,
  onQuickDownload,
  onCopyUrl,
}) => {
  const [failed, setFailed] = useState(false);

  const handleCardClick = (e: React.MouseEvent) => {
    onToggleSelect(image.id, e.shiftKey);
  };

  return (
    <article
      className={`emme-card ${selected ? 'is-selected' : ''}`}
      onClick={handleCardClick}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onToggleSelect(image.id, e.shiftKey);
        }
      }}
      aria-selected={selected}
      title={`${image.filename}${image.width ? ` (${image.width}×${image.height})` : ''}`}
    >
      <div className="emme-card-thumb emme-checker">
        {failed ? (
          <div className="emme-thumb-fallback">
            <ImageOff size={20} />
            <span>Preview blocked</span>
          </div>
        ) : (
          <img
            src={image.url}
            alt={image.alt || image.filename}
            loading="lazy"
            onError={() => setFailed(true)}
          />
        )}

        <div className={`emme-check-badge ${selected ? 'is-checked' : ''}`}>
          {selected && <Check size={12} strokeWidth={3} />}
        </div>

        <div
          className="emme-card-actions"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="emme-mini-btn"
            onClick={() => onInspect(image)}
            title="Inspect full image & convert"
            aria-label="Inspect image"
          >
            <Maximize2 size={13} />
          </button>
          <button
            type="button"
            className="emme-mini-btn"
            onClick={() => onCopyUrl(image.url)}
            title="Copy image URL"
            aria-label="Copy URL"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            className="emme-mini-btn is-primary"
            onClick={() => onQuickDownload(image)}
            title="Download this image"
            aria-label="Download image"
          >
            <Download size={13} />
          </button>
        </div>

        <div className="emme-card-badges">
          {showDimensions && (image.width > 0 || image.height > 0) && (
            <span className="emme-badge-dim">
              {image.width}×{image.height}
            </span>
          )}
          <span className="emme-badge-fmt">
            {image.fromLink && <Link2 size={9} />}
            {image.format === 'unknown' ? 'IMG' : image.format.toUpperCase()}
          </span>
        </div>
      </div>

      <div className="emme-card-footer">
        <span className="emme-card-name">{image.filename}</span>
      </div>
    </article>
  );
};
