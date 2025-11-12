# Offline Grammar Buddy — Implementation Plan

## Project Overview

**Objective**: Build an offline, single-suggestion grammar helper Chrome/Edge extension (MV3) that runs a small, local model in-browser using WebGPU (WASM fallback). Detects text in `<input>`/`<textarea>`/simple `contenteditable`, shows one suggestion in an overlay, applies on Tab press. Model session shared across pages via SharedWorker.

**References**:
- Similar project (code assistant): https://github.com/andrisgauracs/AI-Code-Assistant
- Transformers.js tutorial: https://www.youtube.com/watch?v=NLQ_gVcjHHA

---

## Technical Requirements & Constraints

### Core Constraints
- **Language**: English only (single-language POC)
- **Target Elements**: `<input>` and `<textarea>` (MVP scope)
- **Offline Requirement**: Strict offline — no cloud fallback after initial model download
- **Suggestion UX**: Single suggestion displayed; Tab to accept; Esc to dismiss
- **Model Runtime**: SharedWorker hosts model; Content scripts handle DOM/overlay
- **Performance Target**: Learning/prototype — no strict latency requirements
- **UI Polishing**: Minimal — barebones UX, no tutorials

### Technical Stack
- **Manifest**: MV3 (Chrome/Edge)
- **Model Runtime**: `transformers.js` (browser bundle)
- **Model Format**: Quantized safetensors (q4/q8 or FP16)
- **Model Hosting**: Hugging Face or private static host
- **Storage**: IndexedDB or CacheStorage for model files
- **Communication**: MessagePort between content scripts and SharedWorker
- **Fallback**: WebGPU primary → WASM/CPU fallback

---

## Architecture Specification

### Component Overview
1. **Manifest (MV3)**: Content script injection; background service worker for lifecycle; SharedWorker for model hosting
2. **Content Script**: Attaches to focused elements; tracks keystrokes/caret; communicates with SharedWorker; displays overlay; handles Tab/Esc
3. **SharedWorker**: Loads transformers.js model; performs inference; caches model in memory; serves multiple tabs
4. **Model Storage**: Remote hosting → download once → cache in IndexedDB/CacheStorage → offline operation
5. **Fallback System**: WebGPU first → WASM fallback → status indicator in popup

### Communication Protocol
- `connect` → worker returns `{status, modelLoaded, backend}`
- `request_suggestion: {text, caretIndex, contextLen, requestId}` → returns `{replacement, start, end, requestId}`
- `cancel_request: {requestId}` → cancels queued inference

### Data Flow
1. User types → content script debounces (600-800ms idle) → sends `{text, caretIndex, requestId}` to SharedWorker
2. SharedWorker runs inference → returns `{replacement, start, end, requestId}`
3. Content script displays overlay with `replacement`
4. User presses Tab → content script replaces substring `[start,end)` with `replacement` → sets caret after inserted text

---

## File Structure

```
/
├── manifest.json
├── README.md
├── LICENSE
├── package.json
├── src/
│   ├── sw.js                    # MV3 service worker (lifecycle management)
│   ├── shared-worker.js         # SharedWorker: model loader + inference
│   ├── content.js               # Content script: caret detection, overlay, key handling
│   ├── popup/
│   │   ├── popup.html
│   │   └── popup.js             # Extension popup: status, settings
│   ├── libs/
│   │   └── transformers.bundle.js  # transformers.js browser bundle
│   ├── utils/
│   │   ├── cacheModel.js        # Model download + IndexedDB storage
│   │   ├── modelLoader.js       # Model loading logic
│   │   └── inference.js         # Inference wrapper
│   └── styles/
│       └── overlay.css          # Overlay styling
├── tests/
│   └── testpage.html            # Local test page
└── build/                       # Build output (bundled extension)
```

---

## Implementation Tasks

### Milestone 0: Repository & Scaffold
**Dependencies**: None  
**Acceptance Criteria**: Extension loads in Chrome/Edge; basic files exist; test page accessible

**Tasks**:
1. Create repository structure with file tree above
2. Create `manifest.json` with MV3 configuration:
   - Content script injection for all pages
   - Background service worker (`sw.js`)
   - SharedWorker registration
   - Popup HTML/JS
   - Permissions: `storage`, `activeTab`
3. Create skeleton files:
   - `sw.js`: Empty service worker with basic lifecycle handlers
   - `shared-worker.js`: Empty SharedWorker with message listener skeleton
   - `content.js`: Empty content script with DOM ready handler
   - `popup.html` + `popup.js`: Basic popup UI
4. Create `package.json` with:
   - Build tooling (esbuild/webpack)
   - Linting (ESLint)
   - Dev dependencies
5. Create `tests/testpage.html` with multiple `<input>` and `<textarea>` elements
6. Create `README.md` with installation instructions and privacy note
7. Create `LICENSE` file

---

### Milestone 1: Content Script & Overlay UI
**Dependencies**: Milestone 0  
**Acceptance Criteria**: Overlay appears near caret; Tab accepts mock suggestion; Esc dismisses; works on `<input>` and `<textarea>`

**Tasks**:
1. Implement caret detection in `content.js`:
   - Detect focused `<input>` and `<textarea>` elements
   - Track caret position using `selectionStart`/`selectionEnd`
   - Handle focus/blur events
2. Implement overlay element:
   - Create overlay DOM element with high z-index
   - Position near caret using `getBoundingClientRect()` and `getSelection()`
   - Style with minimal CSS (monospace/system font)
   - Hide when no suggestion
3. Implement keyboard handling:
   - Tab key: Accept suggestion (replace text, update caret)
   - Esc key: Dismiss overlay
   - Prevent default Tab behavior when overlay visible
4. Implement mock suggestion provider:
   - Hard-coded suggestion function returning `{replacement: "corrected text", start: 0, end: 5}`
   - Trigger on debounced input (600-800ms idle)
   - Display mock suggestion in overlay
5. Test overlay positioning and keyboard interactions

---

### Milestone 2: SharedWorker Messaging
**Dependencies**: Milestone 1  
**Acceptance Criteria**: Content script connects to SharedWorker; round-trip messaging works; mock suggestions returned via SharedWorker

**Tasks**:
1. Implement SharedWorker messaging API in `shared-worker.js`:
   - Handle `connect` messages → return `{status: "connected", modelLoaded: false}`
   - Handle `request_suggestion` messages → return mock `{replacement, start, end, requestId}`
   - Handle `cancel_request` messages → cancel queued requests
   - Track connected ports
2. Implement content script → SharedWorker communication:
   - Connect to SharedWorker on page load
   - Send `request_suggestion` messages with `{text, caretIndex, contextLen, requestId}`
   - Handle responses and update overlay
   - Implement request ID tracking to ignore stale responses
3. Test messaging across multiple tabs (SharedWorker should serve all)

---

### Milestone 3: Model Download & Storage
**Dependencies**: Milestone 2  
**Acceptance Criteria**: Model downloads on first run; progress indicator shown; model cached in IndexedDB; works offline after download

**Tasks**:
1. Choose model from shortlist:
   - `visheratin/t5-efficient-tiny-grammar-correction` OR
   - `AventIQ-AI/t5-small-grammar-correction`
   - Verify model format compatibility with transformers.js
2. Implement `utils/cacheModel.js`:
   - Download model files from Hugging Face/static host
   - Store in IndexedDB with metadata (`modelDownloaded: true`, version, size)
   - Implement progress callback for UI
   - Handle download errors and retries
3. Add download UI in popup:
   - Show download status and progress
   - Display model version and size
   - Show "Download Model" button on first run
4. Test offline operation after download

---

### Milestone 4: Model Loading & Inference
**Dependencies**: Milestone 3  
**Acceptance Criteria**: Model loads in SharedWorker; WebGPU/WASM detection works; inference returns suggestions; fallback to WASM if WebGPU unavailable

**Tasks**:
1. Integrate `transformers.js`:
   - Add transformers.js browser bundle to `libs/`
   - Import in SharedWorker context
2. Implement `utils/modelLoader.js`:
   - Load model from IndexedDB
   - Initialize transformers.js pipeline
   - Detect WebGPU availability
   - Fallback to WASM if WebGPU unavailable
   - Cache loaded model in memory
3. Implement `utils/inference.js`:
   - Create inference function: `infer(text, caretIndex) → {replacement, start, end}`
   - Trim context to last 512-1024 tokens before inference
   - Handle inference errors gracefully
4. Wire inference into SharedWorker:
   - Replace mock suggestion with real inference
   - Handle inference queue (cancel stale requests)
   - Return inference results via MessagePort
5. Add backend status to popup (WebGPU/WASM/Unavailable)

---

### Milestone 5: Span Detection & Safe Apply
**Dependencies**: Milestone 4  
**Acceptance Criteria**: Suggestions apply correctly; caret position preserved; IME/composition handled; no text corruption

**Tasks**:
1. Implement span detection logic:
   - Prefer model-provided `start`/`end` offsets
   - Fallback to heuristic detection (word boundaries, context)
   - Validate span bounds before applying
2. Implement safe text replacement:
   - Replace substring `[start, end)` with `replacement`
   - Preserve caret position after replacement
   - Handle multi-line text correctly
3. Implement IME/composition handling:
   - Track `compositionstart`/`compositionend` events
   - Do not trigger suggestions during composition
   - Ignore input events during composition
4. Test edge cases:
   - Empty text
   - Text at boundaries
   - Multi-line text
   - Rapid typing

---

### Milestone 6: Settings & Diagnostics
**Dependencies**: Milestone 5  
**Acceptance Criteria**: Settings page functional; diagnostics logged; model info displayed

**Tasks**:
1. Create settings page:
   - On/off toggle for extension
   - Model version and download status
   - Backend status (WebGPU/WASM)
   - Clear cache option
2. Implement diagnostics logging:
   - Model load time
   - Inference latency per request
   - Error tracking
   - Display in popup or settings page
3. Implement extension enable/disable:
   - Store preference in chrome.storage
   - Skip content script injection when disabled

---

### Milestone 7: Testing & QA
**Dependencies**: Milestone 6  
**Acceptance Criteria**: Works on Chrome & Edge; WebGPU and WASM paths tested; offline verified; multi-tab tested

**Tasks**:
1. Test on Chrome (WebGPU if available)
2. Test on Edge (WebGPU if available)
3. Test WASM fallback (disable WebGPU or use unsupported browser)
4. Verify offline operation:
   - Disable network after model download
   - Confirm suggestions still work
   - Verify no network requests
5. Test multi-tab behavior:
   - Open 2+ tabs
   - Verify SharedWorker serves all tabs
   - Confirm model stays loaded
6. Performance testing:
   - Measure model load time
   - Measure inference latency
   - Log diagnostics

---

### Milestone 8: Packaging & Documentation
**Dependencies**: Milestone 7  
**Acceptance Criteria**: Extension packages successfully; README complete; installation instructions clear

**Tasks**:
1. Create build script:
   - Bundle extension files
   - Minify where appropriate
   - Generate production manifest
2. Update README.md:
   - Installation instructions (load unpacked)
   - Privacy note (offline-only, no data collection)
   - Usage instructions
   - Troubleshooting
3. Package extension:
   - Create zip file for distribution
   - Test installation from zip
4. Add code comments and documentation

---

## Edge Cases & Robustness Requirements

### IME/Composition
- **Requirement**: Do not trigger suggestions during `compositionstart`/`compositionend`
- **Implementation**: Track composition state; ignore input events during composition

### Context Trimming
- **Requirement**: Trim context to last 512-1024 tokens before sending to model
- **Implementation**: Slice text from caret backwards; respect token limits

### Race Conditions
- **Requirement**: Ignore stale inference responses
- **Implementation**: Track incremental request IDs; compare requestId in responses

### Accessibility
- **Requirement**: Overlay keyboard accessible; Esc closes overlay
- **Implementation**: Ensure overlay focusable; handle Esc key globally

### Complex Editors
- **Note**: Google Docs, Gmail composer out of scope for MVP
- **Future**: Requires bespoke integrations

---

## Risks & Mitigations

### Risk: SharedWorker Support in MV3
- **Mitigation**: Verify compatibility early; fallback to Offscreen Document if needed; accept content script reloads as last resort

### Risk: Model Size & Load Time
- **Mitigation**: Use smallest possible model; show progress UI; consider staged download

### Risk: WebGPU Issues
- **Mitigation**: Implement WASM fallback early; test both paths; provide clear status indicators

### Risk: MV3 Service Worker Lifecycle
- **Mitigation**: Keep only management in service worker; SharedWorker/offscreen holds model state

---

## Acceptance Criteria (POC)

- [ ] Suggestion overlay displays relevant grammar suggestion within ~1-5s after model load
- [ ] Tab reliably applies suggestion to `<input>`/`<textarea>` without breaking caret position
- [ ] Extension works offline after initial download (no network requests for inference)
- [ ] SharedWorker serves suggestions to at least two tabs concurrently (model stays loaded)
- [ ] WebGPU and WASM fallback both functional
- [ ] Settings page shows model status and backend type
- [ ] Diagnostics log shows model load time and inference latency

---

## References & Resources

### Documentation
- `transformers.js` docs & browser examples (SharedWorker integration)
- Hugging Face model pages for T5 grammar correction variants
- IndexedDB/CacheStorage API documentation
- Chrome Extension MV3 documentation

### Research Tools
- Use MCP helpers (Brave Search, Context7 docs, Sequential Thinking) for:
  - Latest transformers.js API changes
  - Model conversion/quantization procedures
  - Browser compatibility issues
  - Debugging assistance

---

## Model Selection Notes

**Candidates**:
1. `visheratin/t5-efficient-tiny-grammar-correction`
2. `AventIQ-AI/t5-small-grammar-correction`

**Selection Criteria**:
- Smallest model size (< 100MB quantized)
- Compatible with transformers.js
- Grammar correction task (not general text generation)
- Available in safetensors format

**Action Required**: Research and select one model; verify transformers.js compatibility; document download URLs and model metadata.
