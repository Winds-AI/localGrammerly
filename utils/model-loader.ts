// Model loader utility for downloading and caching models
// Uses IndexedDB for offline storage

import { pipeline, env } from '@huggingface/transformers';

export interface ModelStatus {
  loaded: boolean;
  backend: 'webgpu' | 'wasm' | 'unavailable';
  loadTime?: number;
  error?: string;
}

const MODEL_ID = 'onnx-community/grammar_error_correcter_v1-ONNX';
const DB_NAME = 'grammar-buddy-models';
const DB_VERSION = 1;
const STORE_NAME = 'models';

let modelStatus: ModelStatus = {
  loaded: false,
  backend: 'unavailable',
};

let grammarPipeline: any = null;
let loadPromise: Promise<void> | null = null;

// Initialize IndexedDB for model caching
async function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
}

// Configure transformers.js caching
async function configureCache(): Promise<void> {
  // transformers.js uses CacheStorage API for model caching
  // Configure cache settings
  env.allowLocalModels = true;
  
  // Set cache directory (transformers.js will use CacheStorage)
  // Models are cached in: chrome-extension://<id>/cache/
  // You can view them in DevTools → Application → Cache Storage
  
  console.log('[ModelLoader] Cache configuration:', {
    allowLocalModels: env.allowLocalModels,
    cacheDir: env.cacheDir || 'default',
  });
  
  // Verify CacheStorage is available
  if ('caches' in self) {
    console.log('[ModelLoader] CacheStorage API available');
  } else {
    console.warn('[ModelLoader] CacheStorage API not available');
  }
}

// Load model with caching support
export async function loadModel(): Promise<ModelStatus> {
  // If already loading, return the existing promise
  if (loadPromise) {
    await loadPromise;
    return modelStatus;
  }
  
  // If already loaded, return status
  if (modelStatus.loaded && grammarPipeline) {
    return modelStatus;
  }
  
  loadPromise = (async () => {
    try {
      const startTime = performance.now();
      
      // Configure cache
      await configureCache();
      
      // Detect backend availability
      let backend: 'webgpu' | 'wasm' | 'unavailable' = 'unavailable';
      
      // Check WebGPU availability
      if ('gpu' in navigator) {
        try {
          const adapter = await (navigator as any).gpu.requestAdapter();
          if (adapter) {
            backend = 'webgpu';
          }
        } catch (e) {
          console.warn('[ModelLoader] WebGPU not available, falling back to WASM');
        }
      }
      
      // If WebGPU not available, use WASM (default)
      if (backend === 'unavailable') {
        backend = 'wasm';
      }
      
      // Load the pipeline
      // For text2text-generation task with ONNX model
      // transformers.js will automatically download and cache the model
      console.log(`[ModelLoader] Downloading model: ${MODEL_ID}`);
      console.log('[ModelLoader] This may take a while on first load...');
      
      grammarPipeline = await pipeline(
        'text2text-generation',
        MODEL_ID,
        {
          // transformers.js will automatically handle device selection
          // WebGPU will be used if available, otherwise WASM
          // Models are cached in CacheStorage automatically
        }
      );
      
      console.log('[ModelLoader] Model downloaded and cached successfully');
      
      // Verify cache after loading
      if ('caches' in self) {
        const cacheNames = await caches.keys();
        console.log('[ModelLoader] Available caches:', cacheNames);
      }
      
      const loadTime = performance.now() - startTime;
      
      modelStatus = {
        loaded: true,
        backend,
        loadTime,
      };
      
      console.log(`[ModelLoader] Model loaded successfully in ${loadTime.toFixed(2)}ms using ${backend}`);
      
    } catch (error: any) {
      console.error('[ModelLoader] Failed to load model:', error);
      modelStatus = {
        loaded: false,
        backend: 'unavailable',
        error: error.message || 'Unknown error',
      };
      throw error;
    } finally {
      loadPromise = null;
    }
  })();
  
  await loadPromise;
  return modelStatus;
}

// Get grammar correction suggestion
export async function getCorrection(text: string): Promise<string> {
  if (!grammarPipeline) {
    throw new Error('Model not loaded. Call loadModel() first.');
  }
  
  try {
    const result = await grammarPipeline(text);
    
    // The pipeline returns an array of results
    // For text2text-generation, extract the generated text
    if (Array.isArray(result) && result.length > 0) {
      return result[0].generated_text || result[0].text || text;
    }
    
    // Fallback: if result is a string
    if (typeof result === 'string') {
      return result;
    }
    
    // Fallback: if result has a text property
    if (result && typeof result === 'object' && 'text' in result) {
      return result.text as string;
    }
    
    // Last resort: return original text
    console.warn('[ModelLoader] Unexpected result format:', result);
    return text;
    
  } catch (error) {
    console.error('[ModelLoader] Inference error:', error);
    throw error;
  }
}

// Get current model status
export function getModelStatus(): ModelStatus {
  return { ...modelStatus };
}

// Check if model is loaded
export function isModelLoaded(): boolean {
  return modelStatus.loaded && grammarPipeline !== null;
}

