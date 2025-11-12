# Errors and Challenges Encountered

## Build & Configuration Issues

### 1. esbuild Config Error: `outdir` and `outfile` Conflict
**Error**: `Cannot use both "outdir" and "outfile"`
**Solution**: Removed `outdir` from `baseConfig` since we're using `outfile` for each entry point
**File**: `esbuild.config.js`

### 2. TypeScript Module Scope Conflicts
**Error**: Duplicate function declarations, `self` redeclaration in SharedWorker
**Solution**: Added `export {};` to all TypeScript files to make them proper modules
**Files**: `sw.ts`, `content.ts`, `popup/popup.ts`, `shared-worker.ts`

### 3. SharedWorker TypeScript Type Errors
**Error**: `Cannot redeclare block-scoped variable 'self'`, `No overload matches for addEventListener('connect', ...)`
**Solution**: Used `globalThis` cast and proper type handling for SharedWorker connect events
**File**: `shared-worker.ts`

### 4. ESLint Configuration Migration
**Error**: ESLint 9 requires flat config format, old `.eslintrc.json` deprecated
**Solution**: Migrated to `eslint.config.mjs` with flat config format, added required dependencies (`@eslint/js`, `globals`, `typescript-eslint`)
**Files**: `.eslintrc.json` (deleted), `eslint.config.mjs` (created), `package.json`

## Chrome Extension MV3 Issues

### 5. Manifest Service Worker Type Mismatch
**Error**: Manifest had `"type": "module"` but service worker was built as IIFE
**Solution**: Removed `"type": "module"` from manifest background section
**File**: `manifest.json`

### 6. SharedWorker Not Accessible from Content Scripts
**Error**: `[Content] Failed to connect to SharedWorker: [object DOMException]`
**Challenge**: MV3 extensions have restrictions on SharedWorkers created from content scripts
**Solution**: Implemented fallback to `chrome.runtime.sendMessage()` through service worker
**Files**: `content.ts`

### 7. Service Worker Cannot Create SharedWorkers
**Error**: `[SW] Failed to initialize SharedWorker: ReferenceError: SharedWorker is not defined`
**Challenge**: Service workers in MV3 cannot create SharedWorkers (API not available)
**Solution**: Moved model hosting directly into service worker, removed SharedWorker dependency
**Files**: `sw.ts`, `esbuild.config.js`

## Architecture Decisions

### 8. Model Hosting Strategy Change
**Original Plan**: Use SharedWorker to keep model loaded across tabs
**Reality**: MV3 limitations prevent SharedWorker usage from both content scripts and service workers
**Final Solution**: Host model in service worker (reloads when service worker restarts, but simpler and works)
**Trade-off**: Model reloads on service worker restart (acceptable for POC)

### 9. Package Updates Required
**Issue**: Several packages were deprecated or outdated
**Action**: Updated to latest versions:
- `@types/chrome`: `^0.0.268` → `^0.1.28`
- `@types/node`: `^20.0.0` → `^24.10.1`
- `esbuild`: `^0.19.0` → `^0.27.0`
- `eslint`: `^8.0.0` → `^9.39.1`
- `typescript`: `^5.0.0` → `^5.9.3`
**File**: `package.json`

## Current Limitations

### 10. Service Worker Lifecycle
**Limitation**: Service workers in MV3 are ephemeral and can be terminated by Chrome
**Impact**: Model will reload when service worker restarts
**Mitigation**: Model caching in IndexedDB helps, but initial load still required
**Future**: Could implement Offscreen Document approach for persistent model hosting

### 11. SharedWorker File Still Generated
**Note**: `shared-worker.js` is still built but not currently used
**Reason**: Kept for potential future use or if MV3 restrictions change
**File**: `shared-worker.ts`, `shared-worker.js` (in dist/)

## Lessons Learned

1. **MV3 Restrictions**: SharedWorkers have limited support in MV3 extensions
2. **Service Worker Limitations**: Cannot create SharedWorkers, must host model directly
3. **Build Tools**: esbuild requires careful configuration when mixing `outdir` and `outfile`
4. **TypeScript Modules**: Always use `export {}` to avoid global scope conflicts
5. **ESLint Migration**: ESLint 9 requires flat config format
6. **Fallback Patterns**: Always implement fallbacks for MV3-restricted APIs

## Future Improvements

- [ ] Implement Offscreen Document approach for persistent model hosting
- [ ] Add better error handling and user feedback for model loading failures
- [ ] Optimize model loading time with progress indicators
- [ ] Consider Web Workers as alternative to SharedWorkers
- [ ] Remove unused `shared-worker.js` if not needed

