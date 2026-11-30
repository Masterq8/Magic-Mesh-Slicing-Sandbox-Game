import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';
import type { DestructionSystem, SliceableEntity } from '../destruction/DestructionSystem';
import { computeGeometryVolume } from '../slicing/MeshSlicer';
import { ProceduralTextures } from '../materials/ProceduralTextures';
import { scaleUv, tileBoxUv } from '../materials/UvUtils';

type MaterialKey = 'stone' | 'brick' | 'wood' | 'plaster' | 'roof';

interface Palette {
  surface: number;
  cap: number;
  roughness: number;
}

const PALETTE: Record<MaterialKey, Palette> = {
  stone: { surface: 0xb3aa98, cap: 0x8b8274, roughness: 0.95 },
  brick: { surface: 0xc2b39c, cap: 0x9a8770, roughness: 0.92 },
  wood: { surface: 0x8d5f38, cap: 0xc08a52, roughness: 0.85 },
  plaster: { surface: 0xe7dcc4, cap: 0xd3c4a6, roughness: 0.9 },
  roof: { surface: 0xa8513f, cap: 0x7d3a2c, roughness: 0.8 },
};

/** Which procedural sheet each module reads; the cap shows the cut material. */
const SURFACE_TEXTURE: Record<MaterialKey, 'brick' | 'stone' | 'wood' | 'plaster' | 'roof'> = {
  stone: 'stone',
  brick: 'brick',
  wood: 'wood',
  plaster: 'plaster',
  roof: 'roof',
};
const CAP_TEXTURE: Record<MaterialKey, 'stone' | 'wood' | 'soil'> = {
  stone: 'stone',
  brick: 'stone',
  wood: 'wood',
  plaster: 'stone',
  roof: 'stone',
};

export interface StructureAnchor {
  name: string;
  center: [number, number, number];
  radius: number;
}

interface Site {
  name: string;
  origin: THREE.Vector3;
  yaw: number;
}

/**
 * Phase 2: modular buildings.
 *
 * Every brick, beam and roof plank is its own dynamic body. The modules are
 * created asleep with a hairline gap between them, so the structure stands
 * perfectly still until a slash wakes the neighbourhood - from then on gravity
 * and contact resolution decide what falls.
 */
export class BuildingFactory {
  readonly anchors: StructureAnchor[] = [];
  private materials = new Map<string, { surface: THREE.Material; cap: THREE.Material }>();

  constructor(
    private destruction: DestructionSystem,
    private resources: ResourceManager,
    private textures: ProceduralTextures,
  ) {}

  spawn() {
    this.anchors.length = 0;
    this.buildWall({ name: '石墙', origin: new THREE.Vector3(-11, 0, 2), yaw: 0.2 });
    this.buildTower({ name: '塔楼', origin: new THREE.Vector3(11, 0, -2), yaw: 0 });
    this.buildHouse({ name: '木屋', origin: new THREE.Vector3(-14, 0, -13), yaw: 0.32 });
    this.buildRuins({ name: '废墟', origin: new THREE.Vector3(12, 0, -13), yaw: -0.35 });
  }

  private palette(key: MaterialKey, shade = 0) {
    const cacheKey = `${key}#${shade}`;
    let entry = this.materials.get(cacheKey);
    if (!entry) {
      const spec = PALETTE[key];
      const color = new THREE.Color(spec.surface);
      // The map is a greyscale detail layer, so it darkens the palette colour a
      // little; lift the base tone to keep the intended brightness.
      color.offsetHSL(0, 0, 0.04);
      if (shade !== 0) color.offsetHSL(0, 0, shade * 0.045);
      entry = {
        surface: this.resources.trackMaterial(
          new THREE.MeshStandardMaterial({
            color,
            map: this.textures.get(SURFACE_TEXTURE[key]),
            roughness: spec.roughness,
            metalness: 0.02,
          }),
        ),
        cap: this.resources.trackMaterial(
          new THREE.MeshStandardMaterial({
            color: spec.cap,
            map: this.textures.get(CAP_TEXTURE[key]),
            roughness: 0.96,
            metalness: 0,
          }),
        ),
      };
      this.materials.set(cacheKey, entry);
    }
    return entry;
  }

  private toWorld(site: Site, lx: number, ly: number, lz: number): [number, number, number] {
    const cos = Math.cos(site.yaw);
    const sin = Math.sin(site.yaw);
    return [site.origin.x + lx * cos + lz * sin, site.origin.y + ly, site.origin.z - lx * sin + lz * cos];
  }

  /** Registers one module as an independent (initially sleeping) body. */
  private addModule(
    site: Site,
    geometry: THREE.BufferGeometry,
    local: [number, number, number],
    material: MaterialKey,
    rotationX = 0,
    rotationZ = 0,
    extraYaw = 0,
  ): SliceableEntity {
    // Small per-module shade variation keeps a wall of identical bricks readable.
    const hash = Math.abs(Math.round(local[0] * 13.1 + local[1] * 7.7 + local[2] * 11.3)) % 3;
    const palette = this.palette(material, hash - 1);
    const mesh = new THREE.Mesh(geometry, palette.surface);
    mesh.position.set(...this.toWorld(site, local[0], local[1], local[2]));
    mesh.rotation.set(rotationX, site.yaw + extraYaw, rotationZ, 'YXZ');

    this.resources.trackGeometry(geometry);
    const { volume } = computeGeometryVolume(geometry);

    const entity = this.destruction.register(mesh, {
      surfaceMaterial: palette.surface,
      capMaterial: palette.cap,
      volume: Math.max(Math.abs(volume), 0.005),
      tag: 'building',
      linearDamping: 0.08,
      angularDamping: 0.35,
      // Severed modules are kicked out of the stack so the section above them
      // really loses its support instead of resting on the cut face.
      impactResponse: { upper: 2.4, lower: 0.55 },
    });
    // Standing still until something disturbs the stack.
    entity.body.sleep();
    return entity;
  }

  private addBlock(
    site: Site,
    size: [number, number, number],
    local: [number, number, number],
    material: MaterialKey,
    rotationX = 0,
    rotationZ = 0,
    extraYaw = 0,
  ) {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    // Roughly one texture tile per metre keeps the grain readable on a brick.
    tileBoxUv(geometry, size[0], size[1], size[2], 1.1);
    return this.addModule(site, geometry, local, material, rotationX, rotationZ, extraYaw);
  }

  /** Stone wall built from alternating courses of bricks and half-bricks. */
  private buildWall(site: Site) {
    const brickW = 1.02;
    const brickH = 0.46;
    const depth = 0.62;
    const gap = 0.02;
    const rows = 6;
    const cols = 8;
    const width = cols * brickW;

    for (let row = 0; row < rows; row++) {
      const y = brickH / 2 + row * (brickH + gap);
      const shifted = row % 2 === 1;
      if (!shifted) {
        for (let c = 0; c < cols; c++) {
          const lx = -width / 2 + brickW / 2 + c * brickW;
          this.addBlock(site, [brickW - gap, brickH, depth], [lx, y, 0], 'brick');
        }
        continue;
      }
      const half = brickW / 2;
      this.addBlock(site, [half - gap, brickH, depth], [-width / 2 + half / 2, y, 0], 'brick');
      this.addBlock(site, [half - gap, brickH, depth], [width / 2 - half / 2, y, 0], 'brick');
      for (let c = 0; c < cols - 1; c++) {
        const lx = -width / 2 + half + brickW / 2 + c * brickW;
        this.addBlock(site, [brickW - gap, brickH, depth], [lx, y, 0], 'brick');
      }
    }

    // Two pillars brace the ends so the wall reads as architecture.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        this.addBlock(
          site,
          [0.5, 0.45, 0.8],
          [side * (width / 2 + 0.32), 0.225 + i * 0.46, 0],
          'stone',
        );
      }
    }

    this.anchors.push({
      name: site.name,
      center: this.toWorld(site, 0, 1.5, 0),
      radius: width * 0.55,
    });
  }

  /** Round brick tower: eight segments per course, staggered like a bond. */
  private buildTower(site: Site) {
    const segments = 8;
    const rings = 7;
    const radius = 2.15;
    const bandH = 0.78;
    const chord = 2 * radius * Math.sin(Math.PI / segments);
    const brickDepth = 0.46;
    const gap = 0.02;

    for (let ring = 0; ring < rings; ring++) {
      const y = bandH / 2 + ring * (bandH + gap);
      const phase = ring % 2 === 0 ? 0 : Math.PI / segments;
      for (let i = 0; i < segments; i++) {
        const angle = (i / segments) * Math.PI * 2 + phase;
        const lx = Math.cos(angle) * radius;
        const lz = Math.sin(angle) * radius;
        this.addBlock(
          site,
          [chord * 0.98, bandH, brickDepth],
          [lx, y, lz],
          'brick',
          0,
          0,
          -(Math.PI / 2 + angle),
        );
      }
    }

    // Crenellations.
    const topY = rings * (bandH + gap);
    for (let i = 0; i < segments; i++) {
      if (i % 2 === 1) continue;
      const angle = (i / segments) * Math.PI * 2;
      this.addBlock(
        site,
        [0.52, 0.5, 0.52],
        [Math.cos(angle) * (radius - 0.1), topY + 0.25, Math.sin(angle) * (radius - 0.1)],
        'stone',
      );
    }

    this.anchors.push({
      name: site.name,
      center: this.toWorld(site, 0, 3.2, 0),
      radius: radius + 1.4,
    });
  }

  /** Timber-framed house: stone footing, plaster panels, gabled roof. */
  private buildHouse(site: Site) {
    this.addBlock(site, [6.4, 0.36, 5.2], [0, 0.18, 0], 'stone');

    const halfW = 2.9;
    const halfD = 2.3;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.addBlock(site, [0.26, 2.9, 0.26], [sx * halfW, 0.36 + 1.45, sz * halfD], 'wood');
      }
    }

    // Front and back plaster panels.
    for (const sz of [-1, 1]) {
      for (let row = 0; row < 2; row++) {
        for (const x of [-halfW / 2, halfW / 2]) {
          this.addBlock(
            site,
            [halfW - 0.22, 1.24, 0.16],
            [x, 0.36 + 0.62 + row * 1.32, sz * halfD],
            'plaster',
          );
        }
      }
    }
    // Gable-side panels.
    for (const sx of [-1, 1]) {
      for (let row = 0; row < 2; row++) {
        this.addBlock(
          site,
          [0.16, 1.24, halfD * 2 - 0.24],
          [sx * halfW, 0.36 + 0.62 + row * 1.32, 0],
          'plaster',
        );
      }
    }

    const beamY = 3.26;
    for (const sz of [-1, 1]) {
      this.addBlock(site, [halfW * 2 + 0.24, 0.22, 0.22], [0, beamY, sz * halfD], 'wood');
    }
    for (const sx of [-1, 1]) {
      this.addBlock(site, [0.22, 0.22, halfD * 2 + 0.24], [sx * halfW, beamY, 0], 'wood');
    }

    // Two pitched roof planes.
    for (const sz of [-1, 1]) {
      this.addBlock(
        site,
        [6.8, 0.2, 2.95],
        [0, 4.02, sz * 1.05],
        'roof',
        sz * 0.62,
      );
    }

    this.anchors.push({
      name: site.name,
      center: this.toWorld(site, 0, 1.8, 0),
      radius: 4.2,
    });
  }

  /** Broken colonnade used to test small local damage. */
  private buildRuins(site: Site) {
    const columns: Array<[number, number, number]> = [
      [-1.6, 2, 0],
      [1.3, 3, -0.9],
      [0.1, 1, 1.5],
    ];

    for (const [lx, drums, lz] of columns) {
      const radius = 0.44;
      for (let i = 0; i < drums; i++) {
        const geometry = new THREE.CylinderGeometry(radius, radius * 1.04, 0.72, 10);
        scaleUv(geometry, 3.2, 1.1);
        this.addModule(site, geometry, [lx, 0.36 + i * 0.73, lz], 'stone');
      }
    }

    const rubble: Array<[number, number, number, number]> = [
      [-2.4, 0.18, 1.1, 0.6],
      [2.2, 0.14, 1.4, 0.8],
      [-0.6, 0.16, -1.7, 0.5],
    ];
    for (const [lx, ly, lz, size] of rubble) {
      this.addBlock(site, [size * 1.4, size, size], [lx, ly, lz], 'stone', 0, 0, lx);
    }

    this.anchors.push({
      name: site.name,
      center: this.toWorld(site, 0, 1.2, 0),
      radius: 3.2,
    });
  }
}
