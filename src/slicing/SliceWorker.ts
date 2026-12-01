import * as THREE from 'three';
import { MeshSlicer, type CapTint, type SlicePieceData } from './MeshSlicer';

export interface SliceWorkerRequest {
  id: number;
  /** Geometry attributes, copied out of the source piece. */
  attributes: Record<string, Float32Array>;
  index: Uint32Array | null;
  groups: Array<{ start: number; count: number; materialIndex: number }>;
  /** Plane as [nx, ny, nz, constant] in the entity's local space. */
  plane: [number, number, number, number];
  capTint: CapTint | null;
}

export interface PackedPiece {
  attributes: Record<string, Float32Array>;
  groups: Array<{ start: number; count: number; materialIndex: number }>;
  volume: number;
  centroid: [number, number, number];
  triangles: number;
}

export interface SliceWorkerResponse {
  id: number;
  ok: boolean;
  positive?: PackedPiece;
  negative?: PackedPiece;
}

const ITEM_SIZE: Record<string, number> = { uv: 2, uv1: 2, color: 3 };

function rebuild(source: SliceWorkerRequest): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const [name, array] of Object.entries(source.attributes)) {
    geometry.setAttribute(
      name,
      new THREE.BufferAttribute(array, ITEM_SIZE[name] ?? 3) as THREE.BufferAttribute,
    );
  }
  if (source.index) geometry.setIndex(new THREE.BufferAttribute(source.index, 1));
  for (const group of source.groups) {
    geometry.addGroup(group.start, group.count, group.materialIndex);
  }
  return geometry;
}

function pack(piece: SlicePieceData): { packed: PackedPiece; transfer: ArrayBuffer[] } {
  const attributes: Record<string, Float32Array> = {};
  const transfer: ArrayBuffer[] = [];
  for (const [name, attribute] of Object.entries(piece.geometry.attributes)) {
    const copy = (attribute.array as Float32Array).slice();
    attributes[name] = copy;
    transfer.push(copy.buffer);
  }
  const groups = piece.geometry.groups.map((group) => ({
    start: group.start,
    count: group.count,
    materialIndex: group.materialIndex ?? 0,
  }));
  piece.geometry.dispose();
  return {
    packed: {
      attributes,
      groups,
      volume: piece.volume,
      centroid: [piece.centroid.x, piece.centroid.y, piece.centroid.z],
      triangles: piece.triangles,
    },
    transfer,
  };
}

/**
 * Off-main-thread version of the geometric cut.
 *
 * The Sutherland-Hodgman pass, the boundary loop welding and the ear-clipping
 * caps are pure geometry work, so a slash that hits many entities at once is
 * handed here while the render loop keeps running.
 */
self.onmessage = (event: MessageEvent<SliceWorkerRequest>) => {
  const request = event.data;
  try {
    const geometry = rebuild(request);
    const plane = new THREE.Plane(
      new THREE.Vector3(request.plane[0], request.plane[1], request.plane[2]),
      request.plane[3],
    );
    const result = MeshSlicer.slice(geometry, plane, { capTint: request.capTint ?? undefined });
    geometry.dispose();

    if (!result.positive || !result.negative) {
      result.positive?.geometry.dispose();
      result.negative?.geometry.dispose();
      (self as unknown as Worker).postMessage({ id: request.id, ok: false } as SliceWorkerResponse);
      return;
    }

    const positive = pack(result.positive);
    const negative = pack(result.negative);
    const response: SliceWorkerResponse = {
      id: request.id,
      ok: true,
      positive: positive.packed,
      negative: negative.packed,
    };
    (self as unknown as Worker).postMessage(response, [
      ...positive.transfer,
      ...negative.transfer,
    ]);
  } catch (error) {
    (self as unknown as Worker).postMessage({
      id: request.id,
      ok: false,
      reason: String(error),
    } as SliceWorkerResponse);
  }
};
