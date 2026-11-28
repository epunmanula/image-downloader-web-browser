import { describe, expect, it } from 'vitest';
import type { ScannedImage } from '../../types/image';
import {
  DEFAULT_DOWNLOAD_SETTINGS,
  formatBytes,
  formatDownloadPath,
  formatZipFilename,
  sanitizeSubfolder,
} from '../filename';
import { resolveConversionTarget } from '../exporter';

const MOCK_IMAGE: ScannedImage = {
  id: '1',
  url: 'https://unsplash.com/photos/sunset.jpg',
  filename: 'sunset:view?.jpg',
  extension: 'jpg',
  format: 'jpg',
  width: 1920,
  height: 1080,
  source: 'img',
  alt: 'Sunset',
  fromLink: false,
  isDataUrl: false,
  domain: 'unsplash.com',
  order: 0,
};

describe('filename utilities', () => {
  it('sanitizes subfolder paths against traversal and unsafe chars', () => {
    expect(sanitizeSubfolder('/EmmE/../Exports\\2026/')).toBe('EmmE/Exports/2026');
  });

  it('applies filename template tokens cleanly including {title} and Unicode', () => {
    const path = formatDownloadPath(MOCK_IMAGE, 4, {
      ...DEFAULT_DOWNLOAD_SETTINGS,
      subfolder: 'EmmE/Photos',
      filenamePattern: '{index3}_{name}_{dims}',
    });
    expect(path).toBe('EmmE/Photos/005_sunset_view__1920x1080.jpg');

    const titledPath = formatDownloadPath(
      {
        ...MOCK_IMAGE,
        filename: 'hqdefault.jpg',
        title: 'Thara (තාරා) Official Music Video',
      },
      0,
      {
        ...DEFAULT_DOWNLOAD_SETTINGS,
        subfolder: 'EmmE',
        filenamePattern: '{title}',
      }
    );
    expect(titledPath).toBe('EmmE/Thara (තාරා) Official Music Video.jpg');
  });

  it('formats ZIP filename and byte sizes', () => {
    const zipName = formatZipFilename('emme_{domain}.zip', 'images.example.com');
    expect(zipName).toBe('emme_images.example.com.zip');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(null)).toBe('Unknown size');
  });

  it('resolves Windows-safe format conversions for AVIF and WEBP', () => {
    expect(resolveConversionTarget('avif', 'windows-safe')).toBe('jpeg');
    expect(resolveConversionTarget('webp', 'windows-safe')).toBe('jpeg');
    expect(resolveConversionTarget('jpg', 'windows-safe')).toBeNull();
    expect(resolveConversionTarget('svg', 'all-jpg')).toBeNull();
    expect(resolveConversionTarget('avif', 'original')).toBeNull();
  });
});
