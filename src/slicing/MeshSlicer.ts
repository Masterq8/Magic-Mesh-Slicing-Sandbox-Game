import * as THREE from 'three';

export interface SlicePieceData {
  /** Geometry recentered so the piece centroid sits at the local origin. */
  geometry: THREE.BufferGeometry;
  /** Volume in local units^3 (used for mass). */
  volume: number;
  /** Centroid in the source geometry's local space. */
  centroid: THREE.Vector3;
  triangles: number;
}

export interface SliceResult {
  /** Piece on the positive side of the plane. */
  positive: SlicePieceData | null;
  /** Piece on the negative side of the plane. */
  negative: SlicePieceData | null;
}

/**
 * Describes the layered interior of a terrain solid: a turf skin over soil.
 * The radii are the source mesh's local extents, used to size the turf band
 * that is drawn along the rim of every exposed cross-section.
 */
export interface CapTint {
  radii: THREE.Vector3;
  /** Normalised thickness of the grass skin (0..1 of the largest radius). */
  skin: number;
  grass: number;
  soilColor: number;
  /** Pale bedrock in the middle of the section (defaults to a light grey). */
  rockColor?: number;
}

export interface SliceOptions {
  /** Terrain cross-section tinting (optional). */
  capTint?: CapTint | null;
}

const PLANE_EPS = 1e-6;
const WELD_EPS_SQ = 1e-8;
/** Pieces below this volume are discarded instead of spawned. */
const MIN_VOLUME = 1e-6;

interface AttrVertex {
  pos: THREE.Vector3;
  nrm: THREE.Vector3;
  uv: THREE.Vector2;
  /** Source vertex colour, when the mesh carries one. */
  color: THREE.Color | null;
}

export interface CutEdge {
  a: THREE.Vector3;
  b: THREE.Vector3;
}

class SideBuilder {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  colors: number[] = [];
  capPositions: number[] = [];
  capUvs: number[] = [];
  capColors: number[] = [];
  cutEdges: CutEdge[] = [];
  capNormal: THREE.Vector3 | null = null;

  pushSurfaceTri(a: AttrVertex, b: AttrVertex, c: AttrVertex) {
    this.positions.push(a.pos.x, a.pos.y, a.pos.z, b.pos.x, b.pos.y, b.pos.z, c.pos.x, c.pos.y, c.pos.z);
    this.normals.push(a.nrm.x, a.nrm.y, a.nrm.z, b.nrm.x, b.nrm.y, b.nrm.z, c.nrm.x, c.nrm.y, c.nrm.z);
    this.uvs.push(a.uv.x, a.uv.y, b.uv.x, b.uv.y, c.uv.x, c.uv.y);
    for (const v of [a, b, c]) {
      const color = v.color;
      this.colors.push(color ? color.r : 1, color ? color.g : 1, color ? color.b : 1);
    }
  }

  pushPolygon(poly: AttrVertex[]) {
    // Clipped polygons stay convex, so a triangle fan preserves source winding.
    for (let i = 1; i < poly.length - 1; i++) {
      this.pushSurfaceTri(poly[0], poly[i], poly[i + 1]);
    }
  }

  get surfaceVertexCount() {
    return this.positions.length / 3;
  }
}

/**
 * Splits a closed triangle mesh with an arbitrary plane.
 *
 *  1. classify every triangle vertex against the plane,
 *  2. pass triangles that do not straddle straight through,
 *  3. Sutherland-Hodgman clip straddling triangles on both sides,
 *  4. collect the cut edges, link them into closed loops,
 *  5. ear-clip each loop into a cap so the result stays watertight,
 *  6. emit one geometry with two material groups (surface + cross-section).
 */
export class MeshSlicer {
  /**
   * @param geometry closed, oriented triangle mesh in its own local space
   * @param plane    cutting plane expressed in the same local space
   * @param options  optional cross-section tinting for layered solids
   */
  static slice(
    geometry: THREE.BufferGeometry,
    plane: THREE.Plane,
    options: SliceOptions = {},
  ): SliceResult {
    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    const nrmAttr = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
    const uvAttr = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const colorAttr = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    const indexAttr = geometry.getIndex();

    if (!posAttr) return { positive: null, negative: null };

    const vertexCount = posAttr.count;
    const triCount = Math.floor((indexAttr ? indexAttr.count : vertexCount) / 3);
    const vIndex = (t: number, k: number) => (indexAttr ? indexAttr.getX(t * 3 + k) : t * 3 + k);

    const distances = new Float64Array(vertexCount).fill(Number.NaN);
    const attrCache = new Map<number, AttrVertex>();
    const edgeCache = new Map<number, AttrVertex>();

    const normal = plane.normal.clone().normalize();
    const constant = plane.constant;

    const distOf = (i: number): number => {
      let d = distances[i];
      if (Number.isNaN(d)) {
        d = normal.x * posAttr.getX(i) + normal.y * posAttr.getY(i) + normal.z * posAttr.getZ(i) + constant;
        distances[i] = d;
      }
      return d;
    };

    const getAttr = (i: number): AttrVertex => {
      let v = attrCache.get(i);
      if (!v) {
        v = {
          pos: new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)),
          nrm: nrmAttr
            ? new THREE.Vector3(nrmAttr.getX(i), nrmAttr.getY(i), nrmAttr.getZ(i)).normalize()
            : new THREE.Vector3(0, 1, 0),
          uv: uvAttr ? new THREE.Vector2(uvAttr.getX(i), uvAttr.getY(i)) : new THREE.Vector2(0, 0),
          color: colorAttr
            ? new THREE.Color(colorAttr.getX(i), colorAttr.getY(i), colorAttr.getZ(i))
            : null,
        };
        attrCache.set(i, v);
      }
      return v;
    };

    // Intersection points are cached per undirected edge so neighbouring
    // triangles produce identical floats, which makes loop welding exact.
    const edgePoint = (i: number, j: number, di: number, dj: number): AttrVertex => {
      const lo = Math.min(i, j);
      const hi = Math.max(i, j);
      const key = lo * vertexCount + hi;
      let v = edgeCache.get(key);
      if (!v) {
        const t = di / (di - dj);
        const a = getAttr(i);
        const b = getAttr(j);
        v = {
          pos: a.pos.clone().lerp(b.pos, t),
          nrm: a.nrm.clone().lerp(b.nrm, t).normalize(),
          uv: a.uv.clone().lerp(b.uv, t),
          color:
            a.color && b.color
              ? new THREE.Color(
                  a.color.r + (b.color.r - a.color.r) * t,
                  a.color.g + (b.color.g - a.color.g) * t,
                  a.color.b + (b.color.b - a.color.b) * t,
                )
              : a.color ?? b.color,
        };
        edgeCache.set(key, v);
      }
      return v;
    };

    const positive = new SideBuilder();
    const negative = new SideBuilder();

    for (let t = 0; t < triCount; t++) {
      const ids = [vIndex(t, 0), vIndex(t, 1), vIndex(t, 2)];
      const ds = [distOf(ids[0]), distOf(ids[1]), distOf(ids[2])];
      const verts = [getAttr(ids[0]), getAttr(ids[1]), getAttr(ids[2])];

      let above = 0;
      let below = 0;
      for (const d of ds) {
        if (d > PLANE_EPS) above++;
        else if (d < -PLANE_EPS) below++;
      }

      if (below === 0) {
        positive.pushSurfaceTri(verts[0], verts[1], verts[2]);
        continue;
      }
      if (above === 0) {
        negative.pushSurfaceTri(verts[0], verts[1], verts[2]);
        continue;
      }

      // Keep the positive half.
      const posPoly: AttrVertex[] = [];
      const posCut: boolean[] = [];
      for (let k = 0; k < 3; k++) {
        const k2 = (k + 1) % 3;
        if (ds[k] >= 0) {
          posPoly.push(verts[k]);
          posCut.push(false);
        }
        if (ds[k] >= 0 !== ds[k2] >= 0) {
          posPoly.push(edgePoint(ids[k], ids[k2], ds[k], ds[k2]));
          posCut.push(true);
        }
      }

      // Keep the negative half.
      const negPoly: AttrVertex[] = [];
      for (let k = 0; k < 3; k++) {
        const k2 = (k + 1) % 3;
        if (ds[k] <= 0) negPoly.push(verts[k]);
        if (ds[k] <= 0 !== ds[k2] <= 0) {
          negPoly.push(edgePoint(ids[k], ids[k2], ds[k], ds[k2]));
        }
      }

      if (posPoly.length >= 3) positive.pushPolygon(posPoly);
      if (negPoly.length >= 3) negative.pushPolygon(negPoly);

      let cutEdge: [AttrVertex, AttrVertex] | null = null;
      for (let k = 0; k < posPoly.length; k++) {
        const k2 = (k + 1) % posPoly.length;
        if (posCut[k] && posCut[k2]) {
          cutEdge = [posPoly[k], posPoly[k2]];
          break;
        }
      }
      if (cutEdge) {
        // `cutEdge` follows the positive polygon winding (P -> Q).
        // The positive cap needs the reversed orientation, the negative cap the
        // direct one, so both caps end up facing outwards.
        positive.cutEdges.push({ a: cutEdge[1].pos.clone(), b: cutEdge[0].pos.clone() });
        negative.cutEdges.push({ a: cutEdge[0].pos.clone(), b: cutEdge[1].pos.clone() });
      }
    }

    buildCaps(positive, normal.clone().negate(), options.capTint ?? null);
    buildCaps(negative, normal.clone(), options.capTint ?? null);

    const emitColors = !!options.capTint || !!colorAttr;
    return {
      positive: finalize(positive, emitColors),
      negative: finalize(negative, emitColors),
    };
  }
}

function buildCaps(side: SideBuilder, capNormal: THREE.Vector3, tint: CapTint | null) {
  side.capNormal = capNormal;
  if (side.cutEdges.length < 3) return;

  const loops = linkLoops(side.cutEdges);
  const helper =
    Math.abs(capNormal.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);

  const soil = tint ? new THREE.Color(tint.soilColor) : null;
  const grass = tint ? new THREE.Color(tint.grass) : null;
  const rock = tint ? new THREE.Color(tint.rockColor ?? 0x9a958c) : null;
  // Thickness of the turf layer that runs along the exposed rim, in metres.
  const band = tint ? Math.max(tint.radii.x, tint.radii.y, tint.radii.z) * tint.skin : 0;

  const pushVertex = (p: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, color: THREE.Color | null) => {
    side.capPositions.push(p.x, p.y, p.z);
    side.capUvs.push(p.dot(u) * 0.5, p.dot(v) * 0.5);
    side.capColors.push(color ? color.r : 1, color ? color.g : 1, color ? color.b : 1);
  };

  for (const loop of loops) {
    if (loop.length < 3) continue;
    const u = new THREE.Vector3().crossVectors(capNormal, helper).normalize();
    if (u.lengthSq() < 0.5) u.set(0, 0, 1);
    const v = new THREE.Vector3().crossVectors(capNormal, u).normalize();

    const pts2d = loop.map((p) => ({ x: p.dot(u), y: p.dot(v) }));
    const tris = earClip(pts2d);
    if (tris.length === 0) continue;

    // The whole cut face is soil/stone.
    for (const index of tris) pushVertex(loop[index], u, v, soil);

    if (!tint) continue;
    if (grass && band > 0) emitTurfBand(loop, capNormal, band, u, v, grass, pushVertex);
    if (rock && band > 0) {
      emitRockCore(loop, capNormal, band * 2.6, u, v, rock, pushVertex);
    }
  }
}

/**
 * Pale bedrock in the middle of a cut face, layered under the turf band so a
 * severed hill reads as grass -> topsoil -> rock. Vertex colours only: no extra
 * material and no extra draw call.
 */
function emitRockCore(
  loop: THREE.Vector3[],
  capNormal: THREE.Vector3,
  insetDistance: number,
  u: THREE.Vector3,
  v: THREE.Vector3,
  rock: THREE.Color,
  pushVertex: (p: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, color: THREE.Color | null) => void,
) {
  const center = new THREE.Vector3();
  for (const p of loop) center.add(p);
  center.divideScalar(loop.length);

  let minRadius = Infinity;
  for (const p of loop) minRadius = Math.min(minRadius, p.distanceTo(center));
  const inset = Math.min(insetDistance, minRadius * 0.6);
  if (inset <= 1e-3) return;

  // Sits between the cap (0) and the turf band (+0.004) so the rim stays green.
  const lift = capNormal.clone().multiplyScalar(0.002);
  const inner = loop.map((p) => {
    const dir = center.clone().sub(p);
    dir.addScaledVector(capNormal, -dir.dot(capNormal));
    if (dir.lengthSq() < 1e-8) return p.clone().add(lift);
    return p.clone().addScaledVector(dir.normalize(), inset).add(lift);
  });

  const pts2d = inner.map((p) => ({ x: p.dot(u), y: p.dot(v) }));
  const tris = earClip(pts2d);
  for (const index of tris) pushVertex(inner[index], u, v, rock);
}

/**
 * Adds a narrow strip of grass just inside the cut outline so a severed hill
 * shows the same green skin over brown soil as the reference footage.
 */
function emitTurfBand(
  loop: THREE.Vector3[],
  capNormal: THREE.Vector3,
  band: number,
  u: THREE.Vector3,
  v: THREE.Vector3,
  grass: THREE.Color,
  pushVertex: (p: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, color: THREE.Color | null) => void,
) {
  const center = new THREE.Vector3();
  for (const p of loop) center.add(p);
  center.divideScalar(loop.length);

  // Lift the strip a hair above the cap so the two coplanar layers never z-fight.
  const lift = capNormal.clone().multiplyScalar(0.004);
  const inset: THREE.Vector3[] = [];
  for (const p of loop) {
    const dir = center.clone().sub(p);
    dir.addScaledVector(capNormal, -dir.dot(capNormal));
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 0);
    else dir.normalize().multiplyScalar(band);
    inset.push(p.clone().add(dir).add(lift));
  }

  for (let i = 0; i < loop.length; i++) {
    const j = (i + 1) % loop.length;
    const a = loop[i];
    const b = loop[j];
    const c = inset[j];
    const d = inset[i];
    pushVertex(a, u, v, grass);
    pushVertex(b, u, v, grass);
    pushVertex(c, u, v, grass);
    pushVertex(a, u, v, grass);
    pushVertex(c, u, v, grass);
    pushVertex(d, u, v, grass);
  }
}

/** Links directed cut edges into closed loops. */
export function linkLoops(edges: CutEdge[]): THREE.Vector3[][] {
  const n = edges.length;
  const used = new Uint8Array(n);
  const keyOf = (p: THREE.Vector3) => `${p.x.toFixed(5)}|${p.y.toFixed(5)}|${p.z.toFixed(5)}`;
  const startMap = new Map<string, number[]>();
  edges.forEach((e, i) => {
    const k = keyOf(e.a);
    let arr = startMap.get(k);
    if (!arr) {
      arr = [];
      startMap.set(k, arr);
    }
    arr.push(i);
  });

  const findNext = (cur: THREE.Vector3): number => {
    const arr = startMap.get(keyOf(cur));
    if (arr) {
      for (const c of arr) if (!used[c]) return c;
    }
    // Weld tolerance fallback for slightly mismatched float positions.
    let best = -1;
    let bestDist = 1e-6;
    for (let c = 0; c < n; c++) {
      if (used[c]) continue;
      const d = edges[c].a.distanceToSquared(cur);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  };

  const loops: THREE.Vector3[][] = [];
  for (let i = 0; i < n; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const loop: THREE.Vector3[] = [edges[i].a.clone()];
    let cur = edges[i].b;
    let guard = 0;
    while (guard++ < n + 4) {
      if (cur.distanceToSquared(loop[0]) < WELD_EPS_SQ) break;
      loop.push(cur.clone());
      const next = findNext(cur);
      if (next === -1) break;
      used[next] = 1;
      cur = edges[next].b;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/** Ear clipping triangulation; the winding order of `pts` is preserved. */
export function earClip(pts: { x: number; y: number }[]): number[] {
  const n = pts.length;
  if (n < 3) return [];
  const indices = Array.from({ length: n }, (_, i) => i);

  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  const ccw = area > 0;

  const cross = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  const pointInTri = (
    p: { x: number; y: number },
    a: { x: number; y: number },
    b: { x: number; y: number },
    c: { x: number; y: number },
  ) => {
    const d1 = cross(a, b, p);
    const d2 = cross(b, c, p);
    const d3 = cross(c, a, p);
    const hasNeg = d1 < -1e-12 || d2 < -1e-12 || d3 < -1e-12;
    const hasPos = d1 > 1e-12 || d2 > 1e-12 || d3 > 1e-12;
    return !(hasNeg && hasPos);
  };

  const out: number[] = [];
  let guard = 0;
  while (indices.length > 3 && guard++ < n * n + 16) {
    let clipped = false;
    for (let i = 0; i < indices.length; i++) {
      const iPrev = indices[(i - 1 + indices.length) % indices.length];
      const iCur = indices[i];
      const iNext = indices[(i + 1) % indices.length];
      const a = pts[iPrev];
      const b = pts[iCur];
      const c = pts[iNext];
      const cr = cross(a, b, c);
      const convex = ccw ? cr > 1e-12 : cr < -1e-12;
      if (!convex) continue;

      let contains = false;
      for (const j of indices) {
        if (j === iPrev || j === iCur || j === iNext) continue;
        if (pointInTri(pts[j], a, b, c)) {
          contains = true;
          break;
        }
      }
      if (contains) continue;

      out.push(iPrev, iCur, iNext);
      indices.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (indices.length === 3) out.push(indices[0], indices[1], indices[2]);
  else if (indices.length > 3) {
    for (let i = 1; i < indices.length - 1; i++) out.push(indices[0], indices[i], indices[i + 1]);
  }
  return out;
}

function finalize(side: SideBuilder, emitColors: boolean): SlicePieceData | null {
  const surfaceVertCount = side.positions.length / 3;
  if (surfaceVertCount < 3) return null;

  const { volume, centroid } = computeVolumeAndCentroid(side.positions);
  if (Math.abs(volume) < MIN_VOLUME) return null;

  const capNormal = side.capNormal ?? new THREE.Vector3(0, 1, 0);
  const capVertCount = side.capPositions.length / 3;

  const positions = new Float32Array(surfaceVertCount * 3 + capVertCount * 3);
  positions.set(side.positions, 0);
  positions.set(side.capPositions, surfaceVertCount * 3);

  const normals = new Float32Array(positions.length);
  normals.set(side.normals, 0);
  for (let i = 0; i < capVertCount; i++) {
    const o = surfaceVertCount * 3 + i * 3;
    normals[o] = capNormal.x;
    normals[o + 1] = capNormal.y;
    normals[o + 2] = capNormal.z;
  }

  const uvs = new Float32Array(surfaceVertCount * 2 + capVertCount * 2);
  uvs.set(side.uvs, 0);
  uvs.set(side.capUvs, surfaceVertCount * 2);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (emitColors) {
    const colors = new Float32Array(positions.length).fill(1);
    colors.set(side.colors.slice(0, surfaceVertCount * 3), 0);
    colors.set(side.capColors.slice(0, capVertCount * 3), surfaceVertCount * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geometry.addGroup(0, surfaceVertCount, 0);
  if (capVertCount > 0) geometry.addGroup(surfaceVertCount, capVertCount, 1);

  // Recenter on the centroid so the rigid body origin matches the piece.
  geometry.translate(-centroid.x, -centroid.y, -centroid.z);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return {
    geometry,
    volume: Math.abs(volume),
    centroid,
    triangles: surfaceVertCount / 3,
  };
}

/** Signed tetrahedron decomposition about the origin. */
export function computeVolumeAndCentroid(positions: number[]): {
  volume: number;
  centroid: THREE.Vector3;
} {
  let volume = 0;
  const centroid = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const sum = new THREE.Vector3();
  for (let i = 0; i < positions.length; i += 9) {
    a.set(positions[i], positions[i + 1], positions[i + 2]);
    b.set(positions[i + 3], positions[i + 4], positions[i + 5]);
    c.set(positions[i + 6], positions[i + 7], positions[i + 8]);
    const vol = a.dot(cross.crossVectors(b, c)) / 6;
    volume += vol;
    sum.copy(a).add(b).add(c);
    centroid.addScaledVector(sum, vol / 4);
  }
  if (Math.abs(volume) > 1e-9) centroid.divideScalar(volume);
  else centroid.set(0, 0, 0);
  return { volume, centroid };
}

/** Convenience wrapper that works on indexed or non-indexed geometry. */
export function computeGeometryVolume(geometry: THREE.BufferGeometry): {
  volume: number;
  centroid: THREE.Vector3;
} {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const positions: number[] = [];
  for (let i = 0; i < count; i++) {
    const v = index ? index.getX(i) : i;
    positions.push(position.getX(v), position.getY(v), position.getZ(v));
  }
  return computeVolumeAndCentroid(positions);
}
