# Model Caching Debug Guide

## Where to Find Cached Models

transformers.js uses **CacheStorage API** to cache models, not IndexedDB or Local Storage.

### How to View Cached Models in Chrome DevTools

1. **Open DevTools** (F12)
2. Go to **Application** tab
3. Look for **Cache Storage** section (left sidebar)
4. Expand **Cache Storage**
5. You should see caches like:
   - `transformers.js-cache-*` or similar
   - `chrome-extension://<your-extension-id>/cache/`

### Alternative: Check Network Tab

1. Open **Network** tab in DevTools
2. Filter by **JS** or **Other**
3. Look for requests to:
   - `huggingface.co` (model files)
   - `cdn.jsdelivr.net` (transformers.js files)
   - Model weight files (`.onnx`, `.bin`, etc.)

### Check Service Worker Console

1. Go to `chrome://extensions/`
2. Find your extension
3. Click **"service worker"** link (opens DevTools for service worker)
4. Check console for:
   - `[ModelLoader] Model downloaded and cached successfully`
   - `[ModelLoader] Available caches: [...]`

## Debugging Steps

### Step 1: Check if Model is Loading

Open service worker console and look for:
```
[SW] Loading model...
[ModelLoader] Downloading model: onnx-community/grammar_error_correcter_v1-ONNX
[ModelLoader] Model downloaded and cached successfully
[ModelLoader] Available caches: [...]
```

### Step 2: Check CacheStorage

1. Open DevTools → Application → Cache Storage
2. Refresh the page
3. Look for cache entries
4. If empty, the model might not be downloading

### Step 3: Check Network Requests

1. Open DevTools → Network
2. Trigger a suggestion request (type in an input)
3. Look for:
   - Model file downloads (first time only)
   - Should see files from `huggingface.co`

### Step 4: Verify Model is Actually Cached

After first load, disconnect internet and try again:
- If it works offline → model is cached ✅
- If it fails → model is not cached ❌

## Common Issues

### Issue: No Cache Storage Visible

**Possible causes:**
1. Model hasn't loaded yet
2. CacheStorage not supported in service worker context
3. Extension origin issue

**Solution:**
- Check service worker console for errors
- Verify model is actually loading
- Check if `caches` API is available

### Issue: Model Downloads Every Time

**Possible causes:**
1. Cache not persisting
2. Service worker restarting clears cache
3. CacheStorage quota exceeded

**Solution:**
- Check browser storage quota
- Verify CacheStorage is working
- Check service worker lifecycle

### Issue: Cache Storage Shows Empty

**Possible causes:**
1. Models cached under different origin
2. Cache names are dynamic
3. Need to refresh DevTools

**Solution:**
- Refresh Application tab
- Check all cache entries
- Look for any cache starting with `transformers` or `hf`

## Manual Cache Inspection

### Using Console

Open service worker console and run:

```javascript
// List all caches
caches.keys().then(keys => console.log('Caches:', keys));

// Check a specific cache
caches.open('transformers.js-cache').then(cache => {
  cache.keys().then(keys => console.log('Cache entries:', keys));
});
```

### Check Storage Usage

1. DevTools → Application → Storage
2. Check **Usage** section
3. Look for CacheStorage usage

## Expected Behavior

### First Load
- Model downloads from HuggingFace
- Files cached in CacheStorage
- Takes 30-60 seconds (depending on model size)

### Subsequent Loads
- Model loads from cache
- Much faster (1-5 seconds)
- No network requests

### After Service Worker Restart
- Model should load from cache
- If not, check CacheStorage persistence

## Troubleshooting Commands

Run these in service worker console:

```javascript
// Check if CacheStorage is available
console.log('CacheStorage available:', 'caches' in self);

// List all caches
caches.keys().then(console.log);

// Check transformers.js cache
caches.open('transformers.js-cache').then(cache => {
  cache.keys().then(keys => {
    console.log('Model files cached:', keys.length);
    keys.forEach(key => console.log(key.url));
  });
});
```

## Notes

- CacheStorage is **origin-specific** (chrome-extension://<id>)
- Models are cached per extension installation
- Clearing extension data clears cache
- Cache persists across browser restarts
- Service worker restarts don't clear cache (but model in memory is lost)

