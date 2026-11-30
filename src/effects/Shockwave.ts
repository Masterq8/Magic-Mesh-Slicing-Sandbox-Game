import * as THREE from 'three';

const LIFE = 0.44;
const POOL = 4;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;

    // Thin expanding ring plus a faint halo dragging behind it.
    float ring = exp(-pow((d - uProgress) / 0.12, 2.0));
    float halo = exp(-pow((d - uProgress * 0.86) / 0.34, 2.0)) * 0.16;
    float a = (ring + halo) * uOpacity * 0.55;
    if (a < 0.003) discard;

    gl_FragColor = vec4(uColor * (0.8 + a * 0.9), a);
  }
`;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

interface Wave {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  life: number;
  size: number;
}

/**
 * Fast expanding shockwave ring, billboarded so it always reads as a circle from
 * the player's point of view.
 */
export class Shockwave {
  private scene: THREE.Scene;
  private geometry = new THREE.PlaneGeometry(1, 1);
  private waves: Wave[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawn(position: THREE.Vector3, quaternion: THREE.Quaternion, size: number, color = 0xffd489) {
    const wave = this.acquire();
    wave.mesh.position.copy(position);
    wave.mesh.quaternion.copy(quaternion);
    wave.mesh.scale.setScalar(size);
    wave.mesh.visible = true;
    wave.material.uniforms.uColor.value.setHex(color);
    wave.material.uniforms.uProgress.value = 0.04;
    wave.material.uniforms.uOpacity.value = 1;
    wave.life = LIFE;
    wave.size = size;
  }

  update(dt: number) {
    for (const wave of this.waves) {
      if (wave.life <= 0) continue;
      wave.life -= dt;
      if (wave.life <= 0) {
        wave.mesh.visible = false;
        continue;
      }
      const t = 1 - wave.life / LIFE;
      const eased = 1 - Math.pow(1 - t, 2.4);
      wave.material.uniforms.uProgress.value = 0.05 + eased * 0.98;
      wave.material.uniforms.uOpacity.value = Math.pow(1 - t, 1.4);
    }
  }

  setVisible(visible: boolean) {
    if (!visible) {
      for (const wave of this.waves) {
        wave.life = 0;
        wave.mesh.visible = false;
      }
    }
  }

  reset() {
    this.setVisible(false);
  }

  private acquire(): Wave {
    const free = this.waves.find((wave) => wave.life <= 0);
    if (free) return free;

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffd489) },
        uProgress: { value: 0 },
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
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.visible = false;
    mesh.renderOrder = 25;
    this.scene.add(mesh);

    const wave: Wave = { mesh, material, life: 0, size: 1 };
    this.waves.push(wave);
    if (this.waves.length > POOL) this.waves.shift();
    return wave;
  }

  dispose() {
    for (const wave of this.waves) {
      this.scene.remove(wave.mesh);
      wave.material.dispose();
    }
    this.waves.length = 0;
    this.geometry.dispose();
  }
}
