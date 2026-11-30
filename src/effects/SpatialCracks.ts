import * as THREE from 'three';

const LIFE = 0.5;
const MAX_QUADS = 160;
const MAX_VERTS = MAX_QUADS * 6;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float a = smoothstep(0.0, 0.45, across) * uOpacity;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor * (0.9 + a), a);
  }
`;

/**
 * Golden "space fracture" lines that rip across the slash. They are drawn in a
 * camera-facing plane because the cut plane itself contains the eye - anything
 * drawn inside it would be seen edge-on and vanish.
 */
export class SpatialCracks {
  private scene: THREE.Scene;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private mesh: THREE.Mesh;
  private positions: Float32Array;
  private uvs: Float32Array;
  private life = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.positions = new Float32Array(MAX_VERTS * 3);
    this.uvs = new Float32Array(MAX_VERTS * 2);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffe2a0) },
        uOpacity: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 26;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  spawn(
    center: THREE.Vector3,
    quaternion: THREE.Quaternion,
    direction: THREE.Vector3,
    size: number,
  ) {
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);

    // Slash axis expressed in the billboard plane.
    let ax = direction.dot(right);
    let ay = direction.dot(up);
    const axisLength = Math.hypot(ax, ay);
    if (axisLength < 0.25) {
      ax = 1;
      ay = 0;
    } else {
      ax /= axisLength;
      ay /= axisLength;
    }
    // Perpendicular to the slash inside the billboard.
    const px = -ay;
    const py = ax;

    let quad = 0;
    let cursor = 0;
    const extend = size * 0.5;
    const cracks = 9;

    const pushVertex = (x: number, y: number, u: number, v: number) => {
      if (quad >= MAX_QUADS) return;
      const world = center.clone().addScaledVector(right, x).addScaledVector(up, y);
      this.positions[cursor * 3] = world.x;
      this.positions[cursor * 3 + 1] = world.y;
      this.positions[cursor * 3 + 2] = world.z;
      this.uvs[cursor * 2] = u;
      this.uvs[cursor * 2 + 1] = v;
      cursor++;
    };

    for (let i = 0; i < cracks; i++) {
      const along = (Math.random() - 0.5) * extend * 1.7;
      const side = (Math.random() - 0.5) * size * 0.1;
      let p0x = ax * along + px * side;
      let p0y = ay * along + py * side;

      let angle = Math.atan2(py, px) + (Math.random() - 0.5) * 1.5;
      let width = size * 0.0032 * (0.7 + Math.random() * 0.9);
      const steps = 2 + Math.floor(Math.random() * 3);

      for (let s = 0; s < steps; s++) {
        angle += (Math.random() - 0.5) * 0.55;
        const length = size * (0.035 + Math.random() * 0.05);
        const p1x = p0x + Math.cos(angle) * length;
        const p1y = p0y + Math.sin(angle) * length;

        const dx = p1x - p0x;
        const dy = p1y - p0y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * width;
        const ny = (dx / len) * width;

        pushVertex(p0x - nx, p0y - ny, 0, 0);
        pushVertex(p0x + nx, p0y + ny, 1, 0);
        pushVertex(p1x + nx, p1y + ny, 1, 1);

        pushVertex(p0x - nx, p0y - ny, 0, 0);
        pushVertex(p1x + nx, p1y + ny, 1, 1);
        pushVertex(p1x - nx, p1y - ny, 0, 1);
        quad++;

        p0x = p1x;
        p0y = p1y;
        width *= 0.72;
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.uv.needsUpdate = true;
    this.geometry.setDrawRange(0, cursor);
    this.material.uniforms.uColor.value.setHex(0xffc46a);
    this.material.uniforms.uOpacity.value = 0.85;
    this.mesh.visible = cursor > 0;
    this.life = LIFE;
  }

  update(dt: number) {
    if (!this.mesh.visible) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.mesh.visible = false;
      return;
    }
    const t = 1 - this.life / LIFE;
    const open = Math.min(1, t / 0.08);
    const flicker = 0.82 + Math.sin(t * 90) * 0.18;
    this.material.uniforms.uOpacity.value = open * Math.pow(1 - t, 1.6) * flicker * 0.85;
  }

  hide() {
    this.life = 0;
    this.mesh.visible = false;
  }

  get visible() {
    return this.mesh.visible;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}
