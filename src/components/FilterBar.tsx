import React, { useState } from 'react';
import {
  Search,
  X,
  Regex,
  ChevronDown,
  ChevronUp,
  CheckSquare,
  Square,
  Shuffle,
  Link2,
} from 'lucide-react';
import type {
  FilterState,
  ImageFormat,
  OrientationFilter,
  ResolutionPreset,
  SortMode,
} from '../types/image';
import { getPresetBounds } from '../utils/filters';

interface FilterBarProps {
  filters: FilterState;
  formatCounts: Partial<Record<ImageFormat, number>>;
  columns: 2 | 3 | 4;
  filteredCount: number;
  selectedCount: number;
  onChangeFilters: (next: FilterState) => void;
  onChangeColumns: (cols: 2 | 3 | 4) => void;
  onSelectAll: () => void;
  onSelectNone: () => void;
  onInvertSelection: () => void;
  onResetFilters: () => void;
}

const FORMAT_ORDER: ImageFormat[] = ['jpg', 'png', 'webp', 'svg', 'gif', 'avif', 'ico', 'bmp'];

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  formatCounts,
  columns,
  filteredCount,
  selectedCount,
  onChangeFilters,
  onChangeColumns,
  onSelectAll,
  onSelectNone,
  onInvertSelection,
  onResetFilters,
}) => {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const toggleFormat = (fmt: ImageFormat) => {
    const exists = filters.formats.includes(fmt);
    const nextFormats = exists
      ? filters.formats.filter((f) => f !== fmt)
      : [...filters.formats, fmt];
    onChangeFilters({ ...filters, formats: nextFormats });
  };

  const handlePresetChange = (preset: ResolutionPreset) => {
    if (preset === 'custom') {
      setAdvancedOpen(true);
      onChangeFilters({ ...filters, resolutionPreset: 'custom' });
      return;
    }
    const bounds = getPresetBounds(preset);
    onChangeFilters({
      ...filters,
      resolutionPreset: preset,
      ...bounds,
    });
  };

  const availableFormats = FORMAT_ORDER.filter((fmt) => (formatCounts[fmt] || 0) > 0);
  const hasActiveFilters =
    Boolean(filters.search) ||
    filters.formats.length > 0 ||
    filters.resolutionPreset !== 'all' ||
    filters.orientation !== 'all' ||
    filters.onlyLinks ||
    filters.hideDataUrls ||
    filters.minWidth > 0 ||
    filters.maxWidth > 0 ||
    filters.minHeight > 0 ||
    filters.maxHeight > 0;

  return (
    <section className="emme-filters">
      <div className="emme-search-row">
        <div className="emme-search-box">
          <Search size={14} className="emme-search-icon" />
          <input
            type="text"
            className="emme-search-input"
            placeholder="Filter by URL, filename, alt, or *wildcard*..."
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
          />
          {filters.search && (
            <button
              type="button"
              className="emme-inline-btn"
              onClick={() => onChangeFilters({ ...filters, search: '' })}
              title="Clear search"
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
          <button
            type="button"
            className={`emme-inline-btn ${filters.useRegex ? 'is-active' : ''}`}
            onClick={() => onChangeFilters({ ...filters, useRegex: !filters.useRegex })}
            title="Toggle Regular Expression matching"
            aria-label="Toggle regex"
          >
            <Regex size={14} />
          </button>
        </div>

        <select
          className="emme-select"
          value={filters.resolutionPreset}
          onChange={(e) => handlePresetChange(e.target.value as ResolutionPreset)}
          title="Filter by resolution preset"
          aria-label="Resolution preset"
        >
          <option value="all">All Sizes</option>
          <option value="medium">Medium (300px+)</option>
          <option value="hd">HD (800px+)</option>
          <option value="fhd">Full HD (1200px+)</option>
          <option value="icons">Icons (≤128px)</option>
          <option value="custom">Custom Dimensions...</option>
        </select>

        <button
          type="button"
          className={`emme-chip-btn ${advancedOpen ? 'is-active' : ''}`}
          onClick={() => setAdvancedOpen((prev) => !prev)}
          title="More dimension & source filters"
        >
          <span>More</span>
          {advancedOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {availableFormats.length > 0 && (
        <div className="emme-format-row">
          <button
            type="button"
            className={`emme-format-pill ${filters.formats.length === 0 ? 'is-active' : ''}`}
            onClick={() => onChangeFilters({ ...filters, formats: [] })}
          >
            All
          </button>
          {availableFormats.map((fmt) => {
            const active = filters.formats.includes(fmt);
            return (
              <button
                key={fmt}
                type="button"
                className={`emme-format-pill ${active ? 'is-active' : ''}`}
                onClick={() => toggleFormat(fmt)}
              >
                <span>{fmt.toUpperCase()}</span>
                <span className="emme-pill-count">{formatCounts[fmt]}</span>
              </button>
            );
          })}

          <button
            type="button"
            className={`emme-format-pill emme-link-pill ${filters.onlyLinks ? 'is-active' : ''}`}
            onClick={() => onChangeFilters({ ...filters, onlyLinks: !filters.onlyLinks })}
            title="Show only images linked from <a> tags"
          >
            <Link2 size={11} />
            <span>Linked</span>
          </button>

          {hasActiveFilters && (
            <button type="button" className="emme-reset-link" onClick={onResetFilters}>
              Reset
            </button>
          )}
        </div>
      )}

      {advancedOpen && (
        <div className="emme-advanced-panel">
          <div className="emme-dim-grid">
            <label className="emme-dim-field">
              <span>Min W</span>
              <input
                type="number"
                min={0}
                step={50}
                value={filters.minWidth || ''}
                placeholder="0"
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    resolutionPreset: 'custom',
                    minWidth: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </label>
            <label className="emme-dim-field">
              <span>Max W</span>
              <input
                type="number"
                min={0}
                step={50}
                value={filters.maxWidth || ''}
                placeholder="∞"
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    resolutionPreset: 'custom',
                    maxWidth: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </label>
            <label className="emme-dim-field">
              <span>Min H</span>
              <input
                type="number"
                min={0}
                step={50}
                value={filters.minHeight || ''}
                placeholder="0"
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    resolutionPreset: 'custom',
                    minHeight: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </label>
            <label className="emme-dim-field">
              <span>Max H</span>
              <input
                type="number"
                min={0}
                step={50}
                value={filters.maxHeight || ''}
                placeholder="∞"
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    resolutionPreset: 'custom',
                    maxHeight: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </label>
          </div>

          <div className="emme-advanced-toggles">
            <label className="emme-inline-select">
              <span>Ratio:</span>
              <select
                value={filters.orientation}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    orientation: e.target.value as OrientationFilter,
                  })
                }
              >
                <option value="all">Any</option>
                <option value="landscape">Landscape</option>
                <option value="portrait">Portrait</option>
                <option value="square">Square</option>
              </select>
            </label>

            <label className="emme-checkbox-label">
              <input
                type="checkbox"
                checked={filters.hideDataUrls}
                onChange={(e) =>
                  onChangeFilters({ ...filters, hideDataUrls: e.target.checked })
                }
              />
              <span>Hide inline SVG/Data URLs</span>
            </label>

            <label className="emme-checkbox-label">
              <input
                type="checkbox"
                checked={filters.deduplicateFilenames}
                onChange={(e) =>
                  onChangeFilters({ ...filters, deduplicateFilenames: e.target.checked })
                }
              />
              <span>Deduplicate filenames</span>
            </label>
          </div>
        </div>
      )}

      <div className="emme-toolbar-row">
        <div className="emme-select-controls">
          <button
            type="button"
            className="emme-text-btn"
            onClick={selectedCount === filteredCount && filteredCount > 0 ? onSelectNone : onSelectAll}
            disabled={filteredCount === 0}
          >
            {selectedCount === filteredCount && filteredCount > 0 ? (
              <>
                <Square size={13} />
                <span>Deselect all</span>
              </>
            ) : (
              <>
                <CheckSquare size={13} />
                <span>Select all ({filteredCount})</span>
              </>
            )}
          </button>

          {selectedCount > 0 && selectedCount < filteredCount && (
            <button type="button" className="emme-text-btn" onClick={onSelectNone}>
              Clear
            </button>
          )}

          <button
            type="button"
            className="emme-text-btn"
            onClick={onInvertSelection}
            disabled={filteredCount === 0}
            title="Invert current selection"
          >
            <Shuffle size={12} />
            <span>Invert</span>
          </button>
        </div>

        <div className="emme-view-controls">
          <select
            className="emme-select-compact"
            value={filters.sortBy}
            onChange={(e) => onChangeFilters({ ...filters, sortBy: e.target.value as SortMode })}
            aria-label="Sort images"
          >
            <option value="order">Page order</option>
            <option value="largest">Largest first</option>
            <option value="smallest">Smallest first</option>
            <option value="name">Name A–Z</option>
          </select>

          <div className="emme-density-switch" role="group" aria-label="Grid columns">
            {([2, 3, 4] as const).map((col) => (
              <button
                key={col}
                type="button"
                className={columns === col ? 'is-active' : ''}
                onClick={() => onChangeColumns(col)}
                title={`${col} columns`}
              >
                {col}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
