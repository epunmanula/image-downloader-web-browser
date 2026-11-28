export type ImageFormat =
  | 'jpg'
  | 'png'
  | 'webp'
  | 'gif'
  | 'svg'
  | 'avif'
  | 'ico'
  | 'bmp'
  | 'unknown';

export type ImageSource =
  | 'img'
  | 'srcset'
  | 'background'
  | 'link'
  | 'svg'
  | 'meta'
  | 'video';

export interface ScannedImage {
  id: string;
  url: string;
  filename: string;
  extension: string;
  format: ImageFormat;
  width: number;
  height: number;
  source: ImageSource;
  alt: string;
  title?: string;
  fromLink: boolean;
  isDataUrl: boolean;
  domain: string;
  order: number;
}

export type SortMode = 'order' | 'largest' | 'smallest' | 'name';
export type OrientationFilter = 'all' | 'landscape' | 'portrait' | 'square';
export type ResolutionPreset = 'all' | 'icons' | 'medium' | 'hd' | 'fhd' | 'custom';
export type ThemeMode = 'dark' | 'light';

export interface FilterState {
  search: string;
  useRegex: boolean;
  formats: ImageFormat[];
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  resolutionPreset: ResolutionPreset;
  orientation: OrientationFilter;
  onlyLinks: boolean;
  hideDataUrls: boolean;
  deduplicateFilenames: boolean;
  sortBy: SortMode;
}

export type ExportFormatMode =
  | 'windows-safe'
  | 'avif-to-jpg'
  | 'all-jpg'
  | 'all-png'
  | 'original';

export interface DownloadSettings {
  subfolder: string;
  filenamePattern: string;
  conflictAction: 'uniquify' | 'overwrite' | 'prompt';
  zipExportName: string;
  exportFormat: ExportFormatMode;
}

export interface EmmESettings {
  theme: ThemeMode;
  columns: 2 | 3 | 4;
  showDimensions: boolean;
  download: DownloadSettings;
}

export interface BatchDownloadRequest {
  type: 'DOWNLOAD_BATCH';
  items: Array<{ url: string; filename: string }>;
  conflictAction: 'uniquify' | 'overwrite' | 'prompt';
}

export interface SingleDownloadRequest {
  type: 'DOWNLOAD_SINGLE';
  url: string;
  filename: string;
  conflictAction?: 'uniquify' | 'overwrite' | 'prompt';
}

export interface OpenSidePanelRequest {
  type: 'OPEN_SIDEPANEL';
  windowId?: number;
}
