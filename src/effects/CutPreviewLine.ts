import * as THREE from 'three';
import type { ScreenPoint } from '../slicing/CutPlaneSolver';

const MAX_POINTS = 48;

export type SurfaceProbe = (
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDistance: number,
) => number | null;

/**
 * Faint guide line where the blade will land while the player is drawing.
 *
 * It ray-casts the stroke onto real surfaces, so it never sits in mid air in
 * front of the object the player is aiming at. Purely advisory: it writes no
 * physics and the slicer never reads it.
 */
export class CutPreviewLine {
  readonly line: THREE.Line;

  private positions = new Float32Array(MAX_POINTS * 3);
  private geometry = new THREE.BufferGeometry();
  private material: THREE.LineBasicMaterial;
  private enabled = true;
  private ray = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setDrawRange(0, 0);
    this.material = new THREE.LineBasicMaterial({
      color: 0xffe6b0,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    this.line = new THREE.Line(this.geometry, this.material);
    this.line.frustumCulled = false;
    this.line.renderOrder = 16;
    this.line.visible = false;
    scene.add(this.line);
  }

  setVisible(visible: boolean) {
    this.enabled = visible;
    if (!visible) this.hide();
  }

  hide() {
    this.line.visible = false;
    this.geometry.setDrawRange(0, 0);
  }

  /**
   * @param points  screen-space stroke
   * @param depth   fallback depth when the ray misses everything
   */
  update(
    points: ScreenPoint[],
    camera: THREE.PerspectiveCamera,
    probe: SurfaceProbe | null,
    depth: number,
  ) {
    if (!this.enabled || points.length < 2) {
      this.hide();
      return;
    }

    const stride = Math.max(1, Math.ceil(points.length / MAX_POINTS));
    let count = 0;
    for (let i = 0; i < points.length && count < MAX_POINTS; i += stride) {
      const screen = points[i];
      const ndcX = (screen.x / window.innerWidth) * 2 - 1;
      const ndcY = -(screen.y / window.innerHeight) * 2 + 1;
      this.ray
        .set(ndcX, ndcY, 0.5)
        .unproject(camera)
        .sub(camera.position)
        .normalize();

      const hit = probe ? probe(camera.position, this.ray, 80) : null;
      const distance = hit ?? depth;
      const world = camera.position.clone().addScaledVector(this.ray, distance);

      this.positions[count * 3] = world.x;
      this.positions[count * 3 + 1] = world.y;
      this.positions[count * 3 + 2] = world.z;
      count++;
    }

    if (count < 2) {
      this.hide();
      return;
    }
    this.geometry.setDrawRange(0, count);
    this.geometry.attributes.position.needsUpdate = true;
    this.line.visible = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.line.parent?.remove(this.line);
  }
}
