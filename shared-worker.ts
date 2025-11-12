// SharedWorker for model hosting and inference
// Serves multiple tabs/pages with a single loaded model instance

// Make this a module to avoid global scope conflicts
export {};

import { loadModel, getCorrection, getModelStatus, isModelLoaded } from './utils/model-loader.js';

// TypeScript declarations for SharedWorker connect event
interface SharedWorkerConnectEvent extends Event {
  ports: ReadonlyArray<MessagePort>;
}

// Use globalThis to avoid redeclaration issues
const workerSelf = globalThis as unknown as SharedWorkerGlobalScope;

interface ConnectMessage {
  type: 'connect';
}

interface RequestSuggestionMessage {
  type: 'request_suggestion';
  text: string;
  caretIndex: number;
  contextLen?: number;
}

interface CancelRequestMessage {
  type: 'cancel_request';
}

type WorkerMessage = ConnectMessage | RequestSuggestionMessage | CancelRequestMessage;

interface SuggestionResponse {
  replacement: string;
  start?: number;
  end?: number;
}

interface StatusResponse {
  status: 'ready' | 'loading' | 'error';
  backend?: 'webgpu' | 'wasm' | 'unavailable';
}

const ports: Set<MessagePort> = new Set();
let modelLoadingPromise: Promise<void> | null = null;

// Initialize model loading on first connection
async function ensureModelLoaded(): Promise<void> {
  if (isModelLoaded()) {
    return;
  }
  
  if (modelLoadingPromise) {
    return modelLoadingPromise;
  }
  
  modelLoadingPromise = (async () => {
    try {
      console.log('[SharedWorker] Loading model...');
      const status = await loadModel();
      console.log('[SharedWorker] Model loaded:', status);
      
      // Broadcast status to all connected ports
      broadcastStatus({
        status: status.loaded ? 'ready' : 'error',
        backend: status.backend,
      });
    } catch (error) {
      console.error('[SharedWorker] Model loading failed:', error);
      broadcastStatus({
        status: 'error',
        backend: 'unavailable',
      });
    } finally {
      modelLoadingPromise = null;
    }
  })();
  
  return modelLoadingPromise;
}

workerSelf.addEventListener('connect', (event: Event) => {
  const connectEvent = event as unknown as SharedWorkerConnectEvent;
  const port = connectEvent.ports[0];
  ports.add(port);
  
  console.log('[SharedWorker] Client connected. Total clients:', ports.size);
  
  port.addEventListener('message', (e: MessageEvent<WorkerMessage>) => {
    handleMessage(port, e.data);
  });
  
  port.start();
  
  // Ensure model is loaded
  ensureModelLoaded().then(() => {
    // Send current status after model load attempt
    const status = getModelStatus();
    sendStatus(port, {
      status: status.loaded ? 'ready' : (status.error ? 'error' : 'loading'),
      backend: status.backend,
    });
  });
  
  port.addEventListener('disconnect', () => {
    ports.delete(port);
    console.log('[SharedWorker] Client disconnected. Remaining clients:', ports.size);
  });
});

async function handleMessage(port: MessagePort, message: WorkerMessage): Promise<void> {
  switch (message.type) {
    case 'connect':
      // Ensure model is loaded and send status
      await ensureModelLoaded();
      const status = getModelStatus();
      sendStatus(port, {
        status: status.loaded ? 'ready' : (status.error ? 'error' : 'loading'),
        backend: status.backend,
      });
      break;
      
    case 'request_suggestion':
      // Handle suggestion request with real model inference
      await handleSuggestionRequest(port, message);
      break;
      
    case 'cancel_request':
      // Placeholder for cancellation logic
      console.log('[SharedWorker] Request cancelled');
      break;
      
    default:
      console.warn('[SharedWorker] Unknown message type:', message);
  }
}

async function handleSuggestionRequest(port: MessagePort, message: RequestSuggestionMessage): Promise<void> {
  try {
    // Ensure model is loaded
    if (!isModelLoaded()) {
      await ensureModelLoaded();
      
      if (!isModelLoaded()) {
        port.postMessage({
          type: 'suggestion_response',
          replacement: message.text, // Return original text if model not available
          start: message.caretIndex,
          end: message.caretIndex,
          error: 'Model not loaded',
        });
        return;
      }
    }
    
    // Extract context around caret position
    const contextLen = message.contextLen || 512;
    const startIdx = Math.max(0, message.caretIndex - contextLen);
    const endIdx = Math.min(message.text.length, message.caretIndex + contextLen);
    const context = message.text.substring(startIdx, endIdx);
    
    // Get correction from model
    const correctedText = await getCorrection(context);
    
    // Compute replacement span
    // For now, return the full corrected text
    // TODO: Implement smarter span detection (Milestone 4)
    const response: SuggestionResponse = {
      replacement: correctedText,
      start: startIdx,
      end: endIdx,
    };
    
    port.postMessage({
      type: 'suggestion_response',
      ...response,
    });
    
  } catch (error: any) {
    console.error('[SharedWorker] Inference error:', error);
    port.postMessage({
      type: 'suggestion_response',
      replacement: message.text, // Return original text on error
      start: message.caretIndex,
      end: message.caretIndex,
      error: error.message || 'Inference failed',
    });
  }
}

function sendStatus(port: MessagePort, status: StatusResponse): void {
  port.postMessage({
    type: 'status',
    ...status,
  });
}

function broadcastStatus(status: StatusResponse): void {
  ports.forEach((port) => {
    sendStatus(port, status);
  });
}

