import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function createCloudTexture(): THREE.CanvasTexture {
  const size = 256;
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  const ctx = el.getContext('2d')!;

  // A handful of overlapping soft blobs reads as a puffy cumulus.
  const blobs: Array<[number, number, number]> = [
    [0.5, 0.58, 0.3],
    [0.32, 0.62, 0.22],
    [0.68, 0.62, 0.24],
    [0.42, 0.46, 0.2],
    [0.6, 0.48, 0.18],
    [0.5, 0.7, 0.24],
  ];
  for (const [bx, by, radius] of blobs) {
    const gradient = ctx.createRadialGradient(
      bx * size,
      by * size,
      0,
      bx * size,
      by * size,
      radius * size,
    );
    gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSunTexture(): THREE.CanvasTexture {
  const size = 256;
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  const ctx = el.getContext('2d')!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,250,1)');
  gradient.addColorStop(0.18, 'rgba(255,246,214,0.95)');
  gradient.addColorStop(0.42, 'rgba(255,214,132,0.35)');
  gradient.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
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
  return g;
}

/**
 * Everything beyond the playable meadow: drifting clouds, sun disc and a ring of
 * faceted mountains that the fog turns into a hazy backdrop.
 */
export class SkyDecor {
  private clouds: THREE.InstancedMesh;
  private cloudDrift = 0;
  private disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

  constructor(private scene: THREE.Scene) {
    const cloudTexture = createCloudTexture();
    const sunTexture = createSunTexture();
    this.disposables.push(cloudTexture, sunTexture);

    // One instanced billboard pool draws all clouds in a single call: sixteen
    // individual sprites used to cost sixteen draw calls for the same sky.
    this.clouds = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: cloudTexture,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        fog: false,
      }),
      16,
    );
    this.clouds.name = 'clouds';
    this.clouds.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 16; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 90 + Math.random() * 120;
      const scale = 42 + Math.random() * 46;
      dummy.position.set(
        Math.cos(angle) * radius,
        46 + Math.random() * 34,
        Math.sin(angle) * radius,
      );
      // Billboards face the play area; the camera never leaves the valley, so a
      // fixed orientation is indistinguishable from a per-frame lookAt.
      dummy.lookAt(0, dummy.position.y, 0);
      dummy.scale.set(scale, scale * (0.5 + Math.random() * 0.2), 1);
      dummy.updateMatrix();
      this.clouds.setMatrixAt(i, dummy.matrix);
      this.clouds.setColorAt(
        i,
        new THREE.Color().setHSL(0.58, 0.1, 0.95 + Math.random() * 0.05),
      );
    }
    this.disposables.push(this.clouds.material as THREE.Material);
    this.disposables.push(this.clouds.geometry);
    this.scene.add(this.clouds);

    // Sun disc sits along the key light direction.
    const sunMaterial = new THREE.SpriteMaterial({
      map: sunTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
    });
    const sun = new THREE.Sprite(sunMaterial);
    const dir = new THREE.Vector3(18, 26, 14).normalize();
    sun.position.copy(dir.multiplyScalar(260));
    sun.scale.set(95, 95, 1);
    this.scene.add(sun);
    this.disposables.push(sunMaterial);

    this.buildMountains();
  }

  private buildMountains() {
    const parts: THREE.BufferGeometry[] = [];
    const groups = 16;
    for (let i = 0; i < groups; i++) {
      const angle = (i / groups) * Math.PI * 2 + Math.random() * 0.16;
      const radius = 132 + Math.random() * 46;
      const cx = Math.cos(angle) * radius;
      const cz = Math.sin(angle) * radius;

      const peaks = 2 + Math.floor(Math.random() * 2);
      for (let p = 0; p < peaks; p++) {
        const height = 26 + Math.random() * 26;
        const base = 24 + Math.random() * 20;
        const offsetX = (Math.random() - 0.5) * 38;
        const offsetZ = (Math.random() - 0.5) * 38;
        const cone = new THREE.ConeGeometry(base, height, 5 + Math.floor(Math.random() * 2), 1);
        const hue = 0.3 + Math.random() * 0.06;
        const color = new THREE.Color().setHSL(hue, 0.2 + Math.random() * 0.1, 0.34 + Math.random() * 0.12);
        const painted = paint(cone, color.getHex(), height / 2 - 4);
        painted.translate(cx + offsetX, 0, cz + offsetZ);
        parts.push(painted);
      }
    }

    const merged = mergeGeometries(parts, false);
    if (!merged) return;
    merged.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, fog: true });
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = 'distant-mountains';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    this.scene.add(mesh);
    this.disposables.push(merged, material);
  }

  update(dt: number) {
    this.cloudDrift += dt * 0.006;
    this.clouds.rotation.y = this.cloudDrift;
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
    this.disposables.length = 0;
    this.scene.remove(this.clouds);
  }
}
