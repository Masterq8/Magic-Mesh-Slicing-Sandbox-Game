import * as THREE from 'three';
import type { PhysicsWorld } from '../core/PhysicsWorld';
import type { CutPlaneSolution } from '../slicing/CutPlaneSolver';

const planeFragment = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vec2 grid = abs(fract(vUv * 12.0) - 0.5);
    float line = smoothstep(0.46, 0.5, max(grid.x, grid.y));
    float alpha = 0.055 + line * 0.28;
    gl_FragColor = vec4(vec3(0.35, 0.95, 1.0), alpha);
  }
`;

const planeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Optional overlays used to verify that the visual cut matches the geometric
 * cut: the exact cutting plane, the two projection rays and every physics
 * collider in the world.
 */
export class DebugVisuals {
  showCutPlane = false;
  showRays = false;
  showColliders = false;

  private planeMesh: THREE.Mesh;
  private planeOutline: THREE.LineSegments;
  private rayLines: THREE.LineSegments;
  private colliderLines: THREE.LineSegments;
  private colliderGeometry = new THREE.BufferGeometry();
  private hasPlane = false;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    const material = new THREE.ShaderMaterial({
      vertexShader: planeVertex,
      fragmentShader: planeFragment,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.planeMesh = new THREE.Mesh(geometry, material);
    this.planeMesh.renderOrder = 12;
    this.planeMesh.visible = false;
    scene.add(this.planeMesh);

    this.planeOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)),
      new THREE.LineBasicMaterial({ color: 0x66e6ff, transparent: true, opacity: 0.8 }),
    );
    this.planeOutline.visible = false;
    scene.add(this.planeOutline);

    const rayGeometry = new THREE.BufferGeometry();
    rayGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    this.rayLines = new THREE.LineSegments(
      rayGeometry,
      new THREE.LineBasicMaterial({ color: 0xffc95c, transparent: true, opacity: 0.9 }),
    );
    this.rayLines.visible = false;
    scene.add(this.rayLines);

    this.colliderLines = new THREE.LineSegments(
      this.colliderGeometry,
      new THREE.LineBasicMaterial({ color: 0x4cffa8, transparent: true, opacity: 0.55 }),
    );
    this.colliderLines.visible = false;
    this.colliderLines.frustumCulled = false;
    scene.add(this.colliderLines);
  }

  setCutPlane(solution: CutPlaneSolution | null, size = 14) {
    this.hasPlane = !!solution;
    if (!solution) {
      this.planeMesh.visible = false;
      this.planeOutline.visible = false;
      return;
    }
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      solution.plane.normal,
    );
    for (const obj of [this.planeMesh, this.planeOutline]) {
      obj.position.copy(solution.worldCenter);
      obj.quaternion.copy(quaternion);
      obj.scale.set(size, size, 1);
      obj.visible = this.showCutPlane;
    }
  }

  setRays(solution: CutPlaneSolution | null, distance: number) {
    if (!solution) {
      this.rayLines.visible = false;
      return;
    }
    const positions = this.rayLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a = solution.rayStart.origin;
    const b = solution.rayStart.at(distance, new THREE.Vector3());
    const c = solution.rayEnd.origin;
    const d = solution.rayEnd.at(distance, new THREE.Vector3());
    positions.setXYZ(0, a.x, a.y, a.z);
    positions.setXYZ(1, b.x, b.y, b.z);
    positions.setXYZ(2, c.x, c.y, c.z);
    positions.setXYZ(3, d.x, d.y, d.z);
    positions.needsUpdate = true;
    this.rayLines.visible = this.showRays;
  }

  updateColliders(physics: PhysicsWorld) {
    if (!this.showColliders) {
      this.colliderLines.visible = false;
      return;
    }
    const geometry = physics.buildDebugGeometry();
    if (geometry) {
      this.colliderLines.geometry.dispose();
      this.colliderLines.geometry = geometry;
      this.colliderGeometry = geometry;
      this.colliderLines.visible = true;
    } else {
      this.colliderLines.visible = false;
    }
  }

  refreshVisibility() {
    this.planeMesh.visible = this.showCutPlane && this.hasPlane;
    this.planeOutline.visible = this.showCutPlane && this.hasPlane;
    this.rayLines.visible = this.showRays;
    this.colliderLines.visible = this.showColliders;
  }
}
