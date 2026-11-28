# EmmE Image Downloader

A fast, privacy-first Manifest V3 browser extension for Google Chrome, Microsoft Edge, and Brave to scan, filter, inspect, convert, and bulk-download images from any webpage.

![EmmE Image Downloader Preview](docs/preview.jpg)

## Key Features

- **Comprehensive Page Scanner**: Detects `<img>` tags, highest-resolution `<picture>` / `srcset` sources, lazy-loaded attributes, CSS `background-image` URLs, direct image links, `<video poster>` previews, OpenGraph metadata, and inline `<svg>` vectors.
- **Deep Scroll Scan**: Automatically scrolls through lazy-loaded and infinite-scroll pages to capture off-screen media before scanning.
- **Smart Title Naming**: Automatically extracts meaningful image/card/video titles from the page DOM instead of saving generic names like `hqdefault.jpg` or `unnamed.png`, with full Unicode support.
- **Windows-Safe Format Conversion**: Built-in on-device converter (`Win-Safe JPG`, `AVIF → JPG`, `All → JPG`, `All → PNG`, or `Original`) so modern `.avif` and `.webp` web images open cleanly in Windows Photos and standard editors.
- **Precision Filtering & Batch Selection**: Filter by URL/title/alt text (with `*wildcard*` and `Regex`), file format pills, resolution presets (`Medium`, `HD`, `Full HD`, `Icons`, or custom `Min/Max` dimensions), aspect orientation, and `Shift+Click` range selection.
- **ZIP Archive Export**: Bundle selected images into a single `.zip` file with automatic duplicate filename resolution.
- **Lightbox Studio Inspector**: Preview full-size images on Checkerboard, Dark, or Light backdrops, inspect pixel dimensions and file size, copy image pixels directly to clipboard, or convert and export individual files.
- **Popup, Side Panel & Context Menu**: Use from the toolbar popup, open in the browser Side Panel for side-by-side browsing, or right-click any image to quick-save.
- **100% Local Processing**: All scanning, format conversion, and ZIP packaging run locally inside your browser with zero external tracking or servers.

## Installation (Load Unpacked)

1. Clone this repository:
   ```bash
   git clone https://github.com/epunmanula/image-downloader-web-browser.git
   cd image-downloader-web-browser
   ```
2. Install dependencies and build the extension:
   ```bash
   npm install
   npm run build
   ```
3. Open `chrome://extensions/` in Chrome (or `edge://extensions/` in Edge).
4. Enable **Developer mode** in the top-right corner.
5. Click **Load unpacked** and select the generated `dist/` folder.

## Custom Filename Tokens

Open **Settings** inside the extension to customize your download subfolder (inside Chrome's `Downloads` directory) and filename template using any combination of tokens:

| Token | Output |
| :--- | :--- |
| `{name}` | Smart filename or original file stem |
| `{title}` | Extracted DOM/card/page title |
| `{index3}` | Zero-padded batch index (`001`, `002`, ...) |
| `{domain}` | Source website hostname |
| `{dims}` | Image pixel dimensions (`1920x1080`) |
| `{date}` | Current date (`YYYY-MM-DD`) |

## Development

```bash
npm test      # Run unit tests (Vitest)
npm run dev   # Start local Vite UI preview
npm run build # Type-check and build dist/
```

## License

[MIT](LICENSE) © [Epun Manula](https://github.com/epunmanula)
