import * as THREE from 'three';
import type { SliceableEntity } from './DestructionSystem';

/** Capacity of one batch page. A page is one draw call per material. */
const MAX_INSTANCES = 512;
const MAX_VERTICES = 120_000;
/** First allocation of a page; it grows on demand up to `MAX_VERTICES`. */
const INITIAL_VERTICES = 16_384;
/** Compaction (repack) threshold, measured on the tighter of the two budgets. */
const COMPACT_AT = 0.85;

type TypedArray = Float32Array | Uint32Array | Uint16Array | Uint8Array | Int8Array | Int16Array;

interface Slot {
  page: MaterialBatch;
  geometryId: number;
  instanceId: number;
  vertices: number;
}

interface Handle {
  surface?: Slot;
  cap?: Slot;
}

export interface BatchingStats {
  enabled: boolean;
  batches: number;
  instances: number;
  compactions: number;
}

/**
 * Draws every sliceable piece through `THREE.BatchedMesh`.
 *
 * A cut turns one mesh into two, so a 300-piece collapse used to cost ~300 draw
 * calls in the colour pass plus as many in the shadow pass. Pieces are grouped
 * by material (surface and cross-section material separately), each group is a
 * single multi-draw batch, and the per-piece transform is written straight into
 * the batch's instance matrix.
 */
export class BatchRenderer {
  /** A/B switch: `false` restores one mesh per piece. */
  enabled = true;
  /** Number of repacks performed so far (exposed for the debug panel). */
  compactions = 0;

  private pages: MaterialBatch[] = [];
  private byMaterial = new Map<string, MaterialBatch[]>();
  private handles = new Map<number, Handle>();
  private compactTimer = 0;
  private compactQueued = false;

  constructor(private scene: THREE.Scene) {}

  add(entity: SliceableEntity) {
    if (!this.enabled || this.handles.has(entity.id)) return;
    const handle: Handle = {};
    // Pieces carry [surface, cross-section] as a material array; original
    // modules are single-material boxes (whose faces are still separate
    // groups, so they must be taken as a whole).
    const grouped = Array.isArray(entity.mesh.material);
    const surface = grouped
      ? extractGroups(entity.mesh.geometry, 0)
      : flatten(entity.mesh.geometry);
    if (surface) {
      handle.surface = this.insert(entity.surfaceMaterial, 'surface', surface);
    }
    const cap = grouped ? extractGroups(entity.mesh.geometry, 1) : null;
    if (cap) {
      handle.cap = this.insert(entity.capMaterial, 'cap', cap);
    }
    this.handles.set(entity.id, handle);
    const matrix = new THREE.Matrix4().compose(
      entity.mesh.position,
      entity.mesh.quaternion,
      entity.mesh.scale,
    );
    handle.surface?.page.mesh.setMatrixAt(handle.surface.instanceId, matrix);
    handle.cap?.page.mesh.setMatrixAt(handle.cap.instanceId, matrix);
    // Materials are shared, so the palette colour rides on the instance.
    handle.surface?.page.mesh.setColorAt(handle.surface.instanceId, entity.surfaceTint);
    handle.cap?.page.mesh.setColorAt(handle.cap.instanceId, entity.capTintColor);
  }

  remove(entityId: number) {
    const handle = this.handles.get(entityId);
    if (!handle) return;
    this.handles.delete(entityId);
    for (const slot of [handle.surface, handle.cap]) {
      if (!slot) continue;
      slot.page.remove(slot.geometryId);
      if (slot.page.empty) this.dropPage(slot.page);
    }
  }

  /** Writes a piece transform into its batch slot. */
  setMatrix(entityId: number, matrix: THREE.Matrix4) {
    const handle = this.handles.get(entityId);
    if (!handle) return;
    handle.surface?.page.mesh.setMatrixAt(handle.surface.instanceId, matrix);
    handle.cap?.page.mesh.setMatrixAt(handle.cap.instanceId, matrix);
  }

  setEnabled(enabled: boolean, entities: Iterable<SliceableEntity>) {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    if (enabled) {
      for (const entity of entities) {
        entity.mesh.visible = false;
        this.scene.remove(entity.mesh);
        this.add(entity);
      }
    } else {
      this.clear();
      for (const entity of entities) {
        entity.mesh.visible = true;
        this.scene.add(entity.mesh);
      }
    }
  }

  /**
   * Repacks a nearly full page during idle time. `optimize()` is the native
   * compaction: it moves the live geometries together so the holes left by
   * deleted pieces stop wasting the vertex budget.
   */
  maintain() {
    if (!this.enabled || this.compactQueued) return;
    const page = this.pages.find((candidate) => candidate.utilisation > COMPACT_AT);
    if (!page) return;
    this.compactQueued = true;
    const run = () => {
      this.compactQueued = false;
      // The page may have been dropped while the callback was pending.
      if (!this.pages.includes(page)) return;
      page.mesh.optimize();
      if (page.mesh.unusedVertexCount < 1) this.grow(page, MAX_VERTICES);
      this.compactions++;
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => number })
      .requestIdleCallback;
    if (idle) idle(run);
    else this.compactTimer = window.setTimeout(run, 0);
  }

  clear() {
    if (this.compactTimer) window.clearTimeout(this.compactTimer);
    this.compactTimer = 0;
    this.compactQueued = false;
    for (const page of this.pages) page.dispose();
    this.pages.length = 0;
    this.byMaterial.clear();
    this.handles.clear();
  }

  get stats(): BatchingStats {
    let instances = 0;
    for (const page of this.pages) instances += page.mesh.instanceCount;
    return {
      enabled: this.enabled,
      batches: this.pages.length,
      instances,
      compactions: this.compactions,
    };
  }

  private insert(
    material: THREE.Material,
    kind: 'surface' | 'cap',
    geometry: THREE.BufferGeometry,
  ): Slot {
    const vertices = geometry.getAttribute('position').count;
    let page = this.pageFor(material, kind, vertices);
    let geometryId = page.mesh.addGeometry(geometry);
    if (geometryId < 0) {
      // Out of vertex budget: grow, then retry once.
      this.grow(page, Math.min(MAX_VERTICES, page.capacity + vertices));
      geometryId = page.mesh.addGeometry(geometry);
    }
    geometry.dispose();
    if (geometryId < 0) throw new Error('BatchRenderer: geometry could not be added');
    const instanceId = page.mesh.addInstance(geometryId);
    return { page, geometryId, instanceId, vertices };
  }

  private pageFor(material: THREE.Material, kind: 'surface' | 'cap', vertices: number): MaterialBatch {
    const key = `${kind}:${material.uuid}`;
    const list = this.byMaterial.get(key) ?? [];
    this.byMaterial.set(key, list);
    for (const page of list) {
      if (page.mesh.instanceCount < MAX_INSTANCES && page.mesh.unusedVertexCount >= vertices) return page;
    }
    const page = new MaterialBatch(this.scene, material, kind, Math.min(MAX_VERTICES, Math.max(INITIAL_VERTICES, vertices)));
    list.push(page);
    this.pages.push(page);
    return page;
  }

  private grow(page: MaterialBatch, target: number) {
    if (target <= page.capacity) return;
    page.setCapacity(Math.min(MAX_VERTICES, Math.max(target, page.capacity * 2)));
  }

  private dropPage(page: MaterialBatch) {
    page.dispose();
    this.pages = this.pages.filter((candidate) => candidate !== page);
    for (const list of this.byMaterial.values()) {
      const index = list.indexOf(page);
      if (index >= 0) list.splice(index, 1);
    }
  }
}

/** One material, one multi-draw batch. */
class MaterialBatch {
  readonly mesh: THREE.BatchedMesh;
  capacity: number;

  constructor(
    scene: THREE.Scene,
    material: THREE.Material,
    kind: 'surface' | 'cap',
    capacity: number,
  ) {
    this.capacity = capacity;
    this.mesh = new THREE.BatchedMesh(MAX_INSTANCES, capacity, capacity * 3, material);
    this.mesh.name = `batch:${kind}:${material.name || material.uuid.slice(0, 8)}`;
    // Per-instance culling still applies; sorting hundreds of boxes per frame
    // costs more than it saves at this piece count.
    this.mesh.sortObjects = false;
    this.mesh.castShadow = kind === 'surface';
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);
  }

  remove(geometryId: number) {
    this.mesh.deleteGeometry(geometryId);
  }

  get empty() {
    return this.mesh.instanceCount === 0;
  }

  get utilisation() {
    const byInstances = this.mesh.instanceCount / MAX_INSTANCES;
    const byVertices = (this.capacity - this.mesh.unusedVertexCount) / this.capacity;
    return Math.max(byInstances, byVertices);
  }

  setCapacity(vertices: number) {
    this.mesh.setGeometrySize(vertices, vertices * 3);
    this.capacity = vertices;
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.dispose();
  }
}

/**
 * Copies every group that uses `materialIndex` out of a piece geometry.
 *
 * Batched meshes draw with a single material, so the surface / cross-section
 * groups of a sliced piece have to become two separate batches.
 */
function extractGroups(geometry: THREE.BufferGeometry, materialIndex: number): THREE.BufferGeometry | null {
  const groups = geometry.groups.filter(
    (candidate) => candidate.materialIndex === materialIndex && candidate.count > 0,
  );
  if (groups.length === 0) return null;

  // Groups address the index buffer; flattening first makes both cases alike.
  const flat = geometry.getIndex() ? geometry.toNonIndexed() : geometry;
  const output = new THREE.BufferGeometry();
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  for (const name of Object.keys(flat.attributes)) {
    const attribute = flat.attributes[name] as THREE.BufferAttribute;
    const itemSize = attribute.itemSize;
    const array = attribute.array as unknown as TypedArray;
    const copied = new (array.constructor as new (length: number) => TypedArray)(total * itemSize);
    let write = 0;
    for (const group of groups) {
      const start = group.start * itemSize;
      const end = (group.start + group.count) * itemSize;
      copied.set(array.subarray(start, end), write);
      write += end - start;
    }
    output.setAttribute(name, new THREE.BufferAttribute(copied, itemSize));
  }
  if (flat !== geometry) flat.dispose();
  return output;
}

/** Whole-geometry copy for single-material modules. */
function flatten(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.getIndex() ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) return flat;
  const copy = new THREE.BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) {
    const attribute = geometry.attributes[name] as THREE.BufferAttribute;
    copy.setAttribute(
      name,
      new THREE.BufferAttribute(attribute.array.slice() as TypedArray, attribute.itemSize),
    );
  }
  return copy;
}
