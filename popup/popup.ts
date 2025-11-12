// Popup script for extension status display

// Make this a module to avoid global scope conflicts
export {};

let sharedWorkerPort: MessagePort | null = null;

function initSharedWorker(): void {
  try {
    const worker = new SharedWorker(chrome.runtime.getURL('shared-worker.js'), {
      type: 'module',
    });
    
    sharedWorkerPort = worker.port;
    sharedWorkerPort.onmessage = (e: MessageEvent) => {
      handleWorkerMessage(e.data);
    };
    
    sharedWorkerPort.start();
    sharedWorkerPort.postMessage({ type: 'connect' });
    
    console.log('[Popup] SharedWorker connected');
  } catch (error) {
    console.error('[Popup] Failed to connect to SharedWorker:', error);
    updateStatus('error', 'unavailable');
  }
}

function handleWorkerMessage(data: any): void {
  if (data.type === 'status') {
    updateStatus(data.status, data.backend);
  }
}

function updateStatus(status: string, backend?: string): void {
  const statusEl = document.getElementById('status-text');
  const backendEl = document.getElementById('backend-text');
  
  if (statusEl) {
    statusEl.textContent = status === 'ready' ? 'Ready' : 
                          status === 'loading' ? 'Loading...' : 
                          status === 'error' ? 'Error' : 'Unknown';
  }
  
  if (backendEl) {
    backendEl.textContent = backend === 'webgpu' ? 'WebGPU' :
                           backend === 'wasm' ? 'WASM' :
                           backend === 'unavailable' ? 'Unavailable' : '-';
  }
}

// Initialize on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSharedWorker);
} else {
  initSharedWorker();
}

