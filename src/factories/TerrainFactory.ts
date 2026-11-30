import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';
import type { DestructionSystem, SliceableEntity } from '../destruction/DestructionSystem';
import type { CapTint } from '../slicing/MeshSlicer';
import { ProceduralTextures } from '../materials/ProceduralTextures';
import { HillDecorator } from './HillDecorator';

const GRASS_LOW = 0x5b8f37;
const GRASS_HIGH = 0x86bd58;
const SOIL = 0x7f5731;

export interface HillSpec {
  name: string;
  position: [number, number, number];
  radiusX: number;
  radiusZ: number;
  height: number;
}

const HILLS: HillSpec[] = [
  { name: '主山丘', position: [2, 0, -22], radiusX: 9.4, radiusZ: 8.2, height: 5.8 },
  { name: '侧山丘', position: [-28, 0, -8], radiusX: 6.4, radiusZ: 5.4, height: 4.2 },
];

export interface HillAnchor {
  name: string;
  center: [number, number, number];
  radius: number;
  height: number;
}

/**
 * Phase 3: closed, volumetric hills.
 *
 * A hill is a squashed dome with a flat base, so it stays a watertight solid
 * that the slicer can split. Vertex colours provide the grass surface, and the
 * cross-section is tinted from `capTint` (grass skin -> soil -> rock) every time
 * a blade exposes new ground.
 */
export class TerrainFactory {
  readonly anchors: HillAnchor[] = [];
  private surfaceMaterial: THREE.Material;
  private capMaterial: THREE.Material;
  private decorator: HillDecorator;

  constructor(
    private destruction: DestructionSystem,
    private resources: ResourceManager,
    textures: ProceduralTextures,
  ) {
    this.surfaceMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: textures.get('grass'),
        roughness: 0.95,
        metalness: 0,
      }),
    );
    this.capMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: textures.get('soil'),
        color: 0xffffff,
        roughness: 0.98,
        metalness: 0,
      }),
    );
    this.decorator = new HillDecorator(resources);
  }

  spawn() {
    this.anchors.length = 0;
    for (const spec of HILLS) {
      const geometry = buildHillGeometry(spec.radiusX, spec.radiusZ, spec.height);
      this.resources.trackGeometry(geometry);

      const mesh = new THREE.Mesh(geometry, this.surfaceMaterial);
      mesh.position.set(...spec.position);

      const capTint: CapTint = {
        radii: new THREE.Vector3(spec.radiusX, spec.height, spec.radiusZ),
        skin: 0.05,
        grass: GRASS_LOW,
        soilColor: SOIL,
        rockColor: 0x9a958c,
      };

      const volume = (2 / 3) * Math.PI * spec.radiusX * spec.radiusZ * spec.height;

      const entity = this.destruction.register(mesh, {
        surfaceMaterial: this.surfaceMaterial,
        capMaterial: this.capMaterial,
        volume,
        tag: 'terrain',
        capTint,
        linearDamping: 0.3,
        angularDamping: 0.6,
        friction: 0.32,
        impactResponse: {
          upper: 2.3,
          lower: 0.25,
          lowerDamping: 2.4,
          upperLift: 0.2,
        },
      });
      entity.body.sleep();
      this.decorator.decorate(mesh);

      this.anchors.push({
        name: spec.name,
        center: [spec.position[0], spec.position[1] + spec.height * 0.5, spec.position[2]],
        radius: Math.max(spec.radiusX, spec.radiusZ),
        height: spec.height,
      });
    }
  }

  /** Re-dresses a piece produced by a cut. */
  decorate(entity: SliceableEntity) {
    if (entity.tag === 'terrain') this.decorator.decorate(entity.mesh);
  }
}

/**
 * Squashed dome plus a flat base, emitted as raw triangles (non-indexed) so the
 * faceted low-poly shading matches the rest of the scene.
 */
function buildHillGeometry(radiusX: number, radiusZ: number, height: number) {
  const rings = 10;
  const segments = 24;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const low = new THREE.Color(GRASS_LOW);
  const high = new THREE.Color(GRASS_HIGH);
  const temp = new THREE.Color();

  const pushColor = (y: number) => {
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    temp.copy(low).lerp(high, t * t);
    colors.push(temp.r, temp.g, temp.b);
  };

  const push = (x: number, y: number, z: number) => {
    positions.push(x, y, z);
    // Planar grass skin: one texture tile every two metres of hillside.
    uvs.push(x * 0.5, z * 0.5);
    pushColor(y);
  };

  const ringPoint = (ring: number, j: number): [number, number, number] => {
    const phi = (ring / rings) * (Math.PI / 2);
    const theta = (j / segments) * Math.PI * 2;
    const r = Math.sin(phi);
    return [
      Math.cos(theta) * r * radiusX,
      Math.cos(phi) * height,
      Math.sin(theta) * r * radiusZ,
    ];
  };

  // Top cap fan.
  for (let j = 0; j < segments; j++) {
    const b = ringPoint(1, j + 1);
    const c = ringPoint(1, j);
    push(0, height, 0);
    push(b[0], b[1], b[2]);
    push(c[0], c[1], c[2]);
  }

  // Body bands.
  for (let ring = 1; ring < rings; ring++) {
    for (let j = 0; j < segments; j++) {
      const a = ringPoint(ring, j);
      const b = ringPoint(ring + 1, j);
      const c = ringPoint(ring + 1, j + 1);
      const d = ringPoint(ring, j + 1);
      push(a[0], a[1], a[2]);
      push(d[0], d[1], d[2]);
      push(c[0], c[1], c[2]);
      push(a[0], a[1], a[2]);
      push(c[0], c[1], c[2]);
      push(b[0], b[1], b[2]);
    }
  }

  // Flat base, wound downwards so the solid stays closed.
  for (let j = 0; j < segments; j++) {
    const a = ringPoint(rings, j);
    const b = ringPoint(rings, j + 1);
    push(0, 0, 0);
    push(a[0], a[1], a[2]);
    push(b[0], b[1], b[2]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
