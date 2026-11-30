import * as THREE from 'three';

/**
 * Central registry for GPU resources so a scene reset does not leak.
 * Factories register what they create; sliced geometries are released
 * explicitly when their piece disappears.
 */
export class ResourceManager {
  private geometries = new Set<THREE.BufferGeometry>();
  private materials = new Set<THREE.Material>();
  private textures = new Set<THREE.Texture>();

  trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  trackMaterial<T extends THREE.Material>(material: T): T {
    this.materials.add(material);
    return material;
  }

  trackTexture<T extends THREE.Texture>(texture: T): T {
    this.textures.add(texture);
    return texture;
  }

  releaseGeometry(geometry?: THREE.BufferGeometry | null) {
    if (!geometry) return;
    this.geometries.delete(geometry);
    geometry.dispose();
  }

  /** Disposes every registered geometry, material and texture. */
  clear(keepMaterials = false) {
    for (const g of this.geometries) g.dispose();
    this.geometries.clear();
    if (!keepMaterials) {
      for (const m of this.materials) m.dispose();
      this.materials.clear();
    }
    for (const t of this.textures) t.dispose();
    this.textures.clear();
  }

  get counts() {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
    };
  }
}
