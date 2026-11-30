import * as THREE from 'three';

export interface GroundExclusion {
  x: number;
  z: number;
  r: number;
  /** Hills are ellipsoids, so their skirt is kept clear a little wider. */
  hill?: boolean;
}

const TUFT_COUNT = 28000;
const FLOWER_COUNT = 2800;
const FIELD_RADIUS = 36;

function buildTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const base = new THREE.Color(0x39641f);
  const mid = new THREE.Color(0x5c9334);
  const tip = new THREE.Color(0x8ec456);
  const blades = 3;

  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + 0.4;
    const lean = (Math.random() - 0.5) * 0.5;
    const height = 0.19 + Math.random() * 0.16;
    const half = 0.013 + Math.random() * 0.01;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Each blade is a thin tapered strip rotated around Y; `lean` bends it.
    const push = (x: number, y: number, color: THREE.Color) => {
      const bend = lean * y;
      positions.push((x + bend) * cos, y, (x + bend) * sin);
      colors.push(color.r, color.g, color.b);
    };

    const b0: [number, number] = [-half, 0];
    const b1: [number, number] = [half, 0];
    const m0: [number, number] = [-half * 0.7, height * 0.58];
    const m1: [number, number] = [half * 0.7, height * 0.58];
    const top: [number, number] = [0, height];

    push(b0[0], b0[1], base);
    push(b1[0], b1[1], base);
    push(m1[0], m1[1], mid);
    push(b0[0], b0[1], base);
    push(m1[0], m1[1], mid);
    push(m0[0], m0[1], mid);
    push(m0[0], m0[1], mid);
    push(m1[0], m1[1], mid);
    push(top[0], top[1], tip);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function buildFlowerGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const stem = new THREE.Color(0x4f7c2e);
  const petal = new THREE.Color(0xffffff);
  const heart = new THREE.Color(0xffd75e);
  const height = 0.24;

  const push = (x: number, y: number, z: number, color: THREE.Color) => {
    positions.push(x, y, z);
    colors.push(color.r, color.g, color.b);
  };

  // Stem.
  push(-0.008, 0, 0, stem);
  push(0.008, 0, 0, stem);
  push(0, height, 0, stem);

  // Five petals around the head.
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const cx = Math.cos(angle) * 0.062;
    const cz = Math.sin(angle) * 0.062;
    const px = Math.cos(angle + Math.PI / 2) * 0.026;
    const pz = Math.sin(angle + Math.PI / 2) * 0.026;
    push(cx * 0.35, height + 0.012, cz * 0.35, petal);
    push(cx + px, height + 0.004, cz + pz, petal);
    push(cx - px, height + 0.004, cz - pz, petal);
  }

  // Heart of the flower.
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2;
    const a1 = ((i + 1) / 4) * Math.PI * 2;
    push(0, height + 0.014, 0, heart);
    push(Math.cos(a0) * 0.02, height + 0.014, Math.sin(a0) * 0.02, heart);
    push(Math.cos(a1) * 0.02, height + 0.014, Math.sin(a1) * 0.02, heart);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

const flowerPalette = [0xf7e6a8, 0xffffff, 0xf2a6c0, 0xc9a6f2, 0xffd166, 0xff9a6b];

/**
 * The meadow: one instanced draw call for grass tufts and one for wildflowers.
 * Wind is injected into the standard material's vertex shader so the blades bend
 * without any per-frame CPU work.
 */
export class GrassField {
  private tufts: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;
  private tuftMaterial: THREE.MeshLambertMaterial;
  private flowerMaterial: THREE.MeshLambertMaterial;
  private time = { value: 0 };
  private exclusions: GroundExclusion[] = [];
  /** Fraction of the meadow that is actually instanced (adaptive quality). */
  private density = 1;

  constructor(scene: THREE.Scene) {
    this.tuftMaterial = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    this.flowerMaterial = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    this.applyWind(this.tuftMaterial, 1);
    this.applyWind(this.flowerMaterial, 0.6);

    this.tufts = new THREE.InstancedMesh(buildTuftGeometry(), this.tuftMaterial, TUFT_COUNT);
    this.tufts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tufts.frustumCulled = false;
    this.tufts.name = 'meadow-grass';
    scene.add(this.tufts);

    this.flowers = new THREE.InstancedMesh(
      buildFlowerGeometry(),
      this.flowerMaterial,
      FLOWER_COUNT,
    );
    this.flowers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flowers.frustumCulled = false;
    this.flowers.name = 'meadow-flowers';
    scene.add(this.flowers);

    this.rebuild();
  }

  setExclusions(exclusions: GroundExclusion[]) {
    this.exclusions = exclusions;
    this.rebuild();
  }

  /**
   * Drops a share of the instances when the GPU is struggling. The meadow is
   * regenerated so the remaining tufts stay evenly spread instead of leaving a
   * bald ring behind the camera.
   */
  setDensity(fraction: number) {
    const next = THREE.MathUtils.clamp(fraction, 0.2, 1);
    if (Math.abs(next - this.density) < 0.01) return;
    this.density = next;
    this.rebuild();
  }

  get densityLevel() {
    return this.density;
  }

  update(dt: number) {
    this.time.value += dt;
  }

  private blocked(x: number, z: number): boolean {
    for (const zone of this.exclusions) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      const radius = zone.hill ? zone.r * 0.96 : zone.r + 0.6;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  private rebuild() {
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    const euler = new THREE.Euler();

    let tuftIndex = 0;
    for (let i = 0; i < TUFT_COUNT; i++) {
      if (Math.random() > this.density) continue;
      const radius = FIELD_RADIUS * Math.sqrt((i + 0.5) / TUFT_COUNT);
      const angle = i * 2.399963 + Math.random() * 0.35;
      const x = Math.cos(angle) * radius + (Math.random() - 0.5) * 0.9;
      const z = Math.sin(angle) * radius + (Math.random() - 0.5) * 0.9;
      if (this.blocked(x, z)) continue;

      const size = 0.75 + Math.random() * 0.55;
      const width = 0.8 + Math.random() * 0.5;
      position.set(x, 0, z);
      euler.set((Math.random() - 0.5) * 0.16, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.16);
      quaternion.setFromEuler(euler);
      scale.set(width * size, size, width * size);
      matrix.compose(position, quaternion, scale);
      this.tufts.setMatrixAt(tuftIndex, matrix);

      // Slight hue spread keeps the meadow from looking like a flat carpet.
      color.setHSL(0.24 + Math.random() * 0.07, 0.45 + Math.random() * 0.25, 0.55 + Math.random() * 0.2);
      this.tufts.setColorAt(tuftIndex, color);
      tuftIndex++;
    }
    this.tufts.count = tuftIndex;
    this.tufts.instanceMatrix.needsUpdate = true;
    if (this.tufts.instanceColor) this.tufts.instanceColor.needsUpdate = true;

    let flowerIndex = 0;
    for (let i = 0; i < FLOWER_COUNT; i++) {
      if (Math.random() > this.density) continue;
      const radius = FIELD_RADIUS * Math.sqrt((i + 0.5) / FLOWER_COUNT);
      const angle = i * 2.399963 + Math.random() * 0.6;
      const x = Math.cos(angle) * radius + (Math.random() - 0.5) * 1.4;
      const z = Math.sin(angle) * radius + (Math.random() - 0.5) * 1.4;
      if (this.blocked(x, z)) continue;

      const size = 0.8 + Math.random() * 0.9;
      position.set(x, 0, z);
      euler.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2);
      quaternion.setFromEuler(euler);
      scale.setScalar(size);
      matrix.compose(position, quaternion, scale);
      this.flowers.setMatrixAt(flowerIndex, matrix);

      color.setHex(flowerPalette[Math.floor(Math.random() * flowerPalette.length)]);
      this.flowers.setColorAt(flowerIndex, color);
      flowerIndex++;
    }
    this.flowers.count = flowerIndex;
    this.flowers.instanceMatrix.needsUpdate = true;
    if (this.flowers.instanceColor) this.flowers.instanceColor.needsUpdate = true;
  }

  private applyWind(material: THREE.MeshLambertMaterial, strength: number) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = this.time;
      shader.uniforms.uWindStrength = { value: strength };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 iOrigin = instanceMatrix[3].xyz;
            float bend = max(position.y, 0.0);
            float wave = sin(uWindTime * 1.7 + iOrigin.x * 0.42 + iOrigin.z * 0.31);
            float wave2 = sin(uWindTime * 2.6 + iOrigin.z * 0.57 + 1.7);
            transformed.x += (wave * 0.55 + wave2 * 0.22) * bend * uWindStrength;
            transformed.z += (wave2 * 0.4) * bend * uWindStrength;
          #endif`,
        );
    };
  }

  dispose() {
    this.tufts.geometry.dispose();
    this.flowers.geometry.dispose();
    this.tuftMaterial.dispose();
    this.flowerMaterial.dispose();
    this.tufts.parent?.remove(this.tufts);
    this.flowers.parent?.remove(this.flowers);
  }
}
