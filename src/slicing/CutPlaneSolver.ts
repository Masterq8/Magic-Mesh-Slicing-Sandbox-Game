import * as THREE from 'three';

export interface ScreenPoint {
  x: number;
  y: number;
  t: number;
}

export interface CutPlaneSolution {
  /** World-space cutting plane, passing through the camera. */
  plane: THREE.Plane;
  /** World-space slash direction (start -> end of the stroke). */
  direction: THREE.Vector3;
  /** Points along the stroke projected into the world at `aimDistance`. */
  worldStart: THREE.Vector3;
  worldEnd: THREE.Vector3;
  worldCenter: THREE.Vector3;
  rayStart: THREE.Ray;
  rayEnd: THREE.Ray;
  /** Screen-space stroke length in pixels. */
  screenLength: number;
}

const _ndc = new THREE.Vector2();

function screenToRay(camera: THREE.PerspectiveCamera, x: number, y: number, out: THREE.Ray) {
  const rect = { width: window.innerWidth, height: window.innerHeight };
  _ndc.set((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
  out.origin.copy(camera.position);
  out.direction.set(_ndc.x, _ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
}

/**
 * Converts a 2D stroke into a 3D cutting plane.
 *
 * The stroke is reduced to its principal axis (2D PCA) so jitter does not
 * influence the result, then the two extreme screen points are back-projected.
 * Both rays share the camera origin, so the plane through them is exactly the
 * eye plane spanned by the stroke: a horizontal stroke yields a horizontal cut,
 * a diagonal stroke yields a diagonal cut.
 */
export class CutPlaneSolver {
  /** Minimum stroke length in pixels for a valid cast. */
  minStrokeLength = 55;

  solve(
    camera: THREE.PerspectiveCamera,
    points: ScreenPoint[],
    aimDistance: number,
  ): CutPlaneSolution | null {
    if (points.length < 2) return null;

    let first = points[0];
    let last = points[points.length - 1];

    // Principal axis of the stroke in screen space.
    const mean = { x: 0, y: 0 };
    for (const p of points) {
      mean.x += p.x;
      mean.y += p.y;
    }
    mean.x /= points.length;
    mean.y /= points.length;

    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (const p of points) {
      const dx = p.x - mean.x;
      const dy = p.y - mean.y;
      sxx += dx * dx;
      sxy += dx * dy;
      syy += dy * dy;
    }
    const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const axis = new THREE.Vector2(Math.cos(theta), Math.sin(theta));

    let minT = Infinity;
    let maxT = -Infinity;
    for (const p of points) {
      const projection = (p.x - mean.x) * axis.x + (p.y - mean.y) * axis.y;
      minT = Math.min(minT, projection);
      maxT = Math.max(maxT, projection);
    }
    if (maxT - minT < this.minStrokeLength) return null;

    const a = new THREE.Vector2(mean.x + axis.x * minT, mean.y + axis.y * minT);
    const b = new THREE.Vector2(mean.x + axis.x * maxT, mean.y + axis.y * maxT);

    // Keep the recorded direction consistent with how the user drew the stroke.
    const drawn = new THREE.Vector2(last.x - first.x, last.y - first.y);
    const aligned = drawn.x * (b.x - a.x) + drawn.y * (b.y - a.y) > 0;
    const p0 = aligned ? a : b;
    const p1 = aligned ? b : a;

    const rayStart = new THREE.Ray();
    const rayEnd = new THREE.Ray();
    screenToRay(camera, p0.x, p0.y, rayStart);
    screenToRay(camera, p1.x, p1.y, rayEnd);

    const cross = new THREE.Vector3().crossVectors(rayStart.direction, rayEnd.direction);
    if (cross.lengthSq() < 1e-10) return null;
    cross.normalize();

    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(cross, camera.position);
    // Point the normal towards the viewer for stable visualisation.
    const viewDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    if (plane.normal.dot(viewDir) < 0) plane.negate();

    const distance = THREE.MathUtils.clamp(aimDistance, 0.5, 400);
    const worldStart = rayStart.at(distance, new THREE.Vector3());
    const worldEnd = rayEnd.at(distance, new THREE.Vector3());
    const direction = worldEnd.clone().sub(worldStart);
    if (direction.lengthSq() < 1e-8) return null;
    direction.normalize();

    return {
      plane,
      direction,
      worldStart,
      worldEnd,
      worldCenter: worldStart.clone().add(worldEnd).multiplyScalar(0.5),
      rayStart,
      rayEnd,
      screenLength: maxT - minT,
    };
  }
}
