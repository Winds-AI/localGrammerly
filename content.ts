// Content script for DOM interaction and overlay display
// Handles input/textarea focus, caret tracking, and keyboard events

// Make this a module to avoid global scope conflicts
export {};

interface SuggestionOverlay {
  element: HTMLDivElement;
  currentSuggestion: string | null;
  startIndex: number;
  endIndex: number;
}

let overlay: SuggestionOverlay | null = null;
let sharedWorkerPort: MessagePort | null = null;
let currentInput: HTMLInputElement | HTMLTextAreaElement | null = null;
let debounceTimer: number | null = null;
let isComposing = false;

// Initialize SharedWorker connection
// Note: SharedWorkers from content scripts may not work in MV3
// Fallback: Use chrome.runtime messaging to service worker
function initSharedWorker(): void {
  // Try SharedWorker first
  try {
    const workerUrl = chrome.runtime.getURL('shared-worker.js');
    console.log('[Content] Attempting to connect to SharedWorker:', workerUrl);
    
    const worker = new SharedWorker(workerUrl, {
      type: 'module',
    });
    
    sharedWorkerPort = worker.port;
    
    // Handle errors from the worker
    worker.port.onerror = (error) => {
      console.error('[Content] SharedWorker port error:', error);
      // Fallback to chrome.runtime messaging
      fallbackToRuntimeMessaging();
    };
    
    sharedWorkerPort.onmessage = (e: MessageEvent) => {
      handleWorkerMessage(e.data);
    };
    
    sharedWorkerPort.onerror = (error) => {
      console.error('[Content] SharedWorker message error:', error);
      // Fallback to chrome.runtime messaging
      fallbackToRuntimeMessaging();
    };
    
    sharedWorkerPort.start();
    
    // Send connect message
    sharedWorkerPort.postMessage({ type: 'connect' });
    
    console.log('[Content] SharedWorker connected');
    return;
  } catch (error: any) {
    console.warn('[Content] SharedWorker not available (expected in MV3), using runtime messaging fallback');
    // Don't log full error details as this is expected behavior
  }
  
  // Fallback: Use chrome.runtime messaging (this is the primary method in MV3)
  fallbackToRuntimeMessaging();
}

// Fallback: Use chrome.runtime messaging through service worker
// This is the primary method in MV3 (SharedWorker from content scripts doesn't work)
function fallbackToRuntimeMessaging(): void {
  console.log('[Content] Using chrome.runtime messaging (MV3 standard method)');
  sharedWorkerPort = null;
  
  // Set up message listener for responses from service worker
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'suggestion_response' || message.type === 'status') {
      handleWorkerMessage(message);
    }
    return false;
  });
  
  // Send connect message via runtime to initialize connection
  chrome.runtime.sendMessage({ type: 'connect' })
    .then((response) => {
      if (response) {
        console.log('[Content] Connected to service worker:', response);
        handleWorkerMessage(response);
      }
    })
    .catch((error) => {
      console.error('[Content] Failed to send connect message:', error);
      console.error('[Content] Make sure extension is loaded and service worker is active');
    });
}

function handleWorkerMessage(data: any): void {
  if (data.type === 'suggestion_response') {
    displaySuggestion(data.replacement, data.start, data.end);
  } else if (data.type === 'status') {
    console.log('[Content] Worker status:', data.status, data.backend);
  }
}

function createOverlay(): HTMLDivElement {
  const div = document.createElement('div');
  div.id = 'grammar-buddy-overlay';
  div.style.cssText = `
    position: absolute;
    background: rgba(0, 0, 0, 0.8);
    color: #fff;
    padding: 4px 8px;
    border-radius: 4px;
    font-family: monospace;
    font-size: 12px;
    z-index: 2147483647;
    pointer-events: none;
    display: none;
    white-space: nowrap;
  `;
  document.body.appendChild(div);
  return div;
}

function getOverlay(): SuggestionOverlay {
  if (!overlay) {
    const element = createOverlay();
    overlay = {
      element,
      currentSuggestion: null,
      startIndex: 0,
      endIndex: 0,
    };
  }
  return overlay;
}

function hideOverlay(): void {
  const ovl = getOverlay();
  ovl.element.style.display = 'none';
  ovl.currentSuggestion = null;
}

function displaySuggestion(replacement: string, start?: number, end?: number): void {
  if (!currentInput) return;
  
  const ovl = getOverlay();
  ovl.currentSuggestion = replacement;
  ovl.startIndex = start ?? currentInput.selectionStart ?? 0;
  ovl.endIndex = end ?? currentInput.selectionEnd ?? 0;
  
  ovl.element.textContent = replacement;
  
  // Position overlay near caret
  const rect = currentInput.getBoundingClientRect();
  ovl.element.style.left = `${rect.left + window.scrollX}px`;
  ovl.element.style.top = `${rect.top + window.scrollY - 24}px`;
  ovl.element.style.display = 'block';
}

function requestSuggestion(text: string, caretIndex: number): void {
  if (isComposing) return;
  
  if (sharedWorkerPort) {
    // Use SharedWorker if available
    sharedWorkerPort.postMessage({
      type: 'request_suggestion',
      text,
      caretIndex,
      contextLen: 512,
    });
  } else {
    // Fallback: Use chrome.runtime messaging
    chrome.runtime.sendMessage({
      type: 'request_suggestion',
      text,
      caretIndex,
      contextLen: 512,
    }).catch((error) => {
      console.error('[Content] Failed to send suggestion request:', error);
    });
  }
}

function handleInputChange(): void {
  if (!currentInput || isComposing) return;
  
  // Debounce suggestion requests
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  
  debounceTimer = window.setTimeout(() => {
    const text = currentInput?.value || '';
    const caretIndex = currentInput?.selectionStart ?? text.length;
    requestSuggestion(text, caretIndex);
  }, 600);
}

function acceptSuggestion(): void {
  const ovl = getOverlay();
  if (!ovl.currentSuggestion || !currentInput) return;
  
  const text = currentInput.value;
  const before = text.substring(0, ovl.startIndex);
  const after = text.substring(ovl.endIndex);
  const newText = before + ovl.currentSuggestion + after;
  
  currentInput.value = newText;
  
  // Set caret after inserted text
  const newCaretPos = before.length + ovl.currentSuggestion.length;
  currentInput.setSelectionRange(newCaretPos, newCaretPos);
  
  hideOverlay();
}

function handleKeyDown(e: KeyboardEvent): void {
  if (!overlay?.currentSuggestion) return;
  
  if (e.key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    acceptSuggestion();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    hideOverlay();
  }
}

function handleFocus(e: FocusEvent): void {
  const target = e.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    currentInput = target;
    currentInput.addEventListener('input', handleInputChange as EventListener);
    currentInput.addEventListener('keydown', handleKeyDown as EventListener);
    currentInput.addEventListener('blur', handleBlur as EventListener);
  }
}

function handleBlur(): void {
  if (currentInput) {
    currentInput.removeEventListener('input', handleInputChange as EventListener);
    currentInput.removeEventListener('keydown', handleKeyDown as EventListener);
    currentInput.removeEventListener('blur', handleBlur as EventListener);
  }
  currentInput = null;
  hideOverlay();
}

function handleCompositionStart(): void {
  isComposing = true;
}

function handleCompositionEnd(): void {
  isComposing = false;
}

// Initialize
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSharedWorker);
} else {
  initSharedWorker();
}

// Attach to existing and future input/textarea elements
document.addEventListener('focusin', handleFocus);
document.addEventListener('compositionstart', handleCompositionStart);
document.addEventListener('compositionend', handleCompositionEnd);

