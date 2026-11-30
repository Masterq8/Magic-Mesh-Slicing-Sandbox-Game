import * as THREE from 'three';
import type { PlayerController } from '../player/PlayerController';
import type { DestructionSystem } from '../destruction/DestructionSystem';
import type { SpellEffectManager } from '../effects/SpellEffectManager';
import { CutPlaneSolver, type CutPlaneSolution, type ScreenPoint } from '../slicing/CutPlaneSolver';
import type { PhysicsWorld } from '../core/PhysicsWorld';
import type { AudioManager } from '../audio/AudioManager';

export interface CleaveConfig {
  /** Maximum cast range in metres. */
  castDistance: number;
  /** Impulse speed applied to freshly cut pieces. */
  impactSpeed: number;
  /** Minimum stroke length in pixels for a valid slash. */
  minStrokeLength: number;
}

export interface CastResult {
  cuts: number;
  solution: CutPlaneSolution | null;
  reason: 'ok' | 'too-short' | 'flat-plane';
}

export interface CleaveDeps {
  camera: THREE.PerspectiveCamera;
  physics: PhysicsWorld;
  destruction: DestructionSystem;
  effects: SpellEffectManager;
  player: PlayerController;
  audio?: AudioManager;
  onCastStateChange?: (casting: boolean) => void;
  onCastResolved?: (result: CastResult) => void;
}

/**
 * The cleave spell lifecycle: charge -> draw -> release.
 *
 * The stroke is recorded in screen space, then converted into a stable 3D plane
 * on release. Because the camera pose is frozen while casting, the plane matches
 * exactly what the player drew.
 */
export class CleaveSpell {
  state: 'idle' | 'charging' = 'idle';
  lastSolution: CutPlaneSolution | null = null;
  config: CleaveConfig = {
    castDistance: 26,
    impactSpeed: 4.2,
    minStrokeLength: 55,
  };

  private stroke: ScreenPoint[] = [];
  private solver = new CutPlaneSolver();
  private deps: CleaveDeps;
  private lastPointer: ScreenPoint | null = null;

  constructor(deps: CleaveDeps) {
    this.deps = deps;
  }

  get isCasting() {
    return this.state === 'charging';
  }

  get strokePoints(): ReadonlyArray<ScreenPoint> {
    return this.stroke;
  }

  /** Per-frame pulse for the charge orb. */
  update(dt: number) {
    if (this.state === 'charging' && this.lastPointer) {
      this.deps.effects.updateCharge(
        this.lastPointer.x,
        this.lastPointer.y,
        this.deps.camera,
        dt,
      );
    }
  }

  startCast(sample: ScreenPoint) {
    this.state = 'charging';
    this.stroke = [sample];
    this.lastPointer = sample;
    this.deps.effects.showCharge();
    this.deps.effects.updateCharge(sample.x, sample.y, this.deps.camera, 0.016);
    this.deps.audio?.startCharge();
    this.deps.onCastStateChange?.(true);
  }

  updateCast(sample: ScreenPoint) {
    if (this.state !== 'charging') return;
    const last = this.stroke[this.stroke.length - 1];
    // Skip samples that are too close to matter, but always keep the newest.
    if (Math.hypot(sample.x - last.x, sample.y - last.y) < 2.5) return;
    this.stroke.push(sample);
    this.lastPointer = sample;

    const dt = Math.max(1, sample.t - last.t);
    const pxPerSecond = (Math.hypot(sample.x - last.x, sample.y - last.y) / dt) * 1000;
    const speedNorm = THREE.MathUtils.clamp(pxPerSecond / 2200, 0, 1);

    // The blade has to live at the depth of what it is actually crossing,
    // otherwise a close swing renders the ribbon inside the camera.
    const aimDistance = this.resolveAimDistance([sample], this.deps.camera);
    this.deps.effects.updateTrail(this.stroke, this.deps.camera, speedNorm, aimDistance);
  }

  cancel() {
    this.state = 'idle';
    this.stroke = [];
    this.lastPointer = null;
    this.deps.effects.hideCharge();
    this.deps.effects.clearTrail();
    this.deps.audio?.stopCharge();
    this.deps.onCastStateChange?.(false);
  }

  releaseCast(sample: ScreenPoint): CastResult {
    if (this.state !== 'charging') {
      return { cuts: 0, solution: null, reason: 'too-short' };
    }
    this.stroke.push(sample);
    this.lastPointer = null;
    this.state = 'idle';
    this.deps.effects.hideCharge();
    this.deps.effects.clearTrail();
    this.deps.audio?.stopCharge();
    this.deps.audio?.release(1);

    const camera = this.deps.camera;
    // Five rays down the stroke give the real depth window of what it crosses;
    // the plane is anchored at the far end so the cut lands on the object the
    // player aimed past, not on a foreground pebble.
    const span = this.sampleAimSpan(this.stroke, camera);
    const aimDistance = span.max;
    this.solver.minStrokeLength = this.config.minStrokeLength;
    const solution = this.solver.solve(camera, this.stroke, aimDistance);

    if (!solution) {
      this.deps.onCastStateChange?.(false);
      const result: CastResult = { cuts: 0, solution: null, reason: 'too-short' };
      this.deps.onCastResolved?.(result);
      return result;
    }

    this.lastSolution = solution;

    const slashLength = solution.worldStart.distanceTo(solution.worldEnd);
    this.deps.effects.castRelease(
      solution.worldCenter,
      solution.plane.normal,
      solution.direction,
      slashLength,
      camera,
    );

    // Screen position of the stroke, used to decide which objects the blade
    // actually swept over. A cut plane is infinite, so without this test a
    // single short stroke would saw through the whole scenery.
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const strokeScreen = this.stroke.map((point) => ({ x: point.x, y: point.y }));

    const corner = new THREE.Vector3();

    /**
     * Convex hull of the projected bounding box. The old 8-corner AABB test
     * accepted every object whose rectangle overlapped the stroke, which cut
     * things the blade visibly passed beside; a hull with an 8 px tolerance
     * follows the silhouette much more closely.
     */
    const projectHull = (entity: { mesh: THREE.Mesh }) => {
      entity.mesh.updateMatrixWorld();
      if (!entity.mesh.geometry.boundingBox) entity.mesh.geometry.computeBoundingBox();
      const box = entity.mesh.geometry.boundingBox!;
      const projected: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < 8; i++) {
        corner.set(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z,
        );
        corner.applyMatrix4(entity.mesh.matrixWorld).project(camera);
        projected.push({
          x: ((corner.x + 1) / 2) * viewportWidth,
          y: ((1 - corner.y) / 2) * viewportHeight,
        });
      }
      return convexHull(projected);
    };

    const segments: Array<[{ x: number; y: number }, { x: number; y: number }]> = [];
    for (let i = 1; i < strokeScreen.length; i++) {
      segments.push([strokeScreen[i - 1], strokeScreen[i]]);
    }

    const screenFilter = (entity: { mesh: THREE.Mesh; radius: number }) => {
      const hull = projectHull(entity);
      if (hull.length < 3) return false;
      for (const [a, b] of segments) {
        if (segmentPolygonGap(a, b, hull) <= HIT_TOLERANCE_PX) return true;
      }
      return false;
    };

    // Only reach as far as the first thing the crosshair sees (plus a margin),
    // so slashing a nearby object cannot silently shred the background.
    const reach = Math.min(this.config.castDistance, aimDistance + 2.5);

    const cuts = this.deps.destruction.sliceWithPlane(
      solution.plane,
      { direction: solution.direction, speed: this.config.impactSpeed },
      { origin: camera.position, maxDistance: reach },
      screenFilter,
    );

    // Sparks, dust and debris exactly where the plane bit into geometry.
    const cutPoints = this.deps.destruction.recentCuts;
    if (cutPoints.length > 0) {
      for (const cut of cutPoints.slice(0, 8)) {
        const dust =
          cut.tag === 'terrain' ? 0x8a6236 : cut.tag === 'building' ? 0xc9b89e : 0xd9c9a8;
        this.deps.effects.impactBurst(
          cut.position,
          solution.plane.normal,
          cut.tag === 'terrain' ? 24 : 14,
          dust,
        );
      }
      this.deps.audio?.cut(cuts);
    } else {
      // Missed slash: the blade still throws a few sparks off the air itself.
      for (let i = 0; i < 4; i++) {
        const t = (i + 1) / 5;
        const point = solution.worldStart.clone().lerp(solution.worldEnd, t);
        this.deps.effects.impactBurst(point, solution.plane.normal, 4);
      }
    }

    this.deps.player.addShake(0.035 + 0.05 * Math.min(cuts, 3), 0.3 + 0.03 * cuts);

    const result: CastResult = { cuts, solution, reason: cuts > 0 ? 'ok' : 'ok' };
    this.deps.onCastResolved?.(result);
    this.deps.onCastStateChange?.(false);
    return result;
  }

  /** Uses the first physics hit under the stroke to place the plane sensibly. */
  private resolveAimDistance(points: ScreenPoint[], camera: THREE.PerspectiveCamera) {
    return this.sampleAimSpan(points, camera).max;
  }

  /**
   * Samples the stroke at fixed intervals and raycasts each sample, giving the
   * depth window `[minD, maxD]` of the geometry the blade crosses.
   */
  private sampleAimSpan(points: ScreenPoint[], camera: THREE.PerspectiveCamera) {
    const fallback = this.config.castDistance * 0.6;
    if (points.length === 0) return { min: fallback, max: fallback };

    const samples = Math.min(5, points.length);
    const distances: number[] = [];
    const dir = new THREE.Vector3();

    for (let i = 0; i < samples; i++) {
      const point = points[samples === 1 ? 0 : Math.round((i / (samples - 1)) * (points.length - 1))];
      const ndcX = (point.x / window.innerWidth) * 2 - 1;
      const ndcY = -(point.y / window.innerHeight) * 2 + 1;
      dir.set(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
      const hit = this.deps.physics.raycast(camera.position, dir, this.config.castDistance);
      if (hit) distances.push(hit);
    }

    if (distances.length === 0) return { min: fallback, max: fallback };
    return {
      min: Math.max(0.6, Math.min(...distances)),
      max: Math.max(...distances),
    };
  }
}

/** Screen-space slack while testing a stroke against an object silhouette. */
const HIT_TOLERANCE_PX = 8;

interface Point2 {
  x: number;
  y: number;
}

function cross2(o: Point2, a: Point2, b: Point2) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Andrew monotone chain; returns counter-clockwise vertices. */
function convexHull(points: Point2[]): Point2[] {
  if (points.length < 3) return points.slice();
  const sorted = points.slice().sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  const lower: Point2[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross2(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) {
      lower.pop();
    }
    lower.push(point);
  }
  const upper: Point2[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const point = sorted[i];
    while (upper.length >= 2 && cross2(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) {
      upper.pop();
    }
    upper.push(point);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function pointInPolygon(point: Point2, polygon: Point2[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || 1e-9) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function distancePointSegment(p: Point2, a: Point2, b: Point2) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lengthSq = abx * abx + aby * aby;
  if (lengthSq < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lengthSq));
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

function segmentsIntersect(a: Point2, b: Point2, c: Point2, d: Point2) {
  const d1 = cross2(c, d, a);
  const d2 = cross2(c, d, b);
  const d3 = cross2(a, b, c);
  const d4 = cross2(a, b, d);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}

/** Shortest gap in pixels between a stroke segment and a convex polygon. */
function segmentPolygonGap(a: Point2, b: Point2, polygon: Point2[]) {
  if (pointInPolygon(a, polygon) || pointInPolygon(b, polygon)) return 0;
  let best = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const c = polygon[i];
    const d = polygon[(i + 1) % polygon.length];
    if (segmentsIntersect(a, b, c, d)) return 0;
    best = Math.min(
      best,
      distancePointSegment(a, c, d),
      distancePointSegment(b, c, d),
      distancePointSegment(c, a, b),
      distancePointSegment(d, a, b),
    );
  }
  return best;
}
