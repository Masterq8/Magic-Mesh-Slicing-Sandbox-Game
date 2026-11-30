import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from '../core/PhysicsWorld';
import type { SceneManager } from '../core/SceneManager';
import { GrassField, type GroundExclusion } from './GrassField';
import { TreeField } from './TreeField';
import { SkyDecor } from './SkyDecor';

const skyVertex = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uHaze;
  uniform vec3 uSun;
  uniform vec3 uSunColor;
  varying vec3 vWorldPosition;
  void main() {
    vec3 dir = normalize(vWorldPosition);
    float h = dir.y;
    vec3 color = mix(uHaze, uBottom, smoothstep(-0.06, 0.3, h));
    color = mix(color, uTop, smoothstep(0.12, 0.78, h));
    // Warm bloom around the sun so the sky has a light source, not just a ramp.
    float sun = pow(max(dot(dir, uSun), 0.0), 26.0);
    color += uSunColor * sun * 0.85;
    gl_FragColor = vec4(color, 1.0);
  }
`;

/**
 * Phase 4 environment: gradient sky with a sun, hazy mountain ring, meadow with
 * thousands of wind-animated instanced grass blades and flowers, low-poly trees,
 * and the physics ground plane.
 */
export class EnvironmentManager {
  private sceneManager: SceneManager;
  private physics: PhysicsWorld;
  private disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  private grass!: GrassField;
  private trees!: TreeField;
  private skyDecor!: SkyDecor;
  private sun!: THREE.DirectionalLight;
  private exclusions: GroundExclusion[] = [];

  constructor(sceneManager: SceneManager, physics: PhysicsWorld) {
    this.sceneManager = sceneManager;
    this.physics = physics;
  }

  build() {
    this.buildSky();
    this.buildLights();
    this.buildGround();

    this.skyDecor = new SkyDecor(this.sceneManager.scene);
    this.grass = new GrassField(this.sceneManager.scene);
    this.trees = new TreeField(this.sceneManager.scene);
    this.grass.setExclusions(this.exclusions);
    this.trees.setExclusions(this.exclusions);
  }

  /** Buildings and hills keep the meadow (and trees) from growing through them. */
  setExclusions(zones: GroundExclusion[]) {
    this.exclusions = zones;
    this.grass.setExclusions(zones);
    this.trees.setExclusions(zones);
  }

  update(dt: number) {
    this.grass.update(dt);
    this.skyDecor.update(dt);
  }

  /** Adaptive quality: thinner meadow for slower GPUs. */
  setGrassDensity(fraction: number) {
    this.grass.setDensity(fraction);
  }

  get grassDensity() {
    return this.grass.densityLevel;
  }

  /** Rebuilds the sun's shadow map at a cheaper resolution. */
  setShadowResolution(size: number) {
    if (!this.sun || this.sun.shadow.mapSize.x === size) return;
    this.sun.shadow.mapSize.set(size, size);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
  }

  private buildSky() {
    const geometry = new THREE.SphereGeometry(300, 40, 24);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(0x2f74c4) },
        uBottom: { value: new THREE.Color(0xa8d6f2) },
        uHaze: { value: new THREE.Color(0xe4f1f8) },
        uSun: { value: new THREE.Vector3(18, 26, 14).normalize() },
        uSunColor: { value: new THREE.Color(0xfff0c4) },
      },
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(geometry, material);
    sky.frustumCulled = false;
    this.sceneManager.scene.add(sky);
    this.disposables.push(geometry, material);
    this.sceneManager.scene.background = null;
  }

  private buildLights() {
    const hemi = new THREE.HemisphereLight(0xd6ebff, 0x53703f, 1.05);
    this.sceneManager.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff3d6, 2.2);
    sun.position.set(18, 26, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 110;
    sun.shadow.camera.left = -34;
    sun.shadow.camera.right = 34;
    sun.shadow.camera.top = 34;
    sun.shadow.camera.bottom = -34;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.sun = sun;
    this.sceneManager.scene.add(sun);
    this.sceneManager.scene.add(sun.target);

    const fill = new THREE.DirectionalLight(0xbcd6ff, 0.32);
    fill.position.set(-14, 10, -18);
    this.sceneManager.scene.add(fill);

    this.sceneManager.scene.add(new THREE.AmbientLight(0xffffff, 0.22));
  }

  private buildGround() {
    const size = 300;
    const geometry = new THREE.PlaneGeometry(size, size, 1, 1);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({
      map: this.createGroundTexture(),
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0,
    });
    const ground = new THREE.Mesh(geometry, material);
    ground.receiveShadow = true;
    ground.position.y = 0;
    this.sceneManager.scene.add(ground);
    this.disposables.push(geometry, material);

    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, -1, 0),
    );
    this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(size / 2, 1, size / 2).setFriction(0.95),
      body,
    );
  }

  /** Tiling meadow texture: mottled greens with a few dry patches. */
  private createGroundTexture() {
    const size = 256;
    const el = document.createElement('canvas');
    el.width = size;
    el.height = size;
    const ctx = el.getContext('2d')!;

    ctx.fillStyle = '#6d9b48';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1400; i++) {
      const radius = 1 + Math.random() * 11;
      const lightness = 34 + Math.random() * 16;
      ctx.fillStyle = `hsla(${88 + Math.random() * 26}, ${38 + Math.random() * 22}%, ${lightness}%, 0.22)`;
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sparse dry/dirt speckles.
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = `hsla(${40 + Math.random() * 14}, 32%, ${44 + Math.random() * 10}%, 0.2)`;
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 1 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(el);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(70, 70);
    texture.anisotropy = 4;
    return texture;
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
    this.disposables.length = 0;
    this.grass?.dispose();
    this.trees?.dispose();
    this.skyDecor?.dispose();
  }
}
