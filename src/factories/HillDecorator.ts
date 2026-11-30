import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';

/**
 * Dresses a hill piece with grass tufts and flowers.
 *
 * The instances are children of the piece mesh, so they inherit its simulated
 * transform: when a slab of hillside topples, its vegetation goes with it. After
 * every cut the new halves are dressed again from their own surface, which keeps
 * the decoration matching the new silhouette.
 */
export class HillDecorator {
  private tuft: THREE.BufferGeometry;
  private flower: THREE.BufferGeometry;
  private tuftMaterial: THREE.Material;
  private flowerMaterial: THREE.Material;

  /** Grass blades per piece. */
  maxTufts = 44;

  constructor(resources: ResourceManager) {
    const tuft = new THREE.ConeGeometry(0.075, 0.4, 4, 1);
    tuft.translate(0, 0.2, 0);
    this.tuft = resources.trackGeometry(tuft);
    this.flower = resources.trackGeometry(new THREE.SphereGeometry(0.06, 6, 4));

    this.tuftMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x4a7d2e, roughness: 0.95 }),
    );
    this.flowerMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xf0d257, roughness: 0.8 }),
    );
  }

  decorate(mesh: THREE.Mesh) {
    const geometry = mesh.geometry;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    if (!position || !normal) return;

    const surfaceCount = geometry.groups.length > 0 ? geometry.groups[0].count : position.count;
    const candidates: number[] = [];
    for (let i = 0; i < Math.min(surfaceCount, position.count); i++) {
      if (normal.getY(i) > 0.45) candidates.push(i);
    }
    if (candidates.length === 0) return;

    const count = Math.min(this.maxTufts, candidates.length);
    const tufts = new THREE.InstancedMesh(this.tuft, this.tuftMaterial, count);
    const flowers = new THREE.InstancedMesh(this.flower, this.flowerMaterial, count);
    tufts.castShadow = false;
    tufts.receiveShadow = false;
    flowers.castShadow = false;
    flowers.receiveShadow = false;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const point = new THREE.Vector3();
    const offset = new THREE.Vector3();
    let flowerCount = 0;

    for (let i = 0; i < count; i++) {
      const index = candidates[Math.floor((i / count) * candidates.length + Math.random() * 4)];
      const vertex = Math.min(index, candidates.length - 1);
      const v = candidates[vertex];
      point.set(position.getX(v), position.getY(v), position.getZ(v));
      offset.set(normal.getX(v), normal.getY(v), normal.getZ(v));
      point.addScaledVector(offset, 0.02);

      const size = 0.75 + Math.random() * 0.7;
      euler.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.25);
      quaternion.setFromEuler(euler);
      scale.set(size, size * (0.8 + Math.random() * 0.6), size);
      matrix.compose(point, quaternion, scale);
      tufts.setMatrixAt(i, matrix);

      // Every fourth tuft carries a flower head.
      if (i % 4 === 0) {
        point.y += 0.34 * size;
        scale.setScalar(0.8 + Math.random() * 0.7);
        matrix.compose(point, quaternion, scale);
        flowers.setMatrixAt(flowerCount++, matrix);
      }
    }

    tufts.count = count;
    flowers.count = flowerCount;
    tufts.instanceMatrix.needsUpdate = true;
    flowers.instanceMatrix.needsUpdate = true;
    flowers.visible = flowerCount > 0;

    mesh.add(tufts);
    mesh.add(flowers);

    // InstancedMesh owns per-instance buffers only; geometry and material are
    // shared, so they must survive the piece being destroyed.
    mesh.userData.dispose = () => {
      mesh.remove(tufts);
      mesh.remove(flowers);
      tufts.dispose();
      flowers.dispose();
    };
  }
}
