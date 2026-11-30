import * as THREE from 'three';
import type { ScreenPoint } from '../slicing/CutPlaneSolver';

const MAX_POINTS = 320;
const SUBDIVISIONS = 5;

const vertexShader = /* glsl */ `
  attribute float aSpeed;
  varying float vAcross;
  varying float vAlong;
  varying float vSpeed;
  void main() {
    vAcross = uv.x;
    vAlong = uv.y;
    vSpeed = aSpeed;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uGlowColor;
  uniform vec3 uEdgeColor;
  uniform float uIntensity;
  uniform float uTime;
  varying float vAcross;
  varying float vAlong;
  varying float vSpeed;

  void main() {
    float d = abs(vAcross * 2.0 - 1.0);
    float s = max(1.0 - d, 0.0);

    // Energy ridges travelling from the tail toward the blade tip.
    float flow = sin(vAlong * 30.0 - uTime * 15.0);
    float ridge = smoothstep(0.45, 1.0, flow);

    float glow = pow(s, 0.85) * (0.65 + ridge * 0.45 + vSpeed * 0.45);
    float core = pow(s, 4.5) * (0.75 + ridge * 0.5);
    // Violet fringe living on the outer half of the blade.
    float rim = smoothstep(0.25, 1.0, d) * pow(s, 0.65);

    float head = smoothstep(0.74, 1.0, vAlong);
    float tail = smoothstep(0.0, 0.42, vAlong);

    vec3 color =
      uGlowColor * glow * 1.15 +
      uCoreColor * core * 0.95 +
      uEdgeColor * rim * (0.65 + vSpeed * 0.7);
    color += uCoreColor * head * (0.15 + vSpeed * 0.3);

    float alpha = clamp(
      (glow * 0.62 + core * 1.0 + rim * 0.3) * tail * uIntensity,
      0.0,
      1.0
    );
    gl_FragColor = vec4(color, alpha);
  }
`;

/**
 * Screen-space magic blade: the stroke points are smoothed with a Catmull-Rom
 * spline, projected to a fixed depth in front of the camera and extruded into
 * a camera-facing ribbon.
 *
 * Width and brightness follow the local pointer speed (slow = thin and calm,
 * fast = thick and hot), an animated ridge pattern flows toward the tip, and a
 * crescent sprite sits on the leading edge so the stroke reads as a blade.
 */
export class SpellTrail {
  readonly mesh: THREE.Mesh;
  depth = 1.8;
  intensity = 1;
  widthScale = 1;
  /** World-space position of the blade tip after the last build. */
  readonly headPosition = new THREE.Vector3();
  activePoints = 0;

  /**
   * Places the ribbon just in front of whatever the blade is crossing.
   * A fixed plane would slice through the near clip plane when the player
   * swings at their feet, so the depth follows the aimed geometry.
   */
  setAimDistance(aimDistance: number) {
    this.depth = THREE.MathUtils.clamp(aimDistance * 0.85, 0.9, 14);
  }

  private geometry: THREE.BufferGeometry;
  private positions: Float32Array;
  private uvs: Float32Array;
  private speeds: Float32Array;
  private indices: Uint16Array;
  private material: THREE.ShaderMaterial;
  private indexCount = 0;

  private tip: THREE.Sprite;
  private tipMaterial: THREE.SpriteMaterial;
  private tipTexture: THREE.CanvasTexture;

  private smoothed: THREE.Vector2[] = [];
  private worldPoints: THREE.Vector3[] = [];
  private time = 0;

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(MAX_POINTS * 2 * 3);
    this.uvs = new Float32Array(MAX_POINTS * 2 * 2);
    this.speeds = new Float32Array(MAX_POINTS * 2);
    this.indices = new Uint16Array((MAX_POINTS - 1) * 6);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
    this.geometry.setAttribute('aSpeed', new THREE.BufferAttribute(this.speeds, 1));
    this.geometry.setIndex(new THREE.BufferAttribute(this.indices, 1));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uCoreColor: { value: new THREE.Color(0xfff2d2) },
        uGlowColor: { value: new THREE.Color(0xffa62e) },
        uEdgeColor: { value: new THREE.Color(0x9a6bff) },
        uIntensity: { value: 1 },
        uTime: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    scene.add(this.mesh);

    this.tipTexture = SpellTrail.createCrescentTexture();
    this.tipMaterial = new THREE.SpriteMaterial({
      map: this.tipTexture,
      color: 0xffe9bd,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    this.tip = new THREE.Sprite(this.tipMaterial);
    this.tip.renderOrder = 21;
    this.tip.visible = false;
    scene.add(this.tip);

    this.hide();
  }

  /** A bright arc that reads as the leading crescent edge of the blade. */
  private static createCrescentTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const radius = size * 0.29;

    ctx.lineCap = 'round';

    // Wide golden halo behind the edge.
    ctx.strokeStyle = 'rgba(255,186,86,0.9)';
    ctx.shadowColor = 'rgba(255,170,60,0.95)';
    ctx.shadowBlur = 46;
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -0.95, 0.95);
    ctx.stroke();

    // White-hot inner core of the arc.
    ctx.strokeStyle = 'rgba(255,250,236,1)';
    ctx.shadowColor = 'rgba(255,244,210,1)';
    ctx.shadowBlur = 20;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -0.85, 0.85);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  setVisible(visible: boolean) {
    this.mesh.visible = visible;
    if (!visible) this.tip.visible = false;
  }

  hide() {
    this.indexCount = 0;
    this.activePoints = 0;
    this.mesh.visible = false;
    this.tip.visible = false;
    this.geometry.setDrawRange(0, 0);
  }

  /** Advances the flowing energy ridges along the blade. */
  update(dt: number) {
    this.time += dt;
    this.material.uniforms.uTime.value = this.time;
  }

  /** Rebuilds the ribbon from the raw stroke samples. */
  build(points: ScreenPoint[], camera: THREE.PerspectiveCamera, speed: number) {
    if (points.length < 2) return this.hide();

    this.smooth(points);
    const n = Math.min(this.smoothed.length, MAX_POINTS);
    if (n < 2) return this.hide();

    const viewDir = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const world = new THREE.Vector3();

    this.worldPoints.length = 0;
    for (let i = 0; i < n; i++) {
      const p = this.smoothed[i];
      const ndcX = (p.x / window.innerWidth) * 2 - 1;
      const ndcY = -(p.y / window.innerHeight) * 2 + 1;
      world.set(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
      this.worldPoints.push(world.clone().multiplyScalar(this.depth).add(camera.position));
    }

    const halfWidth = this.depth * 0.075 * this.widthScale;
    const posArr = this.positions;
    const uvArr = this.uvs;
    const speedArr = this.speeds;

    for (let i = 0; i < n; i++) {
      const current = this.worldPoints[i];
      const prev = this.worldPoints[Math.max(0, i - 1)];
      const next = this.worldPoints[Math.min(n - 1, i + 1)];
      tangent.copy(next).sub(prev);
      if (tangent.lengthSq() < 1e-10) tangent.set(1, 0, 0);
      viewDir.copy(current).sub(camera.position).normalize();
      side.crossVectors(tangent, viewDir).normalize();

      // Local pointer speed measured on the smoothed screen polyline: slow
      // strokes stay thin and calm, fast flicks fatten and heat up.
      const prevScreen = this.smoothed[Math.max(0, i - 1)];
      const step = Math.hypot(
        this.smoothed[i].x - prevScreen.x,
        this.smoothed[i].y - prevScreen.y,
      );
      const localSpeed = THREE.MathUtils.clamp(step / 14, 0, 1);

      // Taper: thin at the tail, thick at the head.
      const along = n === 1 ? 1 : i / (n - 1);
      const taper = 0.35 + 0.65 * Math.pow(along, 0.55);
      const w = halfWidth * taper * (0.82 + localSpeed * 0.5);

      const o = i * 6;
      posArr[o] = current.x + side.x * w;
      posArr[o + 1] = current.y + side.y * w;
      posArr[o + 2] = current.z + side.z * w;
      posArr[o + 3] = current.x - side.x * w;
      posArr[o + 4] = current.y - side.y * w;
      posArr[o + 5] = current.z - side.z * w;

      const u = i * 4;
      uvArr[u] = 0;
      uvArr[u + 1] = along;
      uvArr[u + 2] = 1;
      uvArr[u + 3] = along;

      speedArr[i * 2] = localSpeed;
      speedArr[i * 2 + 1] = localSpeed;

      if (i < n - 1) {
        const base = i * 2;
        const idx = i * 6;
        this.indices[idx] = base;
        this.indices[idx + 1] = base + 1;
        this.indices[idx + 2] = base + 2;
        this.indices[idx + 3] = base + 1;
        this.indices[idx + 4] = base + 3;
        this.indices[idx + 5] = base + 2;
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.uv.needsUpdate = true;
    this.geometry.attributes.aSpeed.needsUpdate = true;
    this.geometry.index!.needsUpdate = true;
    this.indexCount = (n - 1) * 6;
    this.activePoints = n;
    this.geometry.setDrawRange(0, this.indexCount);

    const heat = THREE.MathUtils.clamp(0.75 + speed * 0.5, 0.75, 1.35) * this.intensity;
    this.material.uniforms.uIntensity.value = heat;
    this.mesh.visible = true;

    this.updateTip(n, speed);
  }

  /** Crescent blade on the leading edge, rotated to follow the stroke tangent. */
  private updateTip(n: number, speed: number) {
    const head = this.worldPoints[n - 1];
    this.headPosition.copy(head);

    const a = this.smoothed[n - 2];
    const b = this.smoothed[n - 1];
    // Screen-space angle, mapped into the sprite's y-up UV space.
    this.tipMaterial.rotation = -Math.atan2(b.y - a.y, b.x - a.x);

    const scale = this.depth * 0.15 * this.widthScale * (0.8 + speed * 0.55);
    this.tip.scale.set(scale, scale, 1);
    this.tip.position.copy(head);
    this.tip.visible = true;
  }

  /** Catmull-Rom resampling removes the polyline look of raw pointer samples. */
  private smooth(points: ScreenPoint[]) {
    const raw = points.map((p) => new THREE.Vector2(p.x, p.y));
    const out = this.smoothed;
    out.length = 0;
    const maxOut = MAX_POINTS;
    const steps = raw.length > 64 ? 2 : SUBDIVISIONS;

    for (let i = 0; i < raw.length - 1 && out.length < maxOut; i++) {
      const p0 = raw[Math.max(0, i - 1)];
      const p1 = raw[i];
      const p2 = raw[i + 1];
      const p3 = raw[Math.min(raw.length - 1, i + 2)];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        const x =
          0.5 *
          (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
        const y =
          0.5 *
          (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
        out.push(new THREE.Vector2(x, y));
        if (out.length >= maxOut) break;
      }
    }
    out.push(raw[raw.length - 1].clone());
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.parent?.remove(this.mesh);
    this.tipTexture.dispose();
    this.tipMaterial.dispose();
    this.tip.parent?.remove(this.tip);
  }
}
