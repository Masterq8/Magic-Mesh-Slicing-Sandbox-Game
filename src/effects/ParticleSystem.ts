import * as THREE from 'three';

interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  gravity: number;
  drag: number;
}

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (320.0 / max(-mv.z, 0.1));
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float dist = length(d);
    float alpha = smoothstep(0.5, 0.02, dist);
    if (alpha <= 0.001) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

/**
 * Lightweight additive particle pool used for sparks, dust and debris motes.
 * One draw call, fixed capacity, oldest particles recycled.
 */
export class ParticleSystem {
  readonly points: THREE.Points;
  capacity: number;

  private particles: Particle[] = [];
  private positions: Float32Array;
  private colors: Float32Array;
  private sizes: Float32Array;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private enabled = true;
  private budgetScale = 1;

  constructor(scene: THREE.Scene, capacity = 1600) {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 15;
    scene.add(this.points);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.points.visible = enabled;
  }

  setBudgetScale(scale: number) {
    this.budgetScale = THREE.MathUtils.clamp(scale, 0, 4);
  }

  burst(
    origin: THREE.Vector3,
    count: number,
    options: {
      color?: THREE.ColorRepresentation;
      speed?: number;
      size?: number;
      life?: number;
      spread?: number;
      gravity?: number;
      drag?: number;
      direction?: THREE.Vector3;
    } = {},
  ) {
    if (!this.enabled) return;
    const color = new THREE.Color(options.color ?? 0xffcf7a);
    const speed = options.speed ?? 4;
    const size = options.size ?? 0.06;
    const life = options.life ?? 0.7;
    const spread = options.spread ?? 1;
    const amount = Math.round(count * this.budgetScale);

    for (let i = 0; i < amount; i++) {
      if (this.particles.length >= this.capacity) this.particles.shift();
      const dir = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
      ).normalize();
      if (options.direction) {
        dir.multiplyScalar(spread).add(options.direction).normalize();
      }
      const jitter = new THREE.Vector3(
        (Math.random() * 2 - 1) * 0.25,
        (Math.random() * 2 - 1) * 0.25,
        (Math.random() * 2 - 1) * 0.25,
      );
      this.particles.push({
        position: origin.clone().add(jitter),
        velocity: dir.multiplyScalar(speed * (0.4 + Math.random() * 0.9)),
        life,
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        gravity: options.gravity ?? 6,
        drag: options.drag ?? 1.6,
      });
    }
  }

  /**
   * Low, slow dust left behind by a collapsing structure, fed from the physics
   * contact points. Deliberately faint: it must read as settling powder without
   * ever hiding the pieces that were actually cut.
   */
  collapseDust(origin: THREE.Vector3, energy: number) {
    if (!this.enabled) return;
    const amount = Math.min(3, 1 + Math.round(energy));
    this.burst(origin, amount, {
      color: 0x6f6558,
      speed: 0.55,
      size: 0.26,
      life: 1.6,
      spread: 1.5,
      gravity: -0.35,
      drag: 2.4,
    });
  }

  update(dt: number) {
    if (!this.enabled) {
      this.geometry.setDrawRange(0, 0);
      return;
    }

    const alive: Particle[] = [];
    let writeIndex = 0;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.velocity.y -= p.gravity * dt;
      p.velocity.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.position.addScaledVector(p.velocity, dt);

      const t = p.life / p.maxLife;
      const o = writeIndex * 3;
      this.positions[o] = p.position.x;
      this.positions[o + 1] = p.position.y;
      this.positions[o + 2] = p.position.z;
      this.colors[o] = p.color.r * t;
      this.colors[o + 1] = p.color.g * t;
      this.colors[o + 2] = p.color.b * t;
      this.sizes[writeIndex] = p.size * (0.35 + t * 0.9);
      alive.push(p);
      writeIndex++;
    }

    this.particles = alive;
    this.geometry.setDrawRange(0, writeIndex);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
  }

  clear() {
    this.particles.length = 0;
    this.geometry.setDrawRange(0, 0);
  }

  get count() {
    return this.particles.length;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.points.parent?.remove(this.points);
  }
}
