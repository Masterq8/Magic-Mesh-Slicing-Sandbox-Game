import * as THREE from 'three';

/**
 * Bakes a per-face UV tiling into a box geometry so a shared texture keeps a
 * constant texel density regardless of the module's dimensions.
 *
 * `BoxGeometry` lays out four vertices per face in the order +X, -X, +Y, -Y,
 * +Z, -Z; each face owns a 0..1 UV square that is stretched over its real size.
 */
export function tileBoxUv(
  geometry: THREE.BufferGeometry,
  width: number,
  height: number,
  depth: number,
  tilesPerMeter = 0.5,
) {
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!uv || uv.count < 24) return;

  const s = tilesPerMeter;
  const spans: Array<[number, number]> = [
    [depth, height], // +X
    [depth, height], // -X
    [width, depth], // +Y
    [width, depth], // -Y
    [width, height], // +Z
    [width, height], // -Z
  ];

  for (let face = 0; face < 6; face++) {
    const [su, sv] = spans[face];
    for (let i = 0; i < 4; i++) {
      const index = face * 4 + i;
      uv.setXY(index, uv.getX(index) * su * s, uv.getY(index) * sv * s);
    }
  }
  uv.needsUpdate = true;
}

/** Uniformly scales a wrapped UV set (cylinders, spheres, cones). */
export function scaleUv(geometry: THREE.BufferGeometry, su: number, sv: number) {
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  uv.needsUpdate = true;
}
