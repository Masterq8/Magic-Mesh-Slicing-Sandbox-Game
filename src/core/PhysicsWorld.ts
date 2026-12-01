import * as RAPIER from '@dimforge/rapier3d';
import * as THREE from 'three';
import type { EntityMaterial } from '../destruction/DestructionSystem';

export { RAPIER };

/**
 * Thin wrapper around the Rapier world: fixed-step simulation, body counting
 * and debug-render buffers for collider visualisation.
 */
export class PhysicsWorld {
  world!: RAPIER.World;
  private accumulator = 0;
  private eventQueue!: RAPIER.EventQueue;
  readonly fixedStep = 1 / 60;
  /** Collision "starts" collected during the last step, for impact audio. */
  readonly collisions: Array<{
    position: THREE.Vector3;
    speed: number;
    material: EntityMaterial;
  }> = [];
  /** Resolves a collider to its surface material, set by the destruction system. */
  materialOf: ((colliderHandle: number) => EntityMaterial | null) | null = null;

  async init() {
    // The wasm module is compiled by `rapierWasm.ts` when the physics package is
    // imported (Vite redirects its glue import), so there is nothing to await
    // here beyond keeping the async signature the boot sequence expects.
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = this.fixedStep;
    // A few extra iterations keep stacked debris from jittering.
    this.world.numSolverIterations = 8;
    this.eventQueue = new RAPIER.EventQueue(true);
  }

  /** Steps the simulation with a fixed timestep accumulator. */
  /** Colliders that scene queries must ignore (e.g. the player capsule). */
  readonly raycastIgnore = new Set<RAPIER.Collider>();

  /** Returns the distance to the first hit, or null. */
  raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number): number | null {
    const ray = new RAPIER.Ray(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: direction.x, y: direction.y, z: direction.z },
    );
    const hit = this.world.castRay(
      ray,
      maxDistance,
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      (collider) => !this.raycastIgnore.has(collider),
    );
    return hit ? hit.timeOfImpact : null;
  }

  step(delta: number, timeScale = 1) {
    const dt = THREE.MathUtils.clamp(delta, 0, 0.1) * timeScale;
    this.accumulator += dt;
    this.collisions.length = 0;
    this.tuneSolver();
    let steps = 0;
    while (this.accumulator >= this.fixedStep && steps < 4) {
      this.world.step(this.eventQueue);
      this.collectCollisions();
      this.accumulator -= this.fixedStep;
      steps++;
    }
    if (steps === 4) this.accumulator = 0;
  }

  /**
   * Solver iterations are cheap while the scene is intact and expensive once
   * hundreds of fragments are in contact, so the budget follows the body count.
   */
  private tuneSolver() {
    const bodies = this.bodyCount;
    const target = bodies > 260 ? 4 : bodies > 160 ? 6 : 8;
    if (this.world.numSolverIterations !== target) this.world.numSolverIterations = target;
  }

  /** Records the loudest contacts so the renderer can turn them into sound. */
  private collectCollisions() {
    this.eventQueue.drainCollisionEvents((handleA, handleB, started) => {
      if (!started || this.collisions.length > 16) return;
      const colliderA = this.world.getCollider(handleA);
      const colliderB = this.world.getCollider(handleB);
      if (!colliderA || !colliderB) return;

      const bodyA = colliderA.parent();
      const bodyB = colliderB.parent();
      const a = bodyA ? bodyA.linvel() : { x: 0, y: 0, z: 0 };
      const b = bodyB ? bodyB.linvel() : { x: 0, y: 0, z: 0 };
      const speed = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (speed < 1.3) return;

      const t = colliderA.translation();
      const material = this.materialOf?.(handleA) ?? this.materialOf?.(handleB) ?? 'stone';
      this.collisions.push({ position: new THREE.Vector3(t.x, t.y, t.z), speed, material });
    });
  }

  get bodyCount() {
    return this.world ? this.world.bodies.len() : 0;
  }

  get colliderCount() {
    return this.world ? this.world.colliders.len() : 0;
  }

  removeBody(body: RAPIER.RigidBody) {
    this.world.removeRigidBody(body);
  }

  /** Builds LineSegments geometry for every collider in the world. */
  buildDebugGeometry(): THREE.BufferGeometry | null {
    const buffers = this.world.debugRender();
    if (!buffers.vertices || buffers.vertices.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(buffers.vertices, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 4));
    return geo;
  }
}
