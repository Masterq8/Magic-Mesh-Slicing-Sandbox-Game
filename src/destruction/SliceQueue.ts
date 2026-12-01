import * as THREE from 'three';
import type { SlicePieceData } from '../slicing/MeshSlicer';
import type { PackedPiece, SliceWorkerRequest, SliceWorkerResponse } from '../slicing/SliceWorker';
import type { SliceableEntity, SliceImpact } from './DestructionSystem';

/** A slash that touches more entities than this is sliced in the worker. */
export const ASYNC_CUT_THRESHOLD = 4;
/** Per-frame budget for applying finished worker results to the scene. */
export const APPLY_BUDGET_MS = 4;

export interface SliceJobMeta {
  entity: SliceableEntity;
  worldMatrix: THREE.Matrix4;
  worldQuaternion: THREE.Quaternion;
  cutY: number;
  impulse: { normal: THREE.Vector3; slashDir: THREE.Vector3; speed: number };
}

/** What `SliceQueue` needs from the destruction system. */
export interface SliceQueueHost {
  /** Applies both halves once the worker is done with them. */
  finishWorkerSlice(meta: SliceJobMeta, positive: SlicePieceData, negative: SlicePieceData): void;
  /** Drops a job whose worker result never arrives (error or reset). */
  abortWorkerSlice(meta: SliceJobMeta): void;
}

interface PendingJob {
  meta: SliceJobMeta;
  generation: number;
}

/**
 * Queues geometry cuts that the worker computes, then applies the finished
 * results on the main thread inside a small per-frame budget.
 *
 * Entities waiting in the queue are flagged `pendingSlice` so a second stroke
 * cannot cut the same piece twice while its halves are still being computed.
 */
export class SliceQueue {
  available = false;
  /** Worker results applied since startup (exposed by the debug hook). */
  completed = 0;

  private worker: Worker | null = null;
  private jobs = new Map<number, PendingJob>();
  private results: SliceWorkerResponse[] = [];
  private nextId = 1;
  private generation = 0;

  constructor(private host: SliceQueueHost) {
    this.spawn();
  }

  private spawn() {
    try {
      this.worker = new Worker(new URL('../slicing/SliceWorker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<SliceWorkerResponse>) => {
        this.results.push(event.data);
      };
      this.worker.onerror = () => {
        // The synchronous path takes over from here on.
        this.available = false;
        this.abortAll();
      };
      this.available = true;
    } catch {
      this.available = false;
    }
  }

  /** Returns false when the caller has to cut synchronously instead. */
  enqueue(
    entity: SliceableEntity,
    localPlane: THREE.Plane,
    worldPlane: THREE.Plane,
    impact: SliceImpact,
    meta: Omit<SliceJobMeta, 'impulse'>,
  ): boolean {
    if (!this.available || !this.worker) return false;
    if (entity.pendingSlice) return false;

    const geometry = entity.mesh.geometry;
    const attributes: Record<string, Float32Array> = {};
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      attributes[name] = (attribute.array as Float32Array).slice();
    }
    const index = geometry.getIndex();
    const request: SliceWorkerRequest = {
      id: this.nextId++,
      attributes,
      index: index ? (index.array as Uint32Array).slice() : null,
      groups: geometry.groups.map((group) => ({
        start: group.start,
        count: group.count,
        materialIndex: group.materialIndex ?? 0,
      })),
      plane: [localPlane.normal.x, localPlane.normal.y, localPlane.normal.z, localPlane.constant],
      capTint: entity.capTint,
    };

    entity.pendingSlice = true;
    this.jobs.set(request.id, {
      meta: {
        ...meta,
        impulse: {
          normal: worldPlane.normal.clone().normalize(),
          slashDir: impact.direction.clone().normalize(),
          speed: impact.speed,
        },
      },
      generation: this.generation,
    });
    this.worker.postMessage(request);
    return true;
  }

  /**
   * Applies finished results while the frame budget lasts. One cut always
   * completes, so a slash never leaves a piece invisible for several frames.
   */
  update(budgetMs = APPLY_BUDGET_MS) {
    const start = performance.now();
    while (this.results.length > 0) {
      const response = this.results.shift()!;
      const job = this.jobs.get(response.id);
      this.jobs.delete(response.id);
      if (!job || job.generation !== this.generation) continue;
      job.meta.entity.pendingSlice = false;

      if (!response.ok || !response.positive || !response.negative) {
        this.host.abortWorkerSlice(job.meta);
        continue;
      }
      this.host.finishWorkerSlice(
        job.meta,
        toPieceData(response.positive),
        toPieceData(response.negative),
      );
      this.completed++;
      if (performance.now() - start >= budgetMs) break;
    }
  }

  /** Drops everything in flight; used by `reset()`. */
  cancelAll() {
    this.generation++;
    this.abortAll();
  }

  private abortAll() {
    for (const job of this.jobs.values()) {
      job.meta.entity.pendingSlice = false;
      this.host.abortWorkerSlice(job.meta);
    }
    this.jobs.clear();
    this.results.length = 0;
  }

  dispose() {
    this.cancelAll();
    this.worker?.terminate();
    this.worker = null;
    this.available = false;
  }

  get pendingCount() {
    return this.jobs.size;
  }
}

function toPieceData(piece: PackedPiece): SlicePieceData {
  const geometry = new THREE.BufferGeometry();
  const itemSize: Record<string, number> = { uv: 2, uv1: 2, color: 3 };
  for (const [name, array] of Object.entries(piece.attributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize[name] ?? 3));
  }
  for (const group of piece.groups) {
    geometry.addGroup(group.start, group.count, group.materialIndex);
  }
  return {
    geometry,
    volume: piece.volume,
    centroid: new THREE.Vector3(...piece.centroid),
    triangles: piece.triangles,
  };
}
