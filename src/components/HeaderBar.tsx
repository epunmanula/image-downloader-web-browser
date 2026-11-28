import React from 'react';
import {
  RefreshCw,
  ArrowDownToLine,
  PanelRightOpen,
  Sun,
  Moon,
  SlidersHorizontal,
} from 'lucide-react';
import { EmmELogo } from './EmmELogo';
import type { ThemeMode } from '../types/image';

interface HeaderBarProps {
  pageDomain: string;
  totalCount: number;
  filteredCount: number;
  scanning: boolean;
  scrolling: boolean;
  isSidePanel: boolean;
  theme: ThemeMode;
  settingsOpen: boolean;
  onRescan: () => void;
  onScrollAndScan: () => void;
  onOpenSidePanel: () => void;
  onToggleTheme: () => void;
  onToggleSettings: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  pageDomain,
  totalCount,
  filteredCount,
  scanning,
  scrolling,
  isSidePanel,
  theme,
  settingsOpen,
  onRescan,
  onScrollAndScan,
  onOpenSidePanel,
  onToggleTheme,
  onToggleSettings,
}) => {
  return (
    <header className="emme-header">
      <div className="emme-brand">
        <EmmELogo size={28} />
        <div className="emme-brand-text">
          <div className="emme-title-row">
            <h1 className="emme-title">EmmE</h1>
            <span className="emme-subtitle">Image Downloader</span>
          </div>
          <div className="emme-meta-row">
            <span className="emme-domain-pill" title={pageDomain}>
              {pageDomain}
            </span>
            <span className="emme-count-pill">
              {filteredCount === totalCount
                ? `${totalCount} found`
                : `${filteredCount} of ${totalCount}`}
            </span>
          </div>
        </div>
      </div>

      <div className="emme-header-actions">
        <button
          type="button"
          className="emme-icon-btn"
          onClick={onRescan}
          disabled={scanning || scrolling}
          title="Rescan active page"
          aria-label="Rescan active page"
        >
          <RefreshCw size={15} className={scanning ? 'emme-spin' : ''} />
        </button>

        <button
          type="button"
          className="emme-chip-btn"
          onClick={onScrollAndScan}
          disabled={scanning || scrolling}
          title="Auto-scroll page to trigger lazy-loaded images and rescan"
        >
          <ArrowDownToLine size={14} className={scrolling ? 'emme-pulse' : ''} />
          <span>{scrolling ? 'Scrolling...' : 'Deep Scan'}</span>
        </button>

        {!isSidePanel && (
          <button
            type="button"
            className="emme-icon-btn"
            onClick={onOpenSidePanel}
            title="Open in Chrome Side Panel"
            aria-label="Open in Side Panel"
          >
            <PanelRightOpen size={15} />
          </button>
        )}

        <button
          type="button"
          className="emme-icon-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Studio' : 'Switch to Dark Studio'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <button
          type="button"
          className={`emme-icon-btn ${settingsOpen ? 'is-active' : ''}`}
          onClick={onToggleSettings}
          title="Download & rename settings"
          aria-label="Toggle settings"
        >
          <SlidersHorizontal size={15} />
        </button>
      </div>
    </header>
  );
};
