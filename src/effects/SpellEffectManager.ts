import * as THREE from 'three';
import { ParticleSystem } from './ParticleSystem';
import { SpellTrail } from './SpellTrail';
import { MagicCircle } from './MagicCircle';
import { Shockwave } from './Shockwave';
import { SpatialCracks } from './SpatialCracks';
import { VirtualHandVisual } from './VirtualHandVisual';
import { CutPreviewLine, type SurfaceProbe } from './CutPreviewLine';
import type { HandLandmark } from '../input/GestureStateMachine';
import type { ScreenPoint } from '../slicing/CutPlaneSolver';

const TRAIL_DEPTH = 1.8;
const RING_AXIS = new THREE.Vector3(0, 0, 1);

interface PostPulse {
  pulse(strength: number): void;
  setSlash(points: ReadonlyArray<{ x: number; y: number }>, strength: number): void;
  clearSlash(): void;
}

interface RingEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  opacity: number;
  baseQuaternion: THREE.Quaternion;
  spin: number;
}

interface StreakEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  length: number;
  opacity: number;
}

/**
 * All visuals for the cleave spell: charge orb, blade trail, expanding spell
 * ring, slash streak, sparks, dust and the fullscreen flash.
 *
 * Every entry point is a no-op when `enabled` is false so the raw slicing and
 * physics pipeline can be validated without any of it.
 */
export class SpellEffectManager {
  enabled = true;
  readonly particles: ParticleSystem;
  readonly trail: SpellTrail;
  readonly magicCircle: MagicCircle;
  readonly shockwave: Shockwave;
  readonly cracks: SpatialCracks;
  readonly virtualHand: VirtualHandVisual;
  readonly cutPreview: CutPreviewLine;
  /** Set by the app so the preview can follow real surfaces. */
  surfaceProbe: SurfaceProbe | null = null;

  private scene: THREE.Scene;
  private post: PostPulse | null;
  private orb: THREE.Sprite;
  private orbMaterial: THREE.SpriteMaterial;
  private rings: RingEffect[] = [];
  private streaks: StreakEffect[] = [];
  private ringPool: THREE.Mesh[] = [];
  private streakPool: THREE.Mesh[] = [];
  private flashEl: HTMLElement | null;
  private flashLevel = 0;
  private chargeTime = 0;
  private chargeEmitAccumulator = 0;
  private ringGeometry: THREE.RingGeometry;
  private ringMaterials: THREE.MeshBasicMaterial[] = [];
  private streakGeometry: THREE.PlaneGeometry;
  private streakMaterial: THREE.MeshBasicMaterial;
  private streakGlowMaterial: THREE.MeshBasicMaterial;
  private trailEmitAt = 0;

  constructor(scene: THREE.Scene, flashElement: HTMLElement | null, post: PostPulse | null = null) {
    this.scene = scene;
    this.post = post;
    this.flashEl = flashElement;
    this.trail = new SpellTrail(scene);
    this.particles = new ParticleSystem(scene, 1800);
    this.magicCircle = new MagicCircle(scene);
    this.shockwave = new Shockwave(scene);
    this.cracks = new SpatialCracks(scene);
    this.virtualHand = new VirtualHandVisual(scene);
    this.cutPreview = new CutPreviewLine(scene);

    this.ringGeometry = new THREE.RingGeometry(0.93, 1, 96);
    this.streakGeometry = new THREE.PlaneGeometry(1, 1);
    this.streakMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff2c8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.streakGlowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffa93a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const orbTexture = SpellEffectManager.createOrbTexture();
    this.orbMaterial = new THREE.SpriteMaterial({
      map: orbTexture,
      color: 0xfff1c9,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    this.orb = new THREE.Sprite(this.orbMaterial);
    this.orb.scale.set(0.22, 0.22, 0.22);
    this.orb.renderOrder = 30;
    this.orb.visible = false;
    scene.add(this.orb);
  }

  private static createOrbTexture(): THREE.Texture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.25, 'rgba(255,241,201,0.95)');
    gradient.addColorStop(0.55, 'rgba(255,178,64,0.45)');
    gradient.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.orb.visible = false;
    this.trail.setVisible(enabled);
    if (!enabled) {
      this.trail.hide();
      this.post?.clearSlash();
    }
    this.particles.setEnabled(enabled);
    this.magicCircle.setVisible(enabled);
    this.shockwave.setVisible(enabled);
    this.virtualHand.setEnabled(enabled);
    this.cutPreview.setVisible(enabled);
    if (!enabled) this.cracks.hide();
    if (!enabled) {
      for (const ring of this.rings) ring.mesh.visible = false;
      for (const streak of this.streaks) streak.mesh.visible = false;
      this.rings.length = 0;
      this.streaks.length = 0;
      this.flashLevel = 0;
    }
  }

  /** Places the charge orb on the cursor and leaks a few energy motes. */
  updateCharge(screenX: number, screenY: number, camera: THREE.PerspectiveCamera, dt: number) {
    if (!this.enabled) return;
    this.chargeTime += dt;
    const ndcX = (screenX / window.innerWidth) * 2 - 1;
    const ndcY = -(screenY / window.innerHeight) * 2 + 1;
    const dir = new THREE.Vector3(ndcX, ndcY, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    this.orb.position.copy(camera.position).addScaledVector(dir, TRAIL_DEPTH);
    const pulse = 1 + Math.sin(this.chargeTime * 22) * 0.16;
    const charge = THREE.MathUtils.clamp(this.chargeTime * 2.2, 0.55, 1.5);
    const scale = 0.2 * pulse * charge;
    this.orb.scale.set(scale, scale, scale);
    this.orb.visible = true;

    // Gathering energy already bends the space right under the cursor. Once the
    // blade exists the stroke polyline takes over, so only do this while idle.
    if (this.trail.activePoints < 2) {
      this.post?.setSlash(
        [{ x: screenX, y: screenY }],
        0.16 + Math.min(this.chargeTime * 0.25, 0.14),
      );
    }

    // A trickle of golden motes so the charge reads as "energy gathering".
    this.chargeEmitAccumulator += dt;
    if (this.chargeEmitAccumulator >= 0.045) {
      this.chargeEmitAccumulator = 0;
      this.particles.burst(this.orb.position, 1, {
        color: 0xffcf7a,
        speed: 0.55,
        size: 0.032,
        life: 0.5,
        gravity: -0.9,
        drag: 3.4,
        spread: 1.4,
      });
    }
  }

  showCharge() {
    this.chargeTime = 0;
    this.chargeEmitAccumulator = 0;
    this.orb.visible = this.enabled;
  }

  hideCharge() {
    this.orb.visible = false;
    this.chargeEmitAccumulator = 0;
    this.chargeTime = 0;
  }

  /** Draws the blade along the recorded stroke. */
  updateTrail(
    points: ScreenPoint[],
    camera: THREE.PerspectiveCamera,
    speed: number,
    aimDistance = 6,
  ) {
    if (!this.enabled) return;
    // Sit the ribbon just in front of what the blade crosses: a fixed 1.8 m
    // plane cuts through the camera when the player swings at their feet.
    this.trail.setAimDistance(aimDistance);
    this.trail.build(points, camera, speed);
    this.cutPreview.update(points, camera, this.surfaceProbe, this.trail.depth);
    this.spillTrailMotes(speed);
    // Same polyline drives the local space distortion in the post pipeline.
    this.post?.setSlash(points, 0.34 + speed * 0.62);
  }

  /** Golden motes shed from the blade tip while the player drags. */
  private spillTrailMotes(speed: number) {
    const now = performance.now();
    if (now - this.trailEmitAt < 26) return;
    this.trailEmitAt = now;
    if (this.trail.activePoints < 2) return;
    this.particles.burst(this.trail.headPosition, 2, {
      color: 0xffd489,
      speed: 1.2 + speed * 2.4,
      size: 0.045,
      life: 0.3,
      gravity: -1.1,
      drag: 4.2,
      spread: 1.5,
    });
  }

  clearTrail() {
    this.trail.hide();
    this.cutPreview.hide();
    this.post?.clearSlash();
  }

  /**
   * Draws the tracked hand. Kept behind the same `enabled` switch as every
   * other visual, so `G` hides it without disturbing the gesture input.
   */
  updateVirtualHand(
    landmarks: HandLandmark[] | null,
    camera: THREE.PerspectiveCamera,
    dt: number,
    pinchRatio: number,
  ) {
    if (!this.enabled) {
      this.virtualHand.setEnabled(false);
      return;
    }
    this.virtualHand.setEnabled(true);
    this.virtualHand.update(landmarks, camera, dt, pinchRatio);
  }

  /** Full release payload: streak, ring, flash and sparks. */
  castRelease(
    center: THREE.Vector3,
    normal: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    camera: THREE.PerspectiveCamera,
  ) {
    if (!this.enabled) return;

    const distance = center.distanceTo(camera.position);
    const ringSize = THREE.MathUtils.clamp(distance * 0.55, 1.4, 12);

    this.spawnRing(center, camera, ringSize);

    this.spawnStreak(center, normal, direction, Math.max(length, 1.6));

    // The full ceremony: layered rune circle, shockwave and space fractures.
    this.magicCircle.spawn(center, camera.quaternion, ringSize * 1.0);
    this.shockwave.spawn(center, camera.quaternion, ringSize * 1.9);
    this.cracks.spawn(center, camera.quaternion, direction, Math.max(length, 3) * 1.2);
    this.post?.pulse(0.3 + Math.min(length, 10) * 0.03);

    this.particles.burst(center, 46, {
      color: 0xffd489,
      speed: 7.5,
      size: 0.09,
      life: 0.55,
      gravity: 2.5,
      drag: 2.4,
      direction: direction.clone().multiplyScalar(0.5),
      spread: 1.1,
    });
    this.particles.burst(center, 26, {
      color: 0xfff8e6,
      speed: 3.2,
      size: 0.05,
      life: 0.4,
      gravity: -1,
      drag: 3,
      spread: 1,
    });

    this.flash(0.16);
  }

  /** Sparks and dust where the plane actually cut geometry. */
  impactBurst(position: THREE.Vector3, normal: THREE.Vector3, count = 14, dustColor = 0xd9c9a8) {
    if (!this.enabled) return;
    this.particles.burst(position, count, {
      color: 0xffe3a8,
      speed: 5.5,
      size: 0.07,
      life: 0.5,
      gravity: 7,
      drag: 1.4,
      direction: normal.clone().multiplyScalar(0.4),
      spread: 1.2,
    });
    this.particles.burst(position, Math.round(count * 0.6), {
      color: dustColor,
      speed: 1.6,
      size: 0.14,
      life: 0.9,
      gravity: -0.6,
      drag: 2.6,
      spread: 1,
    });
    // Heavier debris chips that fall fast and read as broken material.
    this.particles.burst(position, Math.round(count * 0.35), {
      color: 0xb49a76,
      speed: 3.6,
      size: 0.09,
      life: 1.1,
      gravity: 12,
      drag: 0.9,
      direction: normal.clone().multiplyScalar(0.2),
      spread: 1.4,
    });
  }

  /**
   * A ring lying in the cut plane would be seen edge-on (the plane passes
   * through the camera), so the sigil is billboarded to the viewer like the
   * magic circle in the reference footage.
   */
  private spawnRing(center: THREE.Vector3, camera: THREE.PerspectiveCamera, size: number) {
    this.makeRing(center, camera.quaternion, size, 1, 0xffab3d, 0.26, 0.7, 0.44);
    this.makeRing(center, camera.quaternion, size * 0.66, -1.6, 0xffe4a8, 0.18, 0.85, 0.34);
  }

  private makeRing(
    center: THREE.Vector3,
    baseQuaternion: THREE.Quaternion,
    size: number,
    spin: number,
    color: number,
    opacity: number,
    duration: number,
    startRatio: number,
  ) {
    let mesh = this.ringPool.find((m) => !m.visible);
    if (!mesh) {
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      this.ringMaterials.push(material);
      mesh = new THREE.Mesh(this.ringGeometry, material);
      mesh.renderOrder = 22;
      this.ringPool.push(mesh);
      this.scene.add(mesh);
    }
    (mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    mesh.visible = true;
    mesh.position.copy(center);
    mesh.quaternion.copy(baseQuaternion);
    mesh.scale.setScalar(size * startRatio);

    this.rings.push({
      mesh,
      life: duration,
      maxLife: duration,
      startScale: size * startRatio,
      endScale: size,
      opacity,
      baseQuaternion: baseQuaternion.clone(),
      spin,
    });
  }

  private spawnStreak(
    center: THREE.Vector3,
    normal: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
  ) {
    const buildMesh = (material: THREE.MeshBasicMaterial) => {
      let mesh = this.streakPool.find((m) => !m.visible && m.material === material);
      if (!mesh) {
        mesh = new THREE.Mesh(this.streakGeometry, material);
        mesh.renderOrder = 23;
        this.streakPool.push(mesh);
        this.scene.add(mesh);
      }
      return mesh;
    };

    const x = direction.clone().normalize();
    const z = normal.clone().normalize();
    const y = new THREE.Vector3().crossVectors(z, x).normalize();
    const basis = new THREE.Matrix4().makeBasis(x, y, z);
    const quaternion = new THREE.Quaternion().setFromRotationMatrix(basis);

    const core = buildMesh(this.streakMaterial);
    core.visible = true;
    core.position.copy(center);
    core.quaternion.copy(quaternion);
    core.scale.set(length, 0.32, 1);

    const glow = buildMesh(this.streakGlowMaterial);
    glow.visible = true;
    glow.position.copy(center);
    glow.quaternion.copy(quaternion);
    glow.scale.set(length, 1.1, 1);

    this.streaks.push({ mesh: core, life: 0.26, maxLife: 0.26, length, opacity: 0.95 });
    this.streaks.push({ mesh: glow, life: 0.34, maxLife: 0.34, length, opacity: 0.5 });
  }

  flash(amount: number) {
    if (!this.enabled) return;
    this.flashLevel = Math.max(this.flashLevel, amount);
  }

  update(dt: number) {
    this.trail.update(dt);
    this.particles.update(dt);
    this.magicCircle.update(dt);
    this.shockwave.update(dt);
    this.cracks.update(dt);

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.life -= dt;
      const t = 1 - ring.life / ring.maxLife;
      if (ring.life <= 0) {
        ring.mesh.visible = false;
        this.rings.splice(i, 1);
        continue;
      }
      const scale = THREE.MathUtils.lerp(ring.startScale, ring.endScale, 1 - Math.pow(1 - t, 3));
      ring.mesh.scale.setScalar(scale);
      ring.mesh.quaternion
        .copy(ring.baseQuaternion)
        .multiply(new THREE.Quaternion().setFromAxisAngle(RING_AXIS, ring.spin * t));
      (ring.mesh.material as THREE.MeshBasicMaterial).opacity = ring.opacity * (1 - t) ** 1.5;
    }

    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const streak = this.streaks[i];
      streak.life -= dt;
      const t = 1 - streak.life / streak.maxLife;
      if (streak.life <= 0) {
        streak.mesh.visible = false;
        this.streaks.splice(i, 1);
        continue;
      }
      const material = streak.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = streak.opacity * (1 - t) ** 2;
      streak.mesh.scale.x = streak.length * (0.85 + 0.3 * t);
      streak.mesh.scale.y = streak.mesh.scale.y * (1 + dt * 2.5);
    }

    if (this.flashEl) {
      this.flashLevel = Math.max(0, this.flashLevel - dt * 2.4);
      this.flashEl.style.opacity = String(this.flashLevel);
    }
  }

  reset() {
    this.hideCharge();
    this.clearTrail();
    this.particles.clear();
    this.magicCircle.reset();
    this.shockwave.reset();
    this.cracks.hide();
    for (const ring of this.rings) ring.mesh.visible = false;
    for (const streak of this.streaks) streak.mesh.visible = false;
    this.rings.length = 0;
    this.streaks.length = 0;
    this.flashLevel = 0;
    if (this.flashEl) this.flashEl.style.opacity = '0';
  }

  /**
   * Test hook: every additive-blended mesh that would still draw this frame.
   * With effects disabled the list must be empty, so the acceptance test can
   * prove the "all visuals off" switch really leaves geometry alone.
   */
  visibleEffectObjects() {
    const out: Array<{
      type: string;
      name: string;
      x: number;
      y: number;
      z: number;
      material: string;
      order: number;
      draw: number;
      verts: number;
    }> = [];
    const isVisible = (object: THREE.Object3D) => {
      let node: THREE.Object3D | null = object;
      while (node) {
        if (!node.visible) return false;
        node = node.parent;
      }
      return true;
    };

    this.scene.traverse((object) => {
      if (!isVisible(object)) return;
      const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!material) return;
      const materials = Array.isArray(material) ? material : [material];
      const additive = materials.some(
        (entry) => (entry as THREE.MeshBasicMaterial).blending === THREE.AdditiveBlending,
      );
      if (!additive) return;
      const geometry = (object as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      const index = geometry?.getIndex();
      const positions = geometry?.getAttribute('position');
      out.push({
        type: object.type,
        name: object.name,
        x: +object.position.x.toFixed(2),
        y: +object.position.y.toFixed(2),
        z: +object.position.z.toFixed(2),
        material: materials[0].type,
        order: object.renderOrder,
        draw: geometry?.drawRange.count ?? 0,
        // Total vertices help tell pooled meshes apart.
        verts: positions?.count ?? (index ? index.count : 0),
      });
    });
    return out;
  }
}
