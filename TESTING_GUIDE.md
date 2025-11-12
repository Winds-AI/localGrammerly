# Testing Guide - Offline Grammar Buddy Extension

## Quick Start

1. **Build the extension**: `pnpm build`
2. **Load in Chrome**: Go to `chrome://extensions/`, enable Developer mode, click "Load unpacked", select the `dist` folder
3. **Test on any website with text inputs**

## Recommended Test Websites

### Simple Text Inputs (Best for Testing)

#### 1. **Google Search**
- **URL**: `https://www.google.com`
- **How to test**: Type in the search box
- **Expected**: Grammar suggestions appear after typing
- **Note**: Simple input field, good for basic testing

#### 2. **DuckDuckGo**
- **URL**: `https://duckduckgo.com`
- **How to test**: Type in the search box
- **Expected**: Grammar suggestions appear

#### 3. **Local Test Page** (Recommended for Development)
- **File**: `tests/testpage.html`
- **How to test**: 
  - Open `tests/testpage.html` in Chrome
  - Type in the input or textarea fields
  - Test Tab to accept, Esc to dismiss
- **Advantages**: 
  - Controlled environment
  - Multiple input types
  - No external dependencies

### Text Areas (Multi-line Text)

#### 4. **Reddit**
- **URL**: `https://www.reddit.com`
- **How to test**: 
  - Go to any subreddit
  - Click "Create Post" or comment on a post
  - Type in the textarea
- **Expected**: Grammar suggestions appear as you type

#### 5. **Twitter/X**
- **URL**: `https://twitter.com` or `https://x.com`
- **How to test**: 
  - Click "What's happening?" or compose a tweet
  - Type in the textarea
- **Expected**: Grammar suggestions appear

#### 6. **Facebook**
- **URL**: `https://www.facebook.com`
- **How to test**: 
  - Go to your feed
  - Click "What's on your mind?"
  - Type in the textarea
- **Expected**: Grammar suggestions appear

#### 7. **LinkedIn**
- **URL**: `https://www.linkedin.com`
- **How to test**: 
  - Click "Start a post"
  - Type in the textarea
- **Expected**: Grammar suggestions appear

### Email Composer (May have limitations)

#### 8. **Gmail**
- **URL**: `https://mail.google.com`
- **How to test**: 
  - Click "Compose"
  - Type in the email body
- **Note**: Gmail uses a contenteditable div, which may not work perfectly (out of scope for MVP)

#### 9. **Outlook Web**
- **URL**: `https://outlook.live.com`
- **How to test**: 
  - Click "New message"
  - Type in the email body
- **Note**: May use contenteditable, test with caution

### Forms & Comment Sections

#### 10. **GitHub Issues/Comments**
- **URL**: `https://github.com`
- **How to test**: 
  - Go to any repository
  - Click "New Issue" or comment on an issue
  - Type in the textarea
- **Expected**: Grammar suggestions appear

#### 11. **Stack Overflow**
- **URL**: `https://stackoverflow.com`
- **How to test**: 
  - Click "Ask Question" or answer a question
  - Type in the textarea
- **Expected**: Grammar suggestions appear

#### 12. **Wikipedia Edit**
- **URL**: `https://www.wikipedia.org`
- **How to test**: 
  - Go to any article
  - Click "Edit"
  - Type in the textarea
- **Expected**: Grammar suggestions appear

## What to Test

### Basic Functionality
- [ ] Extension loads without errors
- [ ] Model loads successfully (check console for `[SW] Model loaded`)
- [ ] Suggestions appear after typing (wait 600-800ms after stopping)
- [ ] Overlay appears near the input field
- [ ] Tab key accepts the suggestion
- [ ] Esc key dismisses the suggestion

### Edge Cases
- [ ] Works with multiple tabs open
- [ ] Works after service worker restart (close all tabs, reopen)
- [ ] Works offline (after initial model download)
- [ ] Handles long text inputs
- [ ] Handles special characters
- [ ] Doesn't interfere with IME/composition (typing in other languages)

### Performance
- [ ] First model load time (check console)
- [ ] Suggestion response time (should be 1-5 seconds)
- [ ] Memory usage (check Chrome Task Manager)

## Console Messages to Look For

### Success Indicators
```
[SW] Loading model...
[SW] Model loaded: {loaded: true, backend: 'webgpu'|'wasm', loadTime: ...}
[Content] Using chrome.runtime messaging fallback
[Content] Worker status: ready webgpu
```

### Error Indicators
```
[SW] Failed to initialize SharedWorker: ...
[SW] Model loading failed: ...
[Content] Failed to connect to SharedWorker: ...
```

## Known Limitations

1. **Complex Editors**: Google Docs, Notion, etc. use contenteditable divs - not supported in MVP
2. **Service Worker Restarts**: Model reloads when Chrome terminates the service worker
3. **First Load**: Model download takes time on first use
4. **Single Suggestion**: Only shows one suggestion at a time

## Troubleshooting

### Extension Not Working?
1. Check console for errors (`F12` → Console tab)
2. Verify extension is loaded: `chrome://extensions/`
3. Check service worker status: Click "service worker" link in extension details
4. Reload the extension if needed

### Model Not Loading?
1. Check internet connection (needed for first download)
2. Check console for model loading errors
3. Verify `@huggingface/transformers` is installed
4. Check browser console for WebGPU/WASM availability

### Suggestions Not Appearing?
1. Wait 600-800ms after stopping typing
2. Check if input/textarea is focused
3. Verify model is loaded (check console)
4. Try typing a sentence with a grammar error

## Best Test Scenarios

### Scenario 1: Basic Grammar Check
1. Go to Google Search
2. Type: "i am go to store" (grammar error)
3. Wait for suggestion
4. Press Tab to accept correction

### Scenario 2: Multi-line Text
1. Go to Reddit
2. Create a post
3. Type multiple sentences with errors
4. Test suggestions at different positions

### Scenario 3: Offline Test
1. Load extension and let model download
2. Disconnect internet
3. Try typing on any website
4. Verify suggestions still work

## Performance Benchmarks

- **Model Load Time**: Should be < 30 seconds on first load
- **Suggestion Response**: Should be 1-5 seconds after typing stops
- **Memory Usage**: Check Chrome Task Manager (should be reasonable)

## Reporting Issues

When reporting issues, include:
1. Website URL
2. Browser version
3. Extension version
4. Console errors
5. Steps to reproduce
6. Expected vs actual behavior

