import * as THREE from 'three';
import type { DestructionSystem } from '../destruction/DestructionSystem';
import { computeGeometryVolume } from '../slicing/MeshSlicer';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { scaleUv, tileBoxUv } from '../materials/UvUtils';

interface PropSpec {
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  rotation: [number, number, number];
  surface: number;
  cap: number;
}

/**
 * Phase 1 test props: opaque convex solids of different shapes, rotations and
 * scales. Convexity keeps the first slicing version provably watertight.
 */
export class PropFactory {
  constructor(
    private destruction: DestructionSystem,
    private materials: MaterialLibrary,
  ) {}

  private surface() {
    return this.materials.surface('stone');
  }

  private cap() {
    return this.materials.cap('soil');
  }

  spawn() {
    const box = (w: number, h: number, d: number) => {
      const geometry = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
      tileBoxUv(geometry, w, h, d, 1.1);
      return geometry;
    };
    const round = (geometry: THREE.BufferGeometry, su = 4, sv = 2.6) => {
      scaleUv(geometry, su, sv);
      return geometry;
    };

    const specs: PropSpec[] = [
      {
        geometry: box(2, 2, 2),
        position: [0, 1.05, 3.2],
        rotation: [0, 0.42, 0],
        surface: 0xd9d2c4,
        cap: 0xc98a52,
      },
      {
        geometry: box(1.5, 3.2, 1.5),
        position: [-3.4, 1.65, 2.4],
        rotation: [0, -0.25, 0],
        surface: 0xb9a48c,
        cap: 0xc98a52,
      },
      {
        geometry: box(2.6, 1.1, 1.8),
        position: [3.6, 0.6, 1.4],
        rotation: [0, 0.9, 0.1],
        surface: 0xa8bcc9,
        cap: 0x8f6a4a,
      },
      {
        geometry: round(new THREE.CylinderGeometry(0.8, 0.8, 2.6, 20), 4.4, 2.8),
        position: [-1.9, 1.35, -1.4],
        rotation: [0, 0, 0],
        surface: 0xcfd6c9,
        cap: 0xc07d4a,
      },
      {
        geometry: round(new THREE.CylinderGeometry(0.6, 0.6, 2.2, 18), 3.4, 2.4),
        position: [2.3, 0.75, -2.4],
        rotation: [0, 0, Math.PI / 2],
        surface: 0xdfd0a8,
        cap: 0xa86b3e,
      },
      {
        geometry: round(new THREE.SphereGeometry(1.05, 22, 16), 6, 3.4),
        position: [-4.6, 1.1, -3.6],
        rotation: [0, 0, 0],
        surface: 0xc9b8d6,
        cap: 0x9a5f7a,
      },
      {
        geometry: round(new THREE.ConeGeometry(1.2, 2.4, 18), 5, 2.4),
        position: [4.8, 1.25, -3.2],
        rotation: [0, 0.4, 0],
        surface: 0xb7c99a,
        cap: 0x8a6136,
      },
      {
        geometry: box(1.2, 1.2, 1.2),
        position: [0.6, 0.65, -4.6],
        rotation: [0.35, 0.6, 0.2],
        surface: 0xe0c9a6,
        cap: 0xbb7a45,
      },
    ];

    for (const spec of specs) this.createProp(spec);
  }

  createProp(spec: PropSpec) {
    const surfaceMaterial = this.surface();
    const capMaterial = this.cap();

    const mesh = new THREE.Mesh(spec.geometry, surfaceMaterial);
    mesh.position.set(...spec.position);
    mesh.rotation.set(...spec.rotation);

    const { volume } = computeGeometryVolume(spec.geometry);

    this.destruction.register(mesh, {
      surfaceMaterial,
      capMaterial,
      surfaceTint: new THREE.Color(spec.surface).offsetHSL(0, 0, 0.05),
      capTintColor: new THREE.Color(spec.cap),
      volume: Math.max(volume, 0.01),
    });
  }
}
