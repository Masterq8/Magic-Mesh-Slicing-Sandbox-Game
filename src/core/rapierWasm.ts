/**
 * Loads Rapier's physics wasm as a separate asset.
 *
 * `@dimforge/rapier3d` ships a two-line bundler glue (`rapier_wasm3d.js`) that
 * does `import * as wasm from './rapier_wasm3d_bg.wasm'` and hands the module
 * namespace to `__wbg_set_wasm`. Vite has no equivalent for that import form
 * (the `-compat` build solved it by inlining ~1.9 MB of base64 into the entry
 * chunk, which is exactly what Phase 9 removes), so `vite.config.ts` redirects
 * that import here: we compile the `.wasm` asset ourselves, build the import
 * object from the module's own import section, and then re-export the same JS
 * glue the rest of the package expects.
 */
import * as bg from '@dimforge/rapier3d/rapier_wasm3d_bg.js';
import wasmUrl from '@dimforge/rapier3d/rapier_wasm3d_bg.wasm?url';

export * from '@dimforge/rapier3d/rapier_wasm3d_bg.js';

type Glue = Record<string, unknown> & {
  __wbg_set_wasm?: (wasm: WebAssembly.Exports) => void;
};

const response = await fetch(wasmUrl);
const module = await WebAssembly.compile(await response.arrayBuffer());

// The glue exports one JS function per wasm import; the module names come from
// the binary itself, so this keeps working if wasm-bindgen changes the layout.
const imports: Record<string, Record<string, unknown>> = {};
for (const entry of WebAssembly.Module.imports(module)) {
  const namespace = (imports[entry.module] ??= {});
  namespace[entry.name] = (bg as unknown as Glue)[entry.name];
}

const instance = await WebAssembly.instantiate(module, imports as unknown as WebAssembly.Imports);
(bg as unknown as Glue).__wbg_set_wasm?.(instance.exports);
