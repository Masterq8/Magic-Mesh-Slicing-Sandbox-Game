/**
 * `@dimforge/rapier3d` ships its wasm-bindgen glue without type declarations
 * (only `rapier.d.ts` for the high level API). We import it directly in
 * `src/core/rapierWasm.ts` to instantiate the wasm asset ourselves.
 */
declare module '@dimforge/rapier3d/rapier_wasm3d_bg.js';
