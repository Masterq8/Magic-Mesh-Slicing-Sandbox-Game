import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';
import { ProceduralTextures } from './ProceduralTextures';

export type SurfaceKey = 'stone' | 'brick' | 'wood' | 'plaster' | 'roof' | 'grass';
export type CapKey = 'stone' | 'wood' | 'soil' | 'soilVertex';

interface Spec {
  map: 'stone' | 'brick' | 'wood' | 'plaster' | 'roof' | 'grass' | 'soil';
  roughness: number;
  vertexColors?: boolean;
}

/**
 * Shared material registry for everything that can be cut.
 *
 * Phase 9 needs one material identity per *draw batch*, not per colour: a batch
 * can only hold geometries that share a material, so baking the palette colour
 * into a material would give one batch per brick shade. The palette colour is
 * therefore carried by the entity and applied as a per-instance tint
 * (`BatchedMesh.setColorAt`), leaving 10 materials for the whole world.
 */
const SURFACE: Record<SurfaceKey, Spec> = {
  stone: { map: 'stone', roughness: 0.9 },
  brick: { map: 'brick', roughness: 0.92 },
  wood: { map: 'wood', roughness: 0.85 },
  plaster: { map: 'plaster', roughness: 0.9 },
  roof: { map: 'roof', roughness: 0.8 },
  grass: { map: 'grass', roughness: 0.95, vertexColors: true },
};

const CAP: Record<CapKey, Spec> = {
  stone: { map: 'stone', roughness: 0.96 },
  wood: { map: 'wood', roughness: 0.9 },
  soil: { map: 'soil', roughness: 0.95 },
  // Terrain cross-sections carry per-vertex bedrock bands.
  soilVertex: { map: 'soil', roughness: 0.98, vertexColors: true },
};

export class MaterialLibrary {
  private materials = new Map<string, THREE.Material>();

  constructor(
    private resources: ResourceManager,
    private textures: ProceduralTextures,
  ) {}

  surface(key: SurfaceKey): THREE.Material {
    return this.get(`surface:${key}`, SURFACE[key]);
  }

  cap(key: CapKey): THREE.Material {
    return this.get(`cap:${key}`, CAP[key]);
  }

  private get(id: string, spec: Spec): THREE.Material {
    const cached = this.materials.get(id);
    if (cached) return cached;
    const material = this.resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        // White so the per-instance tint is the final albedo.
        color: 0xffffff,
        map: this.textures.get(spec.map),
        roughness: spec.roughness,
        metalness: 0,
        vertexColors: spec.vertexColors ?? false,
      }),
    );
    material.name = id;
    this.materials.set(id, material);
    return material;
  }

  dispose() {
    this.materials.clear();
  }
}
