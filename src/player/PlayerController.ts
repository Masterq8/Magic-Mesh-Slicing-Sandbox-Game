import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from '../core/PhysicsWorld';

const CAPSULE_RADIUS = 0.35;
const CAPSULE_HALF_HEIGHT = 0.55;
const EYE_OFFSET = 0.62;
const WALK_SPEED = 5.2;
const SPRINT_SPEED = 9.0;
const ACCELERATION = 55;
const JUMP_SPEED = 5.6;
const GRAVITY = 22;
const LOOK_SENSITIVITY = 0.0022;

/**
 * First-person controller driven by a Rapier kinematic character controller so
 * the player can never push debris around by walking into it.
 */
export class PlayerController {
  yaw = 0;
  pitch = -0.06;
  /** When false, look input is ignored (cut mode locks the camera pose). */
  lookEnabled = true;
  /** When false, WASD/jump are ignored (used while a cast is in progress). */
  moveEnabled = true;

  private body!: RAPIER.RigidBody;
  private collider!: RAPIER.Collider;
  private controller!: RAPIER.KinematicCharacterController;
  private velocity = new THREE.Vector3();
  private grounded = false;
  private spawn = new THREE.Vector3(0, 1.2, 10);

  private shakeTime = 0;
  private shakeMagnitude = 0;
  private readonly shakeOffset = new THREE.Vector3();

  constructor(
    private physics: PhysicsWorld,
    private camera: THREE.PerspectiveCamera,
  ) {}

  init() {
    const { world } = this.physics;
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        this.spawn.x,
        this.spawn.y,
        this.spawn.z,
      ),
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS),
      this.body,
    );
    this.physics.raycastIgnore.add(this.collider);

    this.controller = world.createCharacterController(0.02);
    this.controller.enableAutostep(0.45, 0.2, true);
    this.controller.enableSnapToGround(0.4);
    this.controller.setApplyImpulsesToDynamicBodies(true);
    this.controller.setCharacterMass(80);
    this.controller.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((35 * Math.PI) / 180);
  }

  get position(): THREE.Vector3 {
    const t = this.body.translation();
    return new THREE.Vector3(t.x, t.y, t.z);
  }

  get eyePosition(): THREE.Vector3 {
    return this.position.add(new THREE.Vector3(0, EYE_OFFSET, 0));
  }

  addLook(deltaX: number, deltaY: number) {
    if (!this.lookEnabled) return;
    this.yaw -= deltaX * LOOK_SENSITIVITY;
    this.pitch -= deltaY * LOOK_SENSITIVITY;
    const limit = Math.PI / 2 - 0.08;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -limit, limit);
  }

  addShake(magnitude: number, duration = 0.28) {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  teleport(x: number, y: number, z: number) {
    this.spawn.set(x, y, z);
    this.body.setTranslation({ x, y, z }, true);
    this.velocity.set(0, 0, 0);
  }

  update(dt: number, input: { forward: number; right: number; sprint: boolean; jump: boolean }) {
    const heading = new THREE.Vector3();
    if (this.moveEnabled) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      // Forward is -Z rotated by yaw.
      heading.x = -sin * input.forward + cos * input.right;
      heading.z = -cos * input.forward - sin * input.right;
      if (heading.lengthSq() > 1) heading.normalize();
    }

    const targetSpeed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
    const targetVelX = heading.x * targetSpeed;
    const targetVelZ = heading.z * targetSpeed;

    const accel = this.grounded ? ACCELERATION : ACCELERATION * 0.35;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVelX, accel / 10, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVelZ, accel / 10, dt);

    if (this.grounded && this.velocity.y < 0) this.velocity.y = -2;
    this.velocity.y -= GRAVITY * dt;

    if (input.jump && this.grounded && this.moveEnabled) {
      this.velocity.y = JUMP_SPEED;
      this.grounded = false;
    }

    const desired = {
      x: this.velocity.x * dt,
      y: this.velocity.y * dt,
      z: this.velocity.z * dt,
    };

    this.controller.computeColliderMovement(this.collider, desired);
    const corrected = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();
    if (this.grounded && this.velocity.y < 0) this.velocity.y = 0;

    const t = this.body.translation();
    this.body.setNextKinematicTranslation({
      x: t.x + corrected.x,
      y: t.y + corrected.y,
      z: t.z + corrected.z,
    });

    // Keep the player above the void if something goes wrong.
    if (t.y < -25) this.teleport(this.spawn.x, this.spawn.y, this.spawn.z);
  }

  /** Applies the last simulated transform to the camera (call after stepping). */
  syncCamera(dt: number) {
    const eye = this.eyePosition;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime > 0 ? this.shakeTime / 0.28 : 0;
      const amp = this.shakeMagnitude * decay * decay;
      this.shakeOffset.set(
        (Math.random() * 2 - 1) * amp,
        (Math.random() * 2 - 1) * amp,
        (Math.random() * 2 - 1) * amp,
      );
      if (this.shakeTime === 0) this.shakeMagnitude = 0;
    } else {
      this.shakeOffset.multiplyScalar(0.82);
    }

    this.camera.position.copy(eye).add(this.shakeOffset);
    this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    this.camera.updateMatrixWorld();
  }
}
