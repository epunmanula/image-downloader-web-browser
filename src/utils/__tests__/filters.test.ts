import { describe, expect, it } from 'vitest';
import type { ScannedImage } from '../../types/image';
import {
  DEFAULT_FILTERS,
  applyImageFilters,
  computeFormatCounts,
  getPresetBounds,
} from '../filters';

const SAMPLE_IMAGES: ScannedImage[] = [
  {
    id: '1',
    url: 'https://cdn.example.com/photos/hero_banner.jpg',
    filename: 'hero_banner.jpg',
    extension: 'jpg',
    format: 'jpg',
    width: 1920,
    height: 1080,
    source: 'srcset',
    alt: 'Mountain hero',
    fromLink: true,
    isDataUrl: false,
    domain: 'cdn.example.com',
    order: 0,
  },
  {
    id: '2',
    url: 'https://cdn.example.com/icons/logo_mark.png',
    filename: 'logo_mark.png',
    extension: 'png',
    format: 'png',
    width: 64,
    height: 64,
    source: 'img',
    alt: 'Brand logo',
    fromLink: false,
    isDataUrl: false,
    domain: 'cdn.example.com',
    order: 1,
  },
  {
    id: '3',
    url: 'https://cdn.example.com/photos/portrait_shot.webp',
    filename: 'portrait_shot.webp',
    extension: 'webp',
    format: 'webp',
    width: 800,
    height: 1200,
    source: 'background',
    alt: 'Studio portrait',
    fromLink: false,
    isDataUrl: false,
    domain: 'cdn.example.com',
    order: 2,
  },
  {
    id: '4',
    url: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
    filename: 'vector_badge.svg',
    extension: 'svg',
    format: 'svg',
    width: 240,
    height: 240,
    source: 'svg',
    alt: 'Badge',
    fromLink: false,
    isDataUrl: true,
    domain: 'example.com',
    order: 3,
  },
];

describe('applyImageFilters', () => {
  it('filters by format and search wildcard', () => {
    const res = applyImageFilters(SAMPLE_IMAGES, {
      ...DEFAULT_FILTERS,
      formats: ['jpg', 'webp'],
      search: '*shot*',
    });
    expect(res.map((i) => i.id)).toEqual(['3']);
  });

  it('supports regex search and handles invalid regex gracefully', () => {
    const valid = applyImageFilters(SAMPLE_IMAGES, {
      ...DEFAULT_FILTERS,
      useRegex: true,
      search: '^(hero|logo)_',
    });
    expect(valid.map((i) => i.id)).toEqual(['1', '2']);

    const invalid = applyImageFilters(SAMPLE_IMAGES, {
      ...DEFAULT_FILTERS,
      useRegex: true,
      search: '[unclosed',
    });
    expect(invalid).toEqual([]);
  });

  it('filters by resolution presets, orientation, and linked images', () => {
    const hdBounds = getPresetBounds('hd');
    const hd = applyImageFilters(SAMPLE_IMAGES, {
      ...DEFAULT_FILTERS,
      ...hdBounds,
      resolutionPreset: 'hd',
    });
    expect(hd.map((i) => i.id)).toEqual(['1', '3']);

    const portrait = applyImageFilters(SAMPLE_IMAGES, {
      ...DEFAULT_FILTERS,
      orientation: 'portrait',
    });
    expect(portrait.map((i) => i.id)).toEqual(['3']);

    const linked = applyImageFilters(SAMPLE_IMAGES, {
      ...DEFAULT_FILTERS,
      onlyLinks: true,
    });
    expect(linked.map((i) => i.id)).toEqual(['1']);
  });

  it('sorts largest first and computes format counts', () => {
    const sorted = applyImageFilters(SAMPLE_IMAGES, {
      ...DEFAULT_FILTERS,
      sortBy: 'largest',
    });
    expect(sorted.map((i) => i.id)).toEqual(['1', '3', '4', '2']);
    expect(computeFormatCounts(SAMPLE_IMAGES)).toEqual({
      jpg: 1,
      png: 1,
      webp: 1,
      svg: 1,
    });
  });
});
