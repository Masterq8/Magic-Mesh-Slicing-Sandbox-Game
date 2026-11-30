import * as THREE from 'three';
import { mapHandToScreen, type HandLandmark } from '../input/GestureStateMachine';

/** How far in front of the camera the skeleton is drawn, in metres. */
const HAND_DEPTH = 2.4;
const POINT_SIZE = 0.055;

/** MediaPipe hand topology; the 21 landmarks indexed 0..20. */
const BONES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

/**
 * Lightweight 21-point skeleton of the tracked hand, drawn as additive motes
 * and connecting filaments in front of the camera.
 *
 * Purely cosmetic: it never feeds the slicer, and `setEnabled(false)` (the `G`
 * key) hides it without touching the gesture input path.
 */
export class VirtualHandVisual {
  readonly group = new THREE.Group();

  private points: THREE.Points;
  private bones: THREE.LineSegments;
  private tip: THREE.Sprite;
  private pointGeometry: THREE.BufferGeometry;
  private boneGeometry: THREE.BufferGeometry;
  private glowTexture: THREE.CanvasTexture;
  private enabled = true;
  private time = 0;

  private readonly jointPositions = new Float32Array(21 * 3);
  private readonly bonePositions = new Float32Array(BONES.length * 2 * 3);
  private readonly world = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.glowTexture = VirtualHandVisual.createGlowTexture();

    this.pointGeometry = new THREE.BufferGeometry();
    this.pointGeometry.setAttribute('position', new THREE.BufferAttribute(this.jointPositions, 3));
    this.points = new THREE.Points(
      this.pointGeometry,
      new THREE.PointsMaterial({
        color: 0xffe3a8,
        size: POINT_SIZE,
        map: this.glowTexture,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }),
    );

    this.boneGeometry = new THREE.BufferGeometry();
    this.boneGeometry.setAttribute('position', new THREE.BufferAttribute(this.bonePositions, 3));
    this.bones = new THREE.LineSegments(
      this.boneGeometry,
      new THREE.LineBasicMaterial({
        color: 0xffc46b,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    this.tip = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xfff0cd,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.tip.scale.setScalar(0.18);

    this.points.frustumCulled = false;
    this.bones.frustumCulled = false;
    this.points.renderOrder = 18;
    this.bones.renderOrder = 18;
    this.tip.renderOrder = 19;

    this.group.add(this.points, this.bones, this.tip);
    this.group.visible = false;
    scene.add(this.group);
  }

  private static createGlowTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(255,226,170,0.85)');
    gradient.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) this.group.visible = false;
  }

  get visible() {
    return this.group.visible;
  }

  /**
   * @param landmarks  current hand landmarks, or null when nothing is tracked
   * @param camera     camera the skeleton is anchored to
   * @param dt         seconds since the previous frame
   * @param pinchRatio current thumb-to-index ratio, drives the finger orb
   */
  update(
    landmarks: HandLandmark[] | null,
    camera: THREE.PerspectiveCamera,
    dt: number,
    pinchRatio: number,
  ) {
    this.time += dt;
    if (!this.enabled || !landmarks || landmarks.length < 21) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    const joints = this.jointPositions;
    for (let i = 0; i < 21; i++) {
      const screen = mapHandToScreen(landmarks[i]);
      this.unproject(screen.x, screen.y, camera);
      joints[i * 3] = this.world.x;
      joints[i * 3 + 1] = this.world.y;
      joints[i * 3 + 2] = this.world.z;
    }

    const bones = this.bonePositions;
    for (let i = 0; i < BONES.length; i++) {
      const [a, b] = BONES[i];
      bones[i * 6] = joints[a * 3];
      bones[i * 6 + 1] = joints[a * 3 + 1];
      bones[i * 6 + 2] = joints[a * 3 + 2];
      bones[i * 6 + 3] = joints[b * 3];
      bones[i * 6 + 4] = joints[b * 3 + 1];
      bones[i * 6 + 5] = joints[b * 3 + 2];
    }

    this.pointGeometry.attributes.position.needsUpdate = true;
    this.boneGeometry.attributes.position.needsUpdate = true;

    // Pinching pulls the fingertips together, so the orb swells as the cast
    // charges; it breathes slightly so a resting hand still reads as alive.
    const charge = THREE.MathUtils.clamp(1.55 - pinchRatio, 0.15, 1.2);
    const pulse = 1 + Math.sin(this.time * 9) * 0.06;
    this.tip.position.set(
      (joints[4 * 3] + joints[8 * 3]) / 2,
      (joints[4 * 3 + 1] + joints[8 * 3 + 1]) / 2,
      (joints[4 * 3 + 2] + joints[8 * 3 + 2]) / 2,
    );
    this.tip.scale.setScalar(0.12 * charge * pulse + 0.06);
    const material = this.tip.material as THREE.SpriteMaterial;
    material.opacity = 0.55 + charge * 0.35;
  }

  private unproject(screenX: number, screenY: number, camera: THREE.PerspectiveCamera) {
    const ndcX = (screenX / window.innerWidth) * 2 - 1;
    const ndcY = -(screenY / window.innerHeight) * 2 + 1;
    this.world
      .set(ndcX, ndcY, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize()
      .multiplyScalar(HAND_DEPTH)
      .add(camera.position);
  }

  dispose() {
    this.pointGeometry.dispose();
    this.boneGeometry.dispose();
    (this.points.material as THREE.PointsMaterial).dispose();
    (this.bones.material as THREE.LineBasicMaterial).dispose();
    (this.tip.material as THREE.SpriteMaterial).dispose();
    this.glowTexture.dispose();
    this.group.parent?.remove(this.group);
  }
}
