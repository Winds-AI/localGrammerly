// Service Worker for MV3 extension
// Handles lifecycle, settings management, and model inference
// Note: Model will reload when service worker restarts (MV3 limitation)

// Make this a module to avoid global scope conflicts
export {};

// Import model loader functions
// Note: We'll need to import these dynamically or bundle them
// For now, we'll use a simpler approach: import the model loader code directly
import { loadModel, getCorrection, getModelStatus, isModelLoaded } from './utils/model-loader.js';

let modelLoadingPromise: Promise<void> | null = null;

// Initialize model loading
async function ensureModelLoaded(): Promise<void> {
  if (isModelLoaded()) {
    return;
  }
  
  if (modelLoadingPromise) {
    return modelLoadingPromise;
  }
  
  modelLoadingPromise = (async () => {
    try {
      console.log('[SW] Loading model...');
      const status = await loadModel();
      console.log('[SW] Model loaded:', status);
      
      // Broadcast status to all connected tabs
      chrome.runtime.sendMessage({
        type: 'status',
        status: status.loaded ? 'ready' : 'error',
        backend: status.backend,
      }).catch(() => {
        // Ignore errors if no listeners
      });
    } catch (error) {
      console.error('[SW] Model loading failed:', error);
      chrome.runtime.sendMessage({
        type: 'status',
        status: 'error',
        backend: 'unavailable',
      }).catch(() => {
        // Ignore errors
      });
    } finally {
      modelLoadingPromise = null;
    }
  })();
  
  return modelLoadingPromise;
}

// Handle messages from content scripts/popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  // Handle message asynchronously
  (async () => {
    try {
      if (message.type === 'connect') {
        // Ensure model is loaded and send status
        await ensureModelLoaded();
        const status = getModelStatus();
        sendResponse({
          type: 'status',
          status: status.loaded ? 'ready' : (status.error ? 'error' : 'loading'),
          backend: status.backend,
        });
      } else if (message.type === 'request_suggestion') {
        // Ensure model is loaded
        if (!isModelLoaded()) {
          await ensureModelLoaded();
        }
        
        if (!isModelLoaded()) {
          sendResponse({
            type: 'suggestion_response',
            replacement: message.text,
            start: message.caretIndex,
            end: message.caretIndex,
            error: 'Model not loaded',
          });
          return;
        }
        
        // Extract context around caret position
        const contextLen = message.contextLen || 512;
        const startIdx = Math.max(0, message.caretIndex - contextLen);
        const endIdx = Math.min(message.text.length, message.caretIndex + contextLen);
        const context = message.text.substring(startIdx, endIdx);
        
        // Get correction from model
        const correctedText = await getCorrection(context);
        
        // Send response
        sendResponse({
          type: 'suggestion_response',
          replacement: correctedText,
          start: startIdx,
          end: endIdx,
        });
      } else if (message.type === 'cancel_request') {
        // Placeholder for cancellation logic
        console.log('[SW] Request cancelled');
        sendResponse({ type: 'cancelled' });
      }
    } catch (error: any) {
      console.error('[SW] Error handling message:', error);
      sendResponse({
        type: 'error',
        error: error.message || 'Unknown error',
      });
    }
  })();
  
  // Return true to indicate we'll send response asynchronously
  return true;
});

chrome.runtime.onInstalled.addListener((details) => {
  console.log('[SW] Extension installed/updated:', details.reason);
  
  if (details.reason === 'install') {
    // First install - initialize default settings
    chrome.storage.local.set({
      enabled: true,
      modelDownloaded: false,
    });
  }
});

chrome.runtime.onStartup.addListener(() => {
  console.log('[SW] Extension startup');
  initSharedWorker();
});

// Placeholder for future update logic
chrome.runtime.onUpdateAvailable.addListener(() => {
  console.log('[SW] Update available');
});

