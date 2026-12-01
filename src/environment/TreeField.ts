import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GroundExclusion } from './GrassField';

interface TreeVariant {
  geometry: THREE.BufferGeometry;
  count: number;
  minRadius: number;
  maxRadius: number;
  scale: [number, number];
}

function paint(geometry: THREE.BufferGeometry, hex: number, offsetY = 0): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.translate(0, offsetY, 0);
  const count = g.getAttribute('position').count;
  const color = new THREE.Color(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** Low-poly pine: trunk plus three stacked cones. */
function buildPine(): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.CylinderGeometry(0.15, 0.24, 2.1, 6), 0x6b4a2c, 1.05),
    paint(new THREE.ConeGeometry(1.2, 2.0, 7), 0x3f7a30, 2.4),
    paint(new THREE.ConeGeometry(0.92, 1.7, 7), 0x4d8c39, 3.4),
    paint(new THREE.ConeGeometry(0.6, 1.4, 7), 0x5b9c43, 4.2),
  ];
  return mergeGeometries(parts, false)!;
}

/** Round broadleaf tree made of faceted blobs. */
function buildRound(): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.CylinderGeometry(0.19, 0.29, 1.9, 6), 0x714f2e, 0.95),
    paint(new THREE.IcosahedronGeometry(1.15, 0), 0x4e8a3a, 2.6),
    paint(new THREE.IcosahedronGeometry(0.82, 0), 0x5f9c45, 3.4),
    paint(new THREE.IcosahedronGeometry(0.7, 0), 0x447f33, 2.9),
  ];
  const merged = mergeGeometries(parts, false)!;
  return merged;
}

/** Small bush cluster used to break up the meadow silhouette. */
function buildBush(): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.IcosahedronGeometry(0.8, 0), 0x467f30, 0.55),
    paint(new THREE.IcosahedronGeometry(0.58, 0), 0x548f3a, 0.4),
    paint(new THREE.IcosahedronGeometry(0.46, 0), 0x3d7229, 0.75),
  ];
  return mergeGeometries(parts, false)!;
}

const TREE_VARIANTS: TreeVariant[] = [
  { geometry: buildPine(), count: 18, minRadius: 22, maxRadius: 66, scale: [1.0, 1.7] },
  { geometry: buildRound(), count: 16, minRadius: 26, maxRadius: 70, scale: [0.95, 1.5] },
  { geometry: buildBush(), count: 20, minRadius: 14, maxRadius: 58, scale: [0.8, 1.4] },
];

/**
 * Trees and boulders around the play area. Purely decorative (no colliders), so
 * they cost one instanced draw call per variant.
 */
export class TreeField {
  /** All tree variants share one material, so one batch draws the whole forest. */
  private trees: THREE.BatchedMesh;
  private material: THREE.MeshLambertMaterial;
  private rocks: THREE.BatchedMesh;
  private rockGeometry: THREE.BufferGeometry;
  private variantInstances: number[][] = [];
  private rockInstances: number[] = [];
  private exclusions: GroundExclusion[] = [];

  constructor(private scene: THREE.Scene) {
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });

    const totalTrees = TREE_VARIANTS.reduce((sum, variant) => sum + variant.count, 0);
    const totalVertices = TREE_VARIANTS.reduce(
      (sum, variant) => sum + variant.geometry.getAttribute('position').count,
      0,
    );
    const totalIndices = TREE_VARIANTS.reduce((sum, variant) => {
      const index = variant.geometry.getIndex();
      return sum + (index ? index.count : variant.geometry.getAttribute('position').count);
    }, 0);

    this.trees = new THREE.BatchedMesh(totalTrees, totalVertices, totalIndices, this.material);
    this.trees.name = 'trees';
    this.trees.castShadow = true;
    this.trees.receiveShadow = true;
    this.trees.frustumCulled = false;
    scene.add(this.trees);
    for (const variant of TREE_VARIANTS) {
      const geometryId = this.trees.addGeometry(variant.geometry);
      const ids: number[] = [];
      for (let i = 0; i < variant.count; i++) ids.push(this.trees.addInstance(geometryId));
      this.variantInstances.push(ids);
    }

    this.rockGeometry = paint(new THREE.DodecahedronGeometry(0.6, 0), 0x8d8b7e);
    const rockVertices = this.rockGeometry.getAttribute('position').count;
    this.rocks = new THREE.BatchedMesh(
      16,
      rockVertices,
      this.rockGeometry.getIndex()?.count ?? rockVertices,
      new THREE.MeshLambertMaterial({ vertexColors: true }),
    );
    this.rocks.name = 'rocks';
    this.rocks.castShadow = true;
    this.rocks.receiveShadow = true;
    this.rocks.frustumCulled = false;
    scene.add(this.rocks);
    const rockGeometryId = this.rocks.addGeometry(this.rockGeometry);
    for (let i = 0; i < 16; i++) this.rockInstances.push(this.rocks.addInstance(rockGeometryId));

    this.rebuild();
  }

  setExclusions(exclusions: GroundExclusion[]) {
    this.exclusions = exclusions;
    this.rebuild();
  }

  private blocked(x: number, z: number, padding = 2.2): boolean {
    for (const zone of this.exclusions) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      const radius = zone.r + padding;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  private rebuild() {
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();

    this.variantInstances.forEach((ids, variantIndex) => {
      const variant = TREE_VARIANTS[variantIndex];
      let index = 0;
      const attempts = variant.count * 8;
      for (let a = 0; a < attempts && index < variant.count; a++) {
        const radius =
          variant.minRadius + Math.random() * (variant.maxRadius - variant.minRadius);
        const angle = Math.random() * Math.PI * 2;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        if (this.blocked(x, z)) continue;

        const size =
          variant.scale[0] + Math.random() * (variant.scale[1] - variant.scale[0]);
        position.set(x, 0, z);
        euler.set((Math.random() - 0.5) * 0.05, Math.random() * Math.PI * 2, 0);
        quaternion.setFromEuler(euler);
        scale.set(size, size * (0.9 + Math.random() * 0.25), size);
        matrix.compose(position, quaternion, scale);
        this.trees.setMatrixAt(ids[index], matrix);
        color.setHSL(0.28 + Math.random() * 0.06, 0.5, 0.5 + Math.random() * 0.12);
        this.trees.setColorAt(ids[index], color);
        this.trees.setVisibleAt(ids[index], true);
        index++;
      }
      for (let i = index; i < ids.length; i++) this.trees.setVisibleAt(ids[i], false);
    });

    let rockIndex = 0;
    for (let a = 0; a < 120 && rockIndex < 16; a++) {
      const radius = 9 + Math.random() * 34;
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (this.blocked(x, z, 1.4)) continue;

      const size = 0.45 + Math.random() * 0.9;
      position.set(x, size * 0.25, z);
      euler.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      quaternion.setFromEuler(euler);
      scale.set(size, size * (0.6 + Math.random() * 0.4), size * (0.8 + Math.random() * 0.4));
      matrix.compose(position, quaternion, scale);
      this.rocks.setMatrixAt(this.rockInstances[rockIndex], matrix);
      color.setHSL(0.11, 0.1 + Math.random() * 0.12, 0.5 + Math.random() * 0.15);
      this.rocks.setColorAt(this.rockInstances[rockIndex], color);
      this.rocks.setVisibleAt(this.rockInstances[rockIndex], true);
      rockIndex++;
    }
    for (let i = rockIndex; i < this.rockInstances.length; i++) {
      this.rocks.setVisibleAt(this.rockInstances[i], false);
    }
  }

  dispose() {
    this.scene.remove(this.trees);
    this.trees.dispose();
    this.scene.remove(this.rocks);
    this.rocks.dispose();
    for (const variant of TREE_VARIANTS) variant.geometry.dispose();
    this.rockGeometry.dispose();
    this.material.dispose();
  }
}
