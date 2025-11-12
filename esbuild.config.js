import { build, context } from 'esbuild';
import { copyFile, mkdir } from 'fs/promises';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const isWatch = process.argv.includes('--watch');

const baseConfig = {
  bundle: false,
  minify: false,
  sourcemap: true,
  target: 'es2020',
  format: 'iife',
  platform: 'browser',
};

// Service worker and SharedWorker need bundling for transformers.js and model-loader
const bundledConfig = {
  ...baseConfig,
  bundle: true, // Enable bundling to include transformers.js
  external: [], // Bundle all dependencies
  format: 'iife', // Use IIFE for service worker compatibility
};

// SharedWorker config (ESM format)
const sharedWorkerConfig = {
  ...baseConfig,
  bundle: true,
  external: [],
  format: 'esm', // Use ES modules for SharedWorker (better for transformers.js)
};

const entryPoints = [
  { entry: 'sw.ts', out: 'sw.js', format: 'iife', config: bundledConfig },
  { entry: 'shared-worker.ts', out: 'shared-worker.js', format: 'esm', config: sharedWorkerConfig },
  { entry: 'content.ts', out: 'content.js', format: 'iife', config: baseConfig },
  { entry: 'popup/popup.ts', out: 'popup/popup.js', format: 'iife', config: baseConfig },
];

async function copyFiles() {
  // Ensure dist/popup directory exists
  await mkdir('dist/popup', { recursive: true });
  
  // Copy manifest.json and popup.html
  await copyFile('manifest.json', 'dist/manifest.json');
  await copyFile('popup/popup.html', 'dist/popup/popup.html');
}

async function buildExtension() {
  const builds = entryPoints.map(({ entry, out, format, config }) =>
    build({
      ...config,
      entryPoints: [entry],
      outfile: `dist/${out}`,
      format,
    })
  );

  await Promise.all(builds);
  await copyFiles();
  console.log('Build complete!');
}

if (isWatch) {
  // Initial build and copy
  await buildExtension();
  
  const contexts = await Promise.all(
    entryPoints.map(({ entry, out, format, config }) =>
      context({
        ...config,
        entryPoints: [entry],
        outfile: `dist/${out}`,
        format,
      })
    )
  );

  await Promise.all(contexts.map(ctx => ctx.watch()));
  console.log('Watching for changes...');
  
  // Watch for manifest and HTML changes (simple polling or use chokidar if needed)
  // For now, manual rebuild needed for these files
} else {
  buildExtension().catch(console.error);
}

