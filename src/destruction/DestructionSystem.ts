import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from '../core/PhysicsWorld';
import { ResourceManager } from '../core/ResourceManager';
import { MeshSlicer, type CapTint, type SlicePieceData } from '../slicing/MeshSlicer';
import { SupportGraph } from './SupportGraph';

export type RigidBodyKind = THREE.Mesh | THREE.Group;

export type EntityTag = 'prop' | 'building' | 'terrain';

/** Drives the per-material impact sound and debris colour. */
export type EntityMaterial = 'stone' | 'wood' | 'soil';

export interface SliceableEntity {
  id: number;
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  volume: number;
  radius: number;
  surfaceMaterial: THREE.Material;
  capMaterial: THREE.Material;
  tag: EntityTag;
  materialKind: EntityMaterial;
  /** Terrain interior tint, expressed in this mesh's local space. */
  capTint: CapTint | null;
  impactResponse: ImpactResponse | null;
  friction: number;
  sleeping: () => boolean;
}

export interface RegisterOptions {
  surfaceMaterial: THREE.Material;
  capMaterial: THREE.Material;
  /** Volume in units^3, used for piece bookkeeping. */
  volume: number;
  tag?: EntityTag;
  capTint?: CapTint | null;
  /** Asymmetric response to a slash, used to keep terrain bottoms planted. */
  impactResponse?: ImpactResponse | null;
  linearDamping?: number;
  angularDamping?: number;
  /** Collider friction; lower values let severed terrain slabs slide apart. */
  friction?: number;
  /** Set for halves produced by a cut (small ones skip the shadow pass). */
  debris?: boolean;
  /** Impact sound / debris tint family. */
  materialKind?: EntityMaterial;
  /**
   * Start as a fixed body. Defaults to true for building modules: an intact
   * structure should cost the solver nothing until a slash takes part of it.
   */
  fixedBody?: boolean;
}

/**
 * Lets heavy solids behave like a cut hillside: the slab above the cut takes
 * the hit and topples, the base barely moves.
 */
export interface ImpactResponse {
  /** Impulse multiplier for pieces above the cut line. */
  upper: number;
  /** Impulse multiplier for pieces below the cut line. */
  lower: number;
  /** Extra linear/angular damping added to the lower piece. */
  lowerDamping?: number;
  /** Extra upward speed (m/s) added to the upper piece. */
  upperLift?: number;
}

export interface SliceImpact {
  /** Normalised direction the slash travels. */
  direction: THREE.Vector3;
  /** Impulse speed applied to each new piece, m/s. */
  speed: number;
}

let nextEntityId = 1;

/**
 * Turns meshes into sliceable physical entities and replaces them with two
 * independent halves whenever a plane cuts through them.
 */
export class DestructionSystem {
  readonly entities: SliceableEntity[] = [];
  maxPieces = 420;
  /** Total number of successful cuts, exposed in the debug panel. */
  sliceCount = 0;
  /** Fired for every freshly spawned half so factories can re-dress it. */
  onPieceSpawned: ((entity: SliceableEntity, source: SliceableEntity) => void) | null = null;
  /** Cut centres produced by the most recent `sliceWithPlane` call. */
  readonly recentCuts: Array<{ position: THREE.Vector3; tag: EntityTag }> = [];
  /** Contact graph that decides which modules may still be treated as rigid. */
  readonly support = new SupportGraph();
  private colliderMaterials = new Map<number, EntityMaterial>();

  constructor(
    private scene: THREE.Scene,
    private physics: PhysicsWorld,
    private resources: ResourceManager,
  ) {
    // PhysicsWorld reports the material of the heavier contact for impact audio.
    this.physics.materialOf = (handle) => this.colliderMaterials.get(handle) ?? null;
  }

  /** Adds a mesh as a dynamic rigid body and starts tracking it. */
  register(mesh: THREE.Mesh, options: RegisterOptions): SliceableEntity {
    // Tiny debris is not worth a shadow-map draw call; the shadow volume is the
    // single most expensive part of a 300-piece collapse.
    const castsShadow = !options.debris || options.volume >= 0.09;
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    mesh.updateMatrixWorld(true);
    if (!mesh.parent) this.scene.add(mesh);

    const pos = mesh.position;
    const quat = mesh.quaternion;
    const tag = options.tag ?? 'prop';
    // An intact structure is rigid: a fixed body costs the solver nothing, and
    // `reEvaluateSupport` only hands a module back to physics once the slash
    // has severed it from its anchors.
    const fixedBody = options.fixedBody ?? (!options.debris && tag === 'building');
    const bodyDesc = fixedBody ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic();
    bodyDesc.setTranslation(pos.x, pos.y, pos.z).setRotation({
      x: quat.x,
      y: quat.y,
      z: quat.z,
      w: quat.w,
    });
    if (!fixedBody) {
      bodyDesc
        .setLinearDamping(options.linearDamping ?? 0.05)
        .setAngularDamping(options.angularDamping ?? 0.3)
        // Continuous collision only pays off for the big slabs and props; for
        // bricks and chips the per-step travel is far below their own size.
        .setCcdEnabled(options.volume >= 0.4);
    }
    const body = this.physics.world.createRigidBody(bodyDesc);

    const collider = this.createCollider(mesh.geometry, body, options.friction ?? 0.85, options.volume);
    const geometry = mesh.geometry;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();

    const materialKind: EntityMaterial =
      options.materialKind ?? (tag === 'terrain' ? 'soil' : tag === 'prop' ? 'wood' : 'stone');

    const entity: SliceableEntity = {
      id: nextEntityId++,
      mesh,
      body,
      collider,
      volume: options.volume,
      radius: geometry.boundingSphere?.radius ?? 0.5,
      surfaceMaterial: options.surfaceMaterial,
      capMaterial: options.capMaterial,
      tag,
      materialKind,
      capTint: options.capTint ?? null,
      impactResponse: options.impactResponse ?? null,
      friction: options.friction ?? 0.85,
      sleeping: () => body.isSleeping(),
    };
    mesh.userData.entityId = entity.id;
    this.colliderMaterials.set(collider.handle, materialKind);
    if (tag === 'building') {
      this.support.add({ id: entity.id, ...worldBounds(mesh, geometry) });
      if (!fixedBody) this.support.markSevered(entity.id);
    }
    this.entities.push(entity);
    return entity;
  }

  private createCollider(
    geometry: THREE.BufferGeometry,
    body: RAPIER.RigidBody,
    friction: number,
    volume: number,
  ): RAPIER.Collider {
    geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    geometry.boundingBox!.getSize(size);

    let desc: RAPIER.ColliderDesc | null = null;
    if (volume < 0.04) {
      // Chips: a box collider is an order of magnitude cheaper to build and to
      // generate contacts with, and at this size the difference is invisible.
      desc = RAPIER.ColliderDesc.cuboid(
        Math.max(size.x * 0.5, 0.01),
        Math.max(size.y * 0.5, 0.01),
        Math.max(size.z * 0.5, 0.01),
      );
    } else {
      const position = geometry.getAttribute('position') as THREE.BufferAttribute;
      // Large slices (hills) carry >1000 vertices; the hull of every second or
      // third point is visually identical and much cheaper to collide.
      const stride = position.count > 900 ? 3 : position.count > 420 ? 2 : 1;
      const points = new Float32Array(Math.ceil(position.count / stride) * 3);
      for (let i = 0, o = 0; i < position.count; i += stride, o += 3) {
        points[o] = position.getX(i);
        points[o + 1] = position.getY(i);
        points[o + 2] = position.getZ(i);
      }
      desc = RAPIER.ColliderDesc.convexHull(points);
    }

    if (!desc) {
      // Degenerate hull: fall back to the bounding box.
      desc = RAPIER.ColliderDesc.cuboid(
        Math.max(size.x * 0.5, 0.01),
        Math.max(size.y * 0.5, 0.01),
        Math.max(size.z * 0.5, 0.01),
      );
    }
    desc.setFriction(friction).setRestitution(0.02).setDensity(1);
    // Needed for the contact-driven debris audio.
    desc.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    return this.physics.world.createCollider(desc, body);
  }

  /** World-space bounding-sphere test against the plane, then a real cut. */
  sliceWithPlane(
    worldPlane: THREE.Plane,
    impact: SliceImpact,
    range?: { origin: THREE.Vector3; maxDistance: number },
    filter?: (entity: SliceableEntity) => boolean,
  ): number {
    const candidates: SliceableEntity[] = [];
    this.recentCuts.length = 0;
    for (const entity of this.entities) {
      const c = entity.mesh.position;
      const distance = worldPlane.distanceToPoint(c);
      if (Math.abs(distance) > entity.radius * 1.02) continue;
      if (range && c.distanceTo(range.origin) - entity.radius > range.maxDistance) continue;
      if (filter && !filter(entity)) continue;
      candidates.push(entity);
    }

    let cuts = 0;
    for (const entity of candidates) {
      if (this.sliceEntity(entity, worldPlane, impact)) cuts++;
    }
    this.sliceCount += cuts;
    return cuts;
  }

  /** Cuts a single entity. Returns false when the plane misses it. */
  sliceEntity(entity: SliceableEntity, worldPlane: THREE.Plane, impact: SliceImpact): boolean {
    entity.mesh.updateMatrixWorld(true);
    const worldMatrix = entity.mesh.matrixWorld.clone();
    const inverse = worldMatrix.clone().invert();
    const localPlane = worldPlane.clone().applyMatrix4(inverse);

    const result = MeshSlicer.slice(entity.mesh.geometry, localPlane, { capTint: entity.capTint });
    if (!result.positive || !result.negative) {
      result.positive?.geometry.dispose();
      result.negative?.geometry.dispose();
      return false;
    }

    const worldQuaternion = new THREE.Quaternion();
    entity.mesh.getWorldQuaternion(worldQuaternion);
    const sourceCenter = entity.mesh.position.clone();
    const cutCenter = worldPlane.projectPoint(sourceCenter, new THREE.Vector3());
    this.recentCuts.push({ position: cutCenter.clone(), tag: entity.tag });

    this.removeEntity(entity);

    const planeNormal = worldPlane.normal.clone().normalize();
    const slashDir = impact.direction.clone().normalize();
    const impulse = { normal: planeNormal, slashDir, speed: impact.speed };

    this.spawnPiece(result.positive, entity, worldMatrix, worldQuaternion, cutCenter.y, 1, impulse);
    this.spawnPiece(result.negative, entity, worldMatrix, worldQuaternion, cutCenter.y, -1, impulse);

    // Fresh debris must be able to topple whatever it was attached to.
    this.wakeNear(sourceCenter, entity.radius + 3.5);
    this.reEvaluateSupport();
    this.enforcePieceLimit();
    return true;
  }

  /**
   * Hands the modules that lost their path to the ground back to the solver.
   * Everything still anchored stays fixed, so cutting one wall no longer makes
   * the whole building settle.
   */
  reEvaluateSupport() {
    if (!this.support.enabled) return;
    const unsupported = this.support.unsupported();
    if (unsupported.size === 0) return;

    const released: SliceableEntity[] = [];
    for (const entity of this.entities) {
      if (!unsupported.has(entity.id)) continue;
      if (entity.body.bodyType() === RAPIER.RigidBodyType.Dynamic) continue;
      released.push(entity);
    }
    if (released.length === 0) return;

    // A freshly severed block stacks perfectly on the half it was cut from, so
    // a symmetric ring would balance on its own. A small outward impulse on
    // release breaks that knife-edge equilibrium and lets real weight win.
    const centroid = new THREE.Vector3();
    for (const entity of released) centroid.add(entity.mesh.position);
    centroid.divideScalar(released.length);

    for (const entity of released) {
      entity.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      entity.body.wakeUp();
      this.support.markSevered(entity.id);

      const out = entity.mesh.position.clone().sub(centroid);
      out.y = 0;
      if (out.lengthSq() < 1e-6) out.set(0.35, 0, 0.35);
      out.normalize().multiplyScalar(entity.body.mass() * 0.55);
      entity.body.applyImpulse({ x: out.x, y: 0, z: out.z }, true);
    }
  }

  /** Debug switch: `false` restores the old all-dynamic behaviour. */
  setSupportGraphEnabled(enabled: boolean) {
    this.support.enabled = enabled;
    if (enabled) {
      this.reEvaluateSupport();
      return;
    }
    for (const entity of this.entities) {
      if (entity.body.bodyType() === RAPIER.RigidBodyType.Dynamic) continue;
      entity.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      entity.body.wakeUp();
      this.support.markSevered(entity.id);
    }
  }

  private spawnPiece(
    piece: SlicePieceData,
    sourceEntity: SliceableEntity,
    sourceMatrix: THREE.Matrix4,
    worldQuaternion: THREE.Quaternion,
    cutY: number,
    side: 1 | -1,
    impulse: { normal: THREE.Vector3; slashDir: THREE.Vector3; speed: number },
  ) {
    const worldPosition = piece.centroid.clone().applyMatrix4(sourceMatrix);

    const mesh = new THREE.Mesh(piece.geometry, [
      sourceEntity.surfaceMaterial,
      sourceEntity.capMaterial,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.copy(worldPosition);
    mesh.quaternion.copy(worldQuaternion);
    this.scene.add(mesh);

    // The tint describes the source solid, so halves inherit it unchanged.
    const capTint = sourceEntity.capTint;

    const entity = this.register(mesh, {
      surfaceMaterial: sourceEntity.surfaceMaterial,
      capMaterial: sourceEntity.capMaterial,
      volume: piece.volume,
      tag: sourceEntity.tag,
      materialKind: sourceEntity.materialKind,
      capTint,
      impactResponse: sourceEntity.impactResponse,
      friction: sourceEntity.friction,
      debris: true,
      fixedBody: false,
    });

    const response = sourceEntity.impactResponse;
    const isUpper = worldPosition.y >= cutY;
    const scale = response ? (isUpper ? response.upper : response.lower) : 1;

    // Push the halves apart along the plane normal and carry them with the slash.
    const velocity = impulse.slashDir.clone().multiplyScalar(impulse.speed * 0.55);
    velocity.addScaledVector(impulse.normal, side * impulse.speed * 0.5);
    if (response?.upperLift && isUpper) velocity.y += response.upperLift;
    velocity.multiplyScalar(scale);

    const mass = entity.body.mass();
    entity.body.applyImpulse(
      { x: velocity.x * mass, y: velocity.y * mass, z: velocity.z * mass },
      true,
    );
    const spin = 0.12 * mass * scale;
    entity.body.applyTorqueImpulse(
      {
        x: (Math.random() - 0.5) * spin,
        y: (Math.random() - 0.5) * spin,
        z: (Math.random() - 0.5) * spin,
      },
      true,
    );

    // Terrain bases should stay put instead of sliding around.
    if (response?.lowerDamping && !isUpper) {
      entity.body.setLinearDamping(response.lowerDamping);
      entity.body.setAngularDamping(response.lowerDamping);
    }

    this.onPieceSpawned?.(entity, sourceEntity);
    return entity;
  }

  /** Wakes every body near a cut so unsupported structures actually fall. */
  wakeNear(position: THREE.Vector3, radius: number) {
    const limit = radius * radius;
    for (const entity of this.entities) {
      if (!entity.body.isSleeping()) continue;
      if (entity.mesh.position.distanceToSquared(position) <= limit) entity.body.wakeUp();
    }
  }

  removeEntity(entity: SliceableEntity) {
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
    this.scene.remove(entity.mesh);
    // Decorations (grass tufts etc.) are owned by the piece mesh.
    const dispose = entity.mesh.userData.dispose as (() => void) | undefined;
    dispose?.();
    this.resources.releaseGeometry(entity.mesh.geometry);
    if (entity.body) this.physics.world.removeRigidBody(entity.body);
    this.colliderMaterials.delete(entity.collider.handle);
    this.support.remove(entity.id);
  }

  /** Drops the smallest piece once the budget is exceeded. */
  private enforcePieceLimit() {
    while (this.entities.length > this.maxPieces) {
      let smallest: SliceableEntity | null = null;
      for (const entity of this.entities) {
        if (!smallest || entity.volume < smallest.volume) smallest = entity;
      }
      if (!smallest) break;
      this.removeEntity(smallest);
    }
  }

  /** Copies simulated transforms back onto the render meshes. */
  sync() {
    for (const entity of this.entities) {
      const t = entity.body.translation();
      const r = entity.body.rotation();
      entity.mesh.position.set(t.x, t.y, t.z);
      entity.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  clear() {
    for (const entity of [...this.entities]) this.removeEntity(entity);
    this.entities.length = 0;
    this.sliceCount = 0;
    this.support.clear();
    this.colliderMaterials.clear();
  }

  get stats() {
    let triangles = 0;
    for (const entity of this.entities) {
      const position = entity.mesh.geometry.getAttribute('position');
      if (position) triangles += position.count / 3;
    }
    return {
      pieces: this.entities.length,
      triangles: Math.round(triangles),
      sliceCount: this.sliceCount,
    };
  }
}

/** World-space centre and half extents of a mesh's local bounding box. */
function worldBounds(mesh: THREE.Mesh, geometry: THREE.BufferGeometry) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
  const center = box.getCenter(new THREE.Vector3());
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  return { center, half };
}
