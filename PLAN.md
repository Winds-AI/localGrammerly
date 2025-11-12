```
# Offline Grammar Buddy — High-Level Plan (MD)


Reference Similar Github Project but for code: https://github.com/andrisgauracs/AI-Code-Assistant

Reference youtube video for transformer js: https://www.youtube.com/watch?v=NLQ_gVcjHHA

## Project goal
Build an **offline, single-suggestion grammar helper** Chrome/Edge extension (MV3) that runs a **small, local model** in-browser (WebGPU primary, WASM fallback). It detects text being typed in `<input>` / `<textarea>` / simple `contenteditable`, shows **one** suggestion in a small overlay, and applies the suggestion when the user presses **Tab**. Model session is shared across pages using a **SharedWorker**.

---

## Top-level constraints / decisions (your choices)
- Language: **English** (single-language for POC)  
- Scope (POC): **basic** — `<input>` and `<textarea>` first.  
- Offline requirement: **strict offline** — no cloud fallback.  
- Suggestion UX: **one suggestion**; apply with **Tab**; Esc to dismiss.  
- Model: **you decide** which model to use from shortlist (we will support small T5-like models).  
- Runtime placement: **Shared Worker** (model host); Content scripts handle DOM & overlay.  
- Target: Learn & prototype (no strict latency target).  
- License: no special licensing constraints for now (you will decide).  
- Polishing: Minimal — no UI tutorials; barebones UX.  
- Team: **you are sole developer**.

---

## High-level architecture
1. **Manifest (MV3)** — content script injects into pages; background service worker for lifecycle tasks (updates / settings); Shared Worker holds the loaded model and inference loop.  
2. **Content script** — attaches to focused elements; tracks keystrokes, caret; communicates with SharedWorker for suggestions; displays suggestion overlay; handles Tab/Esc.  
3. **SharedWorker** — loads `transformers.js` model (quantized weights), performs inference on request, caches model in memory, serves multiple tabs/pages.  
4. **Model storage** — host model files remotely (Hugging Face or private hosting) and download once to browser cache (IndexedDB / CacheStorage). Strict offline means model must be downloaded and cached; then extension works offline.  
5. **Fallback** — WebGPU first; WASM/CPU fallback if WebGPU unavailable. Provide a small status indicator in extension popup (loaded / using WASM / WebGPU unavailable).

---

## MVP feature list (what we'll build)
- [ ] Basic extension scaffold (manifest, service worker, content script, shared worker)  
- [ ] Simple overlay UI next to caret with single suggestion  
- [ ] Tab → accept replacement; Esc → dismiss  
- [ ] Model loader in SharedWorker (transformers.js) with WebGPU + WASM fallback  
- [ ] First-run download & cache to IndexedDB with progress indicator (minimal)  
- [ ] Basic span handling: model returns a replacement string and (optionally) start/end offsets; apply safely  
- [ ] Basic settings page (on/off toggle, model version info, download status)  
- [ ] Diagnostics log for model load time and inference latency (for your learning)

---

## Epics & milestones (dev tasks broken down)
### Milestone 0 — Repo & scaffold
- Create repo, README, LICENSE.
- Add MV3 `manifest.json`, skeleton `sw.js` (service worker), `content.js`, `shared-worker.js`, and a minimal popup `popup.html`.
- Add dev tooling: local test page(s), bundler (esbuild/webpack), linting.

### Milestone 1 — Content script + UI
- Implement caret detection for `<input>` and `<textarea>`.
- Implement overlay element near element (initially near element bounding box).
- Implement key-handling: Tab accepts suggestion, Esc dismisses.
- Mock suggestion provider (hard-coded suggestion) to verify UX.

### Milestone 2 — SharedWorker messaging & lifecycle
- Implement SharedWorker skeleton and messaging API (connect, requestSuggestion, cancel).
- Wire content script to SharedWorker and confirm round-trip messaging with mock.

### Milestone 3 — Model loader & inference (transformers.js)
- Integrate `transformers.js` (browser bundle) inside SharedWorker or offscreen context.
- Implement model download to CacheStorage / IndexedDB with progress reporting.
- Implement load flow: load model, initialize WebGPU context if available, fallback to WASM.
- Implement inference API: receives `{text, caretIndex}`, returns `{replacement, start?, end?}`.

### Milestone 4 — Span detection & safe apply
- Implement logic to compute exact replacement span (prefer model-provided offsets; fallback to heuristic).
- Ensure composition/IME safe handling and selection/caret preservation.

### Milestone 5 — Testing & QA (POC-level)
- Test on Chrome & Edge on at least one machine with WebGPU and one without (WASM).
- Verify offline behavior (work after first-run download, no network).
- Measure model load time and inference latency; log diagnostics.

### Milestone 6 — Packaging & release
- Small README on how to install (load unpacked) and a privacy note (offline-only).
- Package extension for your testing.

---

## Implementation details & recommended tech choices
- **Model runtime**: `transformers.js` (WebGPU + WASM fallback). Use its browser bundle in the SharedWorker.  
- **Model format**: prefer `safetensors` or `pt` weights converted & quantized to a browser-friendly format (q4/q8 or FP16). For first POC use an already small T5 variant that can be exported.  
- **Model hosting**: host model on Hugging Face or your own static file host; download on first use and cache. (MV3 extension packages have size limits; do not bundle huge weights.)  
- **Storage**: use **IndexedDB** or **CacheStorage** for model files. Use a small metadata entry to signal `modelDownloaded: true`.  
- **SharedWorker**: central model host to keep the model loaded between tabs. (Note: verify Chrome MV3 SharedWorker compatibility for your extension environment — if not possible, fallback to Offscreen Document approach.)  
- **Communication**: `MessagePort` between content scripts and SharedWorker; define simple protocol:
  - `connect` → worker returns `status`  
  - `request_suggestion: {text, caretIndex, contextLen}` → returns `{replacement, start, end}`  
  - `cancel_request` → cancels queued inference  
- **UI**: minimal overlay with monospace or system font; invisible when no suggestion. Keep z-index high but avoid site interference.

---

## Data flows & example request
1. User types → content script debounces (e.g., 600–800ms idle) → sends `{text, caretIndex}` to SharedWorker.  
2. SharedWorker runs inference and returns `{replacement, start, end}`.  
3. Content script displays overlay with `replacement`.  
4. User presses **Tab** → content script replaces substring `[start,end)` with `replacement` and sets caret after inserted text.

---

## Edge cases & notes (for robustness)
- IME/composition events: do not trigger suggestions while `compositionstart`/`compositionend` is active.  
- Multi-line / large context: trim context to last N chars (e.g., 512–1024 tokens) before sending to model.  
- Race conditions: track an incremental request ID; ignore stale responses.  
- Accessibility: ensure overlay is keyboard reachable; Esc must close overlay.  
- Complex editors (Google Docs, Gmail composer): out-of-scope for MVP (will need bespoke integrations).

---

## Risks & mitigations
- **SharedWorker support**: If MV3 restricts SharedWorker in the environment, fall back to **Offscreen Document** approach or keep model in content script and accept reloads. (Check during implementation.)  
- **Model size & load time**: Use smallest possible model for POC; show minimal progress UI during first download. Optionally support staged download (tiny core first).  
- **WebGPU issues**: implement and verify wasm fallback early to avoid being blocked by GPU quirks.  
- **Browser MV3 lifecycle**: service workers can be ephemeral — keep only management in service worker; SharedWorker/offscreen should hold model.

---

## Minimal API & file map (suggested)
```

/src
manifest.json
sw.js                  # MV3 service worker (management only)
shared-worker.js       # SharedWorker: model loader + inference
content.js             # Content script: caret, overlay, key handling
popup/
popup.html
popup.js
libs/
transformers.bundle.js  # transformers.js browser bundle (or import)
utils/
cacheModel.js        # download + store model files
tests/
testpage.html

```

---

## Quick checklist to start coding (immediate next actions)
1. Create repo and MV3 scaffold (manifest + skeleton files).  
2. Implement content script overlay + mock suggestion (validate Tab accept UX).  
3. Implement SharedWorker messaging with mock responses.  
4. Pick one small model from shortlist (e.g., `visheratin/t5-efficient-tiny-grammar-correction` or `AventIQ-AI/t5-small-grammar-correction`) and add placeholder metadata for download URL.  
5. Integrate `transformers.js` into SharedWorker and implement model download + simple inference path.  
6. Test WebGPU vs WASM fallback behaviour and verify offline operation after download.

---

## Minimal acceptance criteria for POC
- Suggestion overlay displays a relevant grammar suggestion within ~1–5s on your test machine after model load.  
- Tab reliably applies suggestion to `<input>` / `<textarea>` without breaking caret position.  
- Extension works offline after initial download (no network requests required for inference).  
- SharedWorker serves suggestions to at least two tabs concurrently (model stays loaded).

---

## Helpful references (for your learning)
- `transformers.js` docs & browser examples (use for SharedWorker integration).  
- Hugging Face model pages for the chosen small T5 variants (to download/convert weights).  
- IndexedDB/CacheStorage examples for storing model files in browser.

## Research & assistance workflow
- Use MCP helpers (Brave Search, Context7 docs, Sequential Thinking) to pull the latest info, integrate third-party libraries/models, and debug issues before committing changes.

---

## Final notes
- I’ll assume you want a **practical, minimal POC** that emphasizes learning and local-first operation.  
- I will **not** add UI polish or multi-language support at this stage.  
- Next step I can do for you (pick one):  
  - **(A)** Generate the repo scaffold & example files (manifest, mocked content script, SharedWorker messaging) — so you can run and test UX immediately.  
  - **(B)** Prepare the exact commands / scripts to convert one chosen Hugging Face model to a browser-compatible quantized format and a simple download + load snippet for `transformers.js`.  
  - **(C)** Do both A + B.

Tell me which next step (A / B / C) you want me to execute and I’ll produce the code and instructions right away.
```
