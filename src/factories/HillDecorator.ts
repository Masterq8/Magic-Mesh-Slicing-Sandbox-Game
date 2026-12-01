import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';
import type { SliceableEntity } from '../destruction/DestructionSystem';

interface Decoration {
  entity: SliceableEntity;
  tuftStart: number;
  tuftCount: number;
  flowerStart: number;
  flowerCount: number;
  /** The pieces' transforms are written once on spawn, then only while awake. */
  dirty: boolean;
}

const TUFTS_CAPACITY = 4096;
const FLOWERS_CAPACITY = 1024;

/**
 * Dresses hill pieces with grass tufts and flowers.
 *
 * Phase 9: pieces are drawn by `BatchRenderer`, so they are no longer scene
 * meshes that could own instanced children. The decoration instead lives in two
 * shared `InstancedMesh` pools and every instance matrix is recomputed from the
 * owning piece's simulated transform — which also collapses hundreds of tiny
 * instanced meshes into two draw calls.
 */
export class HillDecorator {
  /** Grass blades per piece. */
  maxTufts = 44;

  private tuft: THREE.BufferGeometry;
  private flower: THREE.BufferGeometry;
  private tufts: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;

  private decorations = new Map<number, Decoration>();
  /** Local-space instance matrices per slot. */
  private tuftLocal: THREE.Matrix4[] = [];
  private flowerLocal: THREE.Matrix4[] = [];
  private tuftUsed = 0;
  private flowerUsed = 0;

  private scratch = new THREE.Matrix4();
  private world = new THREE.Matrix4();

  constructor(resources: ResourceManager, scene: THREE.Scene) {
    const tuft = new THREE.ConeGeometry(0.075, 0.4, 4, 1);
    tuft.translate(0, 0.2, 0);
    this.tuft = resources.trackGeometry(tuft);
    this.flower = resources.trackGeometry(new THREE.SphereGeometry(0.06, 6, 4));

    const tuftMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x4a7d2e, roughness: 0.95 }),
    );
    const flowerMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xf0d257, roughness: 0.8 }),
    );

    this.tufts = new THREE.InstancedMesh(this.tuft, tuftMaterial, TUFTS_CAPACITY);
    this.flowers = new THREE.InstancedMesh(this.flower, flowerMaterial, FLOWERS_CAPACITY);
    for (const mesh of [this.tufts, this.flowers]) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
  }

  decorate(entity: SliceableEntity) {
    if (this.decorations.has(entity.id)) return;
    const geometry = entity.mesh.geometry;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    if (!position || !normal) return;

    const surfaceCount = geometry.groups.length > 0 ? geometry.groups[0].count : position.count;
    const candidates: number[] = [];
    for (let i = 0; i < Math.min(surfaceCount, position.count); i++) {
      if (normal.getY(i) > 0.45) candidates.push(i);
    }
    if (candidates.length === 0) return;

    const count = Math.min(this.maxTufts, candidates.length, TUFTS_CAPACITY - this.tuftUsed);
    if (count <= 0) return;

    const point = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const local = new THREE.Matrix4();

    const tuftStart = this.tuftUsed;
    const flowerStart = this.flowerUsed;
    let flowerCount = 0;

    for (let i = 0; i < count; i++) {
      const index = candidates[Math.floor((i / count) * candidates.length + Math.random() * 4)];
      const v = Math.min(index, candidates.length - 1);
      point.set(position.getX(v), position.getY(v), position.getZ(v));
      offset.set(normal.getX(v), normal.getY(v), normal.getZ(v));
      point.addScaledVector(offset, 0.02);

      const size = 0.75 + Math.random() * 0.7;
      euler.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.25);
      quaternion.setFromEuler(euler);
      scale.set(size, size * (0.8 + Math.random() * 0.6), size);
      local.compose(point, quaternion, scale);
      this.tuftLocal[tuftStart + i] = local.clone();

      // Every fourth tuft carries a flower head.
      if (i % 4 === 0 && this.flowerUsed + flowerCount < FLOWERS_CAPACITY) {
        point.y += 0.34 * size;
        scale.setScalar(0.8 + Math.random() * 0.7);
        local.compose(point, quaternion, scale);
        this.flowerLocal[flowerStart + flowerCount] = local.clone();
        flowerCount++;
      }
    }

    this.tuftUsed += count;
    this.flowerUsed += flowerCount;
    this.decorations.set(entity.id, {
      entity,
      tuftStart,
      tuftCount: count,
      flowerStart,
      flowerCount,
      dirty: true,
    });

    // Pieces registered before the pool is in the scene still need this.
    entity.mesh.userData.dispose = () => this.release(entity.id);
    this.update();
  }

  /**
   * Re-projects every live decoration from its piece transform. Sleeping and
   * fixed pieces are skipped after their first write.
   */
  update() {
    if (this.decorations.size === 0) {
      this.tufts.count = 0;
      this.flowers.count = 0;
      return;
    }
    let tuftDirty = false;
    let flowerDirty = false;
    for (const record of this.decorations.values()) {
      const body = record.entity.body;
      if (!record.dirty && (body.isSleeping() || body.isFixed())) continue;
      record.dirty = false;
      const mesh = record.entity.mesh;
      this.world.compose(mesh.position, mesh.quaternion, mesh.scale);

      for (let i = 0; i < record.tuftCount; i++) {
        const slot = record.tuftStart + i;
        this.scratch.multiplyMatrices(this.world, this.tuftLocal[slot]);
        this.tufts.setMatrixAt(slot, this.scratch);
        tuftDirty = true;
      }
      for (let i = 0; i < record.flowerCount; i++) {
        const slot = record.flowerStart + i;
        this.scratch.multiplyMatrices(this.world, this.flowerLocal[slot]);
        this.flowers.setMatrixAt(slot, this.scratch);
        flowerDirty = true;
      }
    }
    this.tufts.count = this.tuftUsed;
    this.flowers.count = this.flowerUsed;
    if (tuftDirty) this.tufts.instanceMatrix.needsUpdate = true;
    if (flowerDirty) this.flowers.instanceMatrix.needsUpdate = true;
  }

  /** Frees a piece's slots, moving the tail block into the gap. */
  release(entityId: number) {
    const record = this.decorations.get(entityId);
    if (!record) return;
    this.decorations.delete(entityId);

    this.tuftUsed = this.swapRemove(
      this.tuftLocal,
      this.tuftUsed,
      record.tuftStart,
      record.tuftCount,
      (from, to) => {
        for (const other of this.decorations.values()) {
          if (other.tuftStart === from) other.tuftStart = to;
        }
      },
    );
    this.flowerUsed = this.swapRemove(
      this.flowerLocal,
      this.flowerUsed,
      record.flowerStart,
      record.flowerCount,
      (from, to) => {
        for (const other of this.decorations.values()) {
          if (other.flowerStart === from) other.flowerStart = to;
        }
      },
    );
    // Moved instances must be pushed to the GPU before the next frame.
    for (const other of this.decorations.values()) other.dirty = true;
    this.update();
  }

  /** Compacts a slot range by moving the last block into it. */
  private swapRemove(
    pool: THREE.Matrix4[],
    used: number,
    start: number,
    count: number,
    onMove: (from: number, to: number) => void,
  ): number {
    if (count === 0) return used;
    const tailStart = used - count;
    for (let i = 0; i < count; i++) {
      if (tailStart + i !== start + i) pool[start + i] = pool[tailStart + i];
    }
    pool.length = used - count;
    if (tailStart !== start) onMove(tailStart, start);
    return used - count;
  }

  clear() {
    this.decorations.clear();
    this.tuftUsed = 0;
    this.flowerUsed = 0;
    this.tuftLocal.length = 0;
    this.flowerLocal.length = 0;
    this.tufts.count = 0;
    this.flowers.count = 0;
  }

  dispose() {
    this.clear();
    this.tufts.parent?.remove(this.tufts);
    this.flowers.parent?.remove(this.flowers);
    this.tufts.dispose();
    this.flowers.dispose();
  }
}
