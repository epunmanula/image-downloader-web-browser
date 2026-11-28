// Self-contained DOM scanner executed via chrome.scripting.executeScript.
// Must remain free of external runtime imports so it compiles to a standalone script.

(() => {
  type ImageFormat =
    | 'jpg'
    | 'png'
    | 'webp'
    | 'gif'
    | 'svg'
    | 'avif'
    | 'ico'
    | 'bmp'
    | 'unknown';

  type ImageSource =
    | 'img'
    | 'srcset'
    | 'background'
    | 'link'
    | 'svg'
    | 'meta'
    | 'video';

  interface RawCandidate {
    url: string;
    width: number;
    height: number;
    source: ImageSource;
    alt: string;
    title: string;
    fromLink: boolean;
    hintExt?: string;
  }

  const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|svg|avif|ico|bmp|tiff?)(?:$|[?#])/i;
  const LAZY_ATTRS = [
    'data-hi-res-src',
    'data-full-src',
    'data-zoom-image',
    'data-original',
    'data-lazy-src',
    'data-src',
    'data-url',
    'data-image',
  ];

  const GENERIC_TITLES = new Set([
    'image',
    'img',
    'photo',
    'picture',
    'thumbnail',
    'thumb',
    'icon',
    'logo',
    'avatar',
    'banner',
    'cover',
    'poster',
    'video-poster',
    'og:image',
    'og:image:secure_url',
    'twitter:image',
    'twitter:image:src',
    'apple-touch-icon',
    'image_src',
    'meta-image',
    'untitled',
  ]);

  const GENERIC_URL_STEMS = new Set([
    'hqdefault',
    'mqdefault',
    'sddefault',
    'maxresdefault',
    'hq720',
    'default',
    'image',
    'img',
    'photo',
    'picture',
    'pic',
    'thumb',
    'thumbnail',
    'cover',
    'poster',
    'banner',
    'avatar',
    'icon',
    'logo',
    'unnamed',
    'download',
    'asset',
    'file',
    'original',
    'raw',
    'media',
    'untitled',
    'preview',
    'sample',
    'index',
  ]);

  function cleanTitleText(raw: string | null | undefined): string {
    if (!raw) return '';
    const normalized = raw.replace(/\s+/g, ' ').trim();
    if (!normalized) return '';
    // Ignore pure timestamps like 4:15 or 01:12:30
    if (/^\d{1,2}(:\d{2}){1,2}$/.test(normalized)) return '';
    if (GENERIC_TITLES.has(normalized.toLowerCase())) return '';
    return normalized;
  }

  let cachedPageTitle: string | null = null;
  function getCleanPageTitle(): string {
    if (cachedPageTitle !== null) return cachedPageTitle;

    const ytHeading = document.querySelector(
      'ytd-watch-metadata h1 yt-formatted-string, #above-the-fold #title h1, h1.ytd-watch-metadata'
    )?.textContent;
    const ogTitle = document
      .querySelector('meta[property="og:title"], meta[name="twitter:title"]')
      ?.getAttribute('content');
    const rawDocTitle = document.title || '';

    let candidate = cleanTitleText(ytHeading) || cleanTitleText(ogTitle) || cleanTitleText(rawDocTitle);
    // Strip leading notification counters like "(4) " and trailing site names
    candidate = candidate
      .replace(/^\(\d+\)\s+/, '')
      .replace(/\s+[-|–—]\s+(YouTube|Instagram|Pinterest|X|Twitter|Facebook|Reddit)$/i, '')
      .trim();

    cachedPageTitle = candidate;
    return candidate;
  }

  function extractElementTitle(el: Element, width = 0): string {
    // 1. Direct attributes on the element
    const direct =
      cleanTitleText(el.getAttribute('alt')) ||
      cleanTitleText(el.getAttribute('title')) ||
      cleanTitleText(el.getAttribute('aria-label'));
    if (direct && direct.length >= 3) return direct;

    // 2. <figure> -> <figcaption>
    const figure = el.closest('figure');
    if (figure) {
      const caption = cleanTitleText(figure.querySelector('figcaption')?.textContent);
      if (caption && caption.length >= 3) return caption;
    }

    // 3. YouTube & media feed card containers
    const mediaCard = el.closest(
      'ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-playlist-panel-video-renderer, ytd-reel-item-renderer, yt-lockup-view-model, ytm-video-with-context-renderer'
    );
    if (mediaCard) {
      const titleEl = mediaCard.querySelector(
        '#video-title, #video-title-link, a.yt-lockup-metadata-view-model__title, .yt-lockup-metadata-view-model__title, h3 a, h3 span, h3, a[title]'
      );
      const cardTitle =
        cleanTitleText(titleEl?.getAttribute('title')) ||
        cleanTitleText(titleEl?.getAttribute('aria-label')) ||
        cleanTitleText(titleEl?.textContent);
      if (cardTitle && cardTitle.length >= 3) return cardTitle;
    }

    // 4. Inside main YouTube player / watch area
    if (el.closest('#movie_player, ytd-player, ytd-watch-flexy #player')) {
      const pageTitle = getCleanPageTitle();
      if (pageTitle) return pageTitle;
    }

    // 5. Enclosing <a> link
    const anchor = el.closest('a[href]');
    if (anchor) {
      const anchorTitle =
        cleanTitleText(anchor.getAttribute('title')) ||
        cleanTitleText(anchor.getAttribute('aria-label'));
      if (anchorTitle && anchorTitle.length >= 3) return anchorTitle;

      const anchorText = cleanTitleText(anchor.textContent);
      if (anchorText && anchorText.length >= 4 && anchorText.length <= 120) {
        return anchorText;
      }
    }

    // 6. Enclosing generic card/article container (only if small scope)
    const card = el.closest(
      'article, [role="listitem"], .card, .post, .product, .gallery-item, li'
    );
    if (card && card.querySelectorAll('img').length <= 3) {
      const heading = card.querySelector('h1, h2, h3, h4, [data-title], [itemprop="name"]');
      const cardTitle =
        cleanTitleText(heading?.getAttribute('data-title')) ||
        cleanTitleText(heading?.getAttribute('title')) ||
        cleanTitleText(heading?.textContent);
      if (cardTitle && cardTitle.length >= 3 && cardTitle.length <= 120) {
        return cardTitle;
      }
    }

    // 7. Large hero image fallback to clean page title
    if (width >= 400) {
      return getCleanPageTitle();
    }

    return '';
  }

  function isGenericStem(stem: string): boolean {
    const clean = stem.trim().toLowerCase();
    if (!clean || clean.length <= 3) return true;
    if (GENERIC_URL_STEMS.has(clean)) return true;
    if (/^\d+$/.test(clean)) return true;
    // Opaque hex/UUID/hash strings without natural word separators
    if (/^[a-f0-9-]{12,}$/i.test(clean)) return true;
    if (/^[a-z0-9]{20,}$/i.test(clean)) return true;
    if (/^(img|image|photo|pic|thumb|vid|frame)[_-]?\d+$/i.test(clean)) return true;
    return false;
  }

  function sanitizeTitleForFilename(title: string): string {
    return title
      .replace(/[<>:"/\\|?*\x00-\x1F]+/g, ' ')
      .replace(/\.{2,}/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80)
      .trim();
  }

  function resolveUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed === 'about:blank' ||
      trimmed === 'true' ||
      trimmed === 'false' ||
      trimmed === 'null' ||
      trimmed === 'undefined' ||
      trimmed.startsWith('javascript:') ||
      trimmed.startsWith('mailto:')
    ) {
      return null;
    }
    if (trimmed.startsWith('data:image/')) {
      return trimmed;
    }
    // Reject bare flag words that have no path separator, dot, or protocol
    if (!trimmed.includes('/') && !trimmed.includes('.') && !trimmed.startsWith('blob:')) {
      return null;
    }
    try {
      const resolved = new URL(trimmed, document.baseURI);
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:' && resolved.protocol !== 'blob:') {
        return null;
      }
      if (resolved.hash && !resolved.pathname.toLowerCase().endsWith('.svg')) {
        resolved.hash = '';
      }
      return resolved.href;
    } catch {
      return null;
    }
  }

  function detectFormat(url: string, hintExt?: string): { format: ImageFormat; ext: string } {
    if (url.startsWith('data:image/')) {
      const mimeMatch = url.match(/^data:image\/([a-z0-9+.-]+)/i);
      const mime = mimeMatch ? mimeMatch[1].toLowerCase() : '';
      if (mime.includes('svg')) return { format: 'svg', ext: 'svg' };
      if (mime.includes('jpeg') || mime.includes('jpg')) return { format: 'jpg', ext: 'jpg' };
      if (mime.includes('png')) return { format: 'png', ext: 'png' };
      if (mime.includes('webp')) return { format: 'webp', ext: 'webp' };
      if (mime.includes('gif')) return { format: 'gif', ext: 'gif' };
      if (mime.includes('avif')) return { format: 'avif', ext: 'avif' };
      if (mime.includes('icon') || mime.includes('x-icon')) return { format: 'ico', ext: 'ico' };
      if (mime.includes('bmp')) return { format: 'bmp', ext: 'bmp' };
      return { format: 'unknown', ext: 'png' };
    }

    let candidateExt = hintExt?.toLowerCase() || '';
    if (!candidateExt) {
      try {
        const parsed = new URL(url);
        const pathMatch = parsed.pathname.match(/\.([a-z0-9]{2,5})$/i);
        if (pathMatch) {
          candidateExt = pathMatch[1].toLowerCase();
        } else {
          const fm = parsed.searchParams.get('fm') || parsed.searchParams.get('format') || parsed.searchParams.get('f');
          if (fm && /^[a-z0-9]{2,5}$/i.test(fm)) {
            candidateExt = fm.toLowerCase();
          }
        }
      } catch {
        // ignore URL parse error
      }
    }

    switch (candidateExt) {
      case 'jpg':
      case 'jpeg':
      case 'jfif':
        return { format: 'jpg', ext: 'jpg' };
      case 'png':
        return { format: 'png', ext: 'png' };
      case 'webp':
        return { format: 'webp', ext: 'webp' };
      case 'gif':
        return { format: 'gif', ext: 'gif' };
      case 'svg':
      case 'svgz':
        return { format: 'svg', ext: 'svg' };
      case 'avif':
        return { format: 'avif', ext: 'avif' };
      case 'ico':
        return { format: 'ico', ext: 'ico' };
      case 'bmp':
        return { format: 'bmp', ext: 'bmp' };
      default:
        return { format: 'unknown', ext: 'jpg' };
    }
  }

  function inferFilename(
    url: string,
    title: string,
    alt: string,
    ext: string,
    index: number
  ): string {
    const preferredTitle = sanitizeTitleForFilename(title || alt);

    if (url.startsWith('data:')) {
      return `${preferredTitle || `emme_image_${index + 1}`}.${ext}`;
    }

    let urlFile = '';
    let urlStem = '';
    try {
      const parsed = new URL(url);
      const segments = parsed.pathname.split('/').filter(Boolean);
      const last = segments[segments.length - 1] || '';
      const decoded = decodeURIComponent(last).replace(/[<>:"/\\|?*]+/g, '_').trim();
      if (decoded) {
        const dotIdx = decoded.lastIndexOf('.');
        urlStem = dotIdx > 0 ? decoded.slice(0, dotIdx) : decoded;
        urlFile = /\.[a-z0-9]{2,5}$/i.test(decoded) ? decoded : `${decoded.slice(0, 64)}.${ext}`;
      }
    } catch {
      // ignore URL parse
    }

    // Prefer extracted contextual title when URL filename is generic, numeric, hash-like, or missing
    if (preferredTitle && (!urlStem || isGenericStem(urlStem))) {
      return `${preferredTitle}.${ext}`;
    }

    if (urlFile && !isGenericStem(urlStem)) {
      return urlFile;
    }

    const pageFallback = sanitizeTitleForFilename(getCleanPageTitle());
    if (preferredTitle) {
      return `${preferredTitle}.${ext}`;
    }
    if (pageFallback) {
      return `${pageFallback}_${index + 1}.${ext}`;
    }
    if (urlFile) {
      return urlFile;
    }
    return `emme_image_${index + 1}.${ext}`;
  }

  function pickBestSrcset(srcset: string): string | null {
    const parts = srcset
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (parts.length === 0) return null;

    let bestUrl: string | null = null;
    let bestScore = -1;

    for (const part of parts) {
      const tokens = part.split(/\s+/);
      const rawUrl = tokens[0];
      if (!rawUrl) continue;
      const descriptor = tokens[1] || '';
      let score = 1;
      if (descriptor.endsWith('w')) {
        score = parseFloat(descriptor) || 1;
      } else if (descriptor.endsWith('x')) {
        score = (parseFloat(descriptor) || 1) * 1000;
      }
      if (score >= bestScore) {
        bestScore = score;
        bestUrl = rawUrl;
      }
    }

    return bestUrl;
  }

  function extractCssUrls(value: string): string[] {
    if (!value || value === 'none') return [];
    const results: string[] = [];
    const regex = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(value)) !== null) {
      if (match[2]) results.push(match[2]);
    }
    return results;
  }

  const collected = new Map<string, RawCandidate>();

  function addCandidate(candidate: RawCandidate) {
    const resolved = resolveUrl(candidate.url);
    if (!resolved) return;

    const existing = collected.get(resolved);
    if (!existing) {
      collected.set(resolved, { ...candidate, url: resolved });
      return;
    }

    const existingPixels = existing.width * existing.height;
    const nextPixels = candidate.width * candidate.height;
    collected.set(resolved, {
      url: resolved,
      width: nextPixels > existingPixels ? candidate.width : existing.width,
      height: nextPixels > existingPixels ? candidate.height : existing.height,
      source: existing.source === 'img' || candidate.source !== 'img' ? existing.source : candidate.source,
      alt: existing.alt || candidate.alt,
      title: existing.title || candidate.title,
      fromLink: existing.fromLink || candidate.fromLink,
      hintExt: existing.hintExt || candidate.hintExt,
    });
  }

  // 1. Scan <img> elements & <picture> sources
  document.querySelectorAll('img').forEach((img) => {
    const hasLazyAttr = LAZY_ATTRS.some((attr) => Boolean(img.getAttribute(attr)));
    const hasSrcset = Boolean(img.getAttribute('srcset') || img.getAttribute('data-srcset'));
    if (img.complete && img.naturalWidth === 0 && !hasLazyAttr && !hasSrcset) {
      return;
    }

    const parentAnchor = img.closest('a[href]') as HTMLAnchorElement | null;
    const anchorHref = parentAnchor?.getAttribute('href') || '';
    const anchorIsImage = IMAGE_EXT_REGEX.test(anchorHref);
    const width = img.naturalWidth || Math.round(img.getBoundingClientRect().width) || 0;
    const height = img.naturalHeight || Math.round(img.getBoundingClientRect().height) || 0;
    const alt = cleanTitleText(img.alt || img.title);
    const title = extractElementTitle(img, width);

    const picture = img.closest('picture');
    const activeSrc = img.currentSrc || img.src || img.getAttribute('src');
    const imgFallbackSrc = img.getAttribute('src') || '';
    const imgIsStandard = /\.(jpe?g|png)(?:$|[?#])/i.test(imgFallbackSrc);

    if (picture) {
      picture.querySelectorAll('source[srcset]').forEach((sourceEl) => {
        const typeAttr = (sourceEl.getAttribute('type') || '').toLowerCase();
        const isModernOnly = typeAttr.includes('avif') || typeAttr.includes('webp');
        if (isModernOnly && imgIsStandard) return;
        const best = pickBestSrcset(sourceEl.getAttribute('srcset') || '');
        if (best) {
          addCandidate({
            url: best,
            width,
            height,
            source: 'srcset',
            alt,
            title,
            fromLink: anchorIsImage,
          });
        }
      });
    }

    const srcsetAttr = img.getAttribute('srcset') || img.getAttribute('data-srcset');
    if (srcsetAttr) {
      const best = pickBestSrcset(srcsetAttr);
      if (best) {
        addCandidate({
          url: best,
          width,
          height,
          source: 'srcset',
          alt,
          title,
          fromLink: anchorIsImage,
        });
      }
    }

    for (const attr of LAZY_ATTRS) {
      const val = img.getAttribute(attr);
      if (val) {
        addCandidate({
          url: val,
          width,
          height,
          source: 'img',
          alt,
          title,
          fromLink: anchorIsImage,
        });
      }
    }

    if (activeSrc && !imgIsStandard) {
      addCandidate({
        url: activeSrc,
        width,
        height,
        source: 'img',
        alt,
        title,
        fromLink: anchorIsImage,
      });
    }
    if (imgFallbackSrc) {
      addCandidate({
        url: imgFallbackSrc,
        width,
        height,
        source: 'img',
        alt,
        title,
        fromLink: anchorIsImage,
      });
    }
  });

  // 2. Scan <a> links pointing directly to image files
  document.querySelectorAll('a[href]').forEach((anchor) => {
    const href = anchor.getAttribute('href');
    if (!href || !IMAGE_EXT_REGEX.test(href)) return;
    const imgChild = anchor.querySelector('img');
    const width = imgChild?.naturalWidth || 0;
    const title = extractElementTitle(imgChild || anchor, width);
    addCandidate({
      url: href,
      width,
      height: imgChild?.naturalHeight || 0,
      source: 'link',
      alt: cleanTitleText(imgChild?.alt || anchor.textContent),
      title,
      fromLink: true,
    });
  });

  // 3. Scan CSS background images across DOM elements
  const allElements = document.querySelectorAll('*');
  for (let i = 0; i < allElements.length; i++) {
    const el = allElements[i];
    const style = window.getComputedStyle(el);
    const bg = style.backgroundImage;
    if (bg && bg !== 'none' && bg.includes('url(')) {
      const rect = el.getBoundingClientRect();
      const width = Math.round(rect.width) || 0;
      const title = extractElementTitle(el, width);
      const urls = extractCssUrls(bg);
      for (const u of urls) {
        addCandidate({
          url: u,
          width,
          height: Math.round(rect.height) || 0,
          source: 'background',
          alt: cleanTitleText(el.getAttribute('aria-label') || el.getAttribute('title')),
          title,
          fromLink: Boolean(el.closest('a[href]')),
        });
      }
    }
  }

  // 4. Scan <video poster="...">
  document.querySelectorAll('video[poster]').forEach((video) => {
    const poster = video.getAttribute('poster');
    if (poster) {
      const rect = video.getBoundingClientRect();
      const width = Math.round(rect.width) || 0;
      const title = extractElementTitle(video, width) || getCleanPageTitle();
      addCandidate({
        url: poster,
        width,
        height: Math.round(rect.height) || 0,
        source: 'video',
        alt: cleanTitleText(video.getAttribute('title')) || title,
        title,
        fromLink: false,
      });
    }
  });

  // 5. Scan OpenGraph / Twitter meta images & link icons
  document
    .querySelectorAll(
      'meta[property="og:image"], meta[property="og:image:secure_url"], meta[name="twitter:image"], meta[name="twitter:image:src"], link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="image_src"]'
    )
    .forEach((tag) => {
      const rawUrl = tag.getAttribute('content') || tag.getAttribute('href');
      if (rawUrl) {
        const isSocialPreview = tag.tagName.toLowerCase() === 'meta' || tag.getAttribute('rel') === 'image_src';
        const title = isSocialPreview ? getCleanPageTitle() : '';
        addCandidate({
          url: rawUrl,
          width: 0,
          height: 0,
          source: 'meta',
          alt: title || tag.getAttribute('property') || tag.getAttribute('name') || tag.getAttribute('rel') || '',
          title,
          fromLink: false,
        });
      }
    });

  // 6. Scan inline <svg> elements (>= 16px)
  const serializer = new XMLSerializer();
  document.querySelectorAll('svg').forEach((svg, idx) => {
    if (svg.parentElement?.closest('svg')) return;
    const rect = svg.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w < 16 || h < 16) return;
    if (svg.children.length === 0) return;

    try {
      const clone = svg.cloneNode(true) as SVGElement;
      if (!clone.getAttribute('xmlns')) {
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      }
      if (!clone.getAttribute('width')) clone.setAttribute('width', String(w));
      if (!clone.getAttribute('height')) clone.setAttribute('height', String(h));
      const markup = serializer.serializeToString(clone);
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
      const label =
        cleanTitleText(svg.getAttribute('aria-label')) ||
        cleanTitleText(svg.querySelector('title')?.textContent) ||
        extractElementTitle(svg, w) ||
        `vector_${idx + 1}`;
      addCandidate({
        url: dataUrl,
        width: w,
        height: h,
        source: 'svg',
        alt: label,
        title: label,
        fromLink: Boolean(svg.closest('a[href]')),
        hintExt: 'svg',
      });
    } catch {
      // ignore unserializable SVGs
    }
  });

  // Finalize output list
  const pageDomain = window.location.hostname || 'local';
  const results = Array.from(collected.values()).map((item, order) => {
    const { format, ext } = detectFormat(item.url, item.hintExt);
    let domain = pageDomain;
    if (!item.url.startsWith('data:')) {
      try {
        domain = new URL(item.url).hostname || pageDomain;
      } catch {
        domain = pageDomain;
      }
    }

    const title = item.title || item.alt || '';
    return {
      id: `${order}_${item.url.slice(0, 64)}`,
      url: item.url,
      filename: inferFilename(item.url, item.title, item.alt, ext, order),
      extension: ext,
      format,
      width: item.width,
      height: item.height,
      source: item.source,
      alt: item.alt,
      title,
      fromLink: item.fromLink,
      isDataUrl: item.url.startsWith('data:'),
      domain,
      order,
    };
  });

  return results;
})();
