import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';

const RAPIER_SHIM = fileURLToPath(new URL('./src/core/rapierWasm.ts', import.meta.url));

/**
 * `@dimforge/rapier3d` expects a bundler-style `import * as wasm from
 * './rapier_wasm3d_bg.wasm'`. Vite has no such import form, and the
 * `-compat` build inlines the wasm as base64 into the entry chunk. Redirect
 * that one glue import at our own loader so the wasm ships as a separate
 * `.wasm` asset (see `src/core/rapierWasm.ts`).
 */
function rapierWasmExternal(): Plugin {
  return {
    name: 'rapier-wasm-external',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer || !importer.includes('@dimforge/rapier3d')) return null;
      // `raw.js` imports "./rapier_wasm3d" (extension omitted by the package).
      const target = source.replace(/\.js$/, '');
      if (!target.endsWith('/rapier_wasm3d')) return null;
      return RAPIER_SHIM;
    },
  };
}

export default defineConfig({
  plugins: [rapierWasmExternal()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  // The package must stay out of the dependency optimizer: otherwise the glue
  // redirect below only applies after the pre-bundled chunk was produced.
  optimizeDeps: {
    exclude: ['@dimforge/rapier3d'],
  },
  // Playwright drives the real dev server; nothing else is served from here.
  build: {
    target: 'esnext',
    sourcemap: true,
    chunkSizeWarningLimit: 900,
  },
});
