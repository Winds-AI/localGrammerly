# Offline Grammar Buddy

An offline grammar checker Chrome/Edge extension (MV3) that uses local AI models running in the browser. No data is sent to external servers - all processing happens locally using WebGPU or WASM fallback.

## Features

- **Offline-first**: Works completely offline after initial model download
- **Privacy-focused**: No data leaves your browser
- **Single suggestion**: Shows one grammar suggestion at a time
- **Keyboard shortcuts**: Tab to accept, Esc to dismiss
- **Shared model**: Model stays loaded across multiple tabs using SharedWorker

## Installation

### Development Build

1. Clone this repository
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Build the extension:
   ```bash
   pnpm build
   ```
   Or watch for changes:
   ```bash
   pnpm watch
   ```
4. Load the extension in Chrome/Edge:
   - Open `chrome://extensions/` (or `edge://extensions/`)
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dist/` folder

## Development

### Project Structure

```
localGrammerly/
├── manifest.json          # MV3 manifest
├── sw.ts                  # Service worker
├── shared-worker.ts       # SharedWorker (model host)
├── content.ts             # Content script (DOM/overlay)
├── popup/                 # Extension popup UI
├── tests/                 # Test pages
├── dist/                  # Build output (load this in browser)
└── package.json           # Dependencies
```

### Scripts

- `pnpm build` - Build the extension
- `pnpm watch` - Watch for changes and rebuild
- `pnpm lint` - Run ESLint
- `pnpm test:local` - Open test page (instructions in tests/testpage.html)

### Testing

1. Build the extension (`pnpm build`)
2. Load it in Chrome/Edge
3. Open `tests/testpage.html` in a browser tab
4. Type in the input fields and test the suggestion overlay

## Privacy

This extension operates completely offline. After the initial model download, no network requests are made. All grammar checking happens locally in your browser using WebGPU or WASM.

## Status

This is a POC (Proof of Concept) project. Current status:
- ✅ Basic extension scaffold
- ✅ Content script with overlay UI
- ✅ SharedWorker messaging
- ⏳ Model integration (transformers.js)
- ⏳ Model download and caching

## License

No license specified (POC project).

