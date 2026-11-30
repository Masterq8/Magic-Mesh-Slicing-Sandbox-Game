import * as THREE from 'three';

/** Half extents and centre of a module's world-space box. */
export interface SupportNodeInput {
  id: number;
  center: THREE.Vector3;
  half: THREE.Vector3;
}

interface SupportNode extends SupportNodeInput {
  grounded: boolean;
}

/** Distance from the ground plane that still counts as an anchor. */
const GROUND_Y = 0.12;
/** Modules are laid out with a couple of centimetres of mortar gap. */
const TOUCH_GAP = 0.07;
/** Horizontal reach beyond which a side-supported block reads as cantilever. */
const CANTILEVER_REACH = 0.4;

/**
 * Contact graph for modular buildings.
 *
 * Every module is a separate body, so a single cut used to wake the whole
 * structure and it collapsed as one piece. This graph records which modules
 * touch which, finds the components that still reach the ground, and lets the
 * destruction system keep everything else rigid (zero solver cost) until it is
 * actually severed from its anchors.
 */
export class SupportGraph {
  /** Debug switch: false restores the old "everything is dynamic" behaviour. */
  enabled = true;

  private nodes = new Map<number, SupportNode>();
  private links = new Map<number, Set<number>>();
  /**
   * Modules that are already simulated (cut halves and anything released
   * earlier). They still touch their neighbours, but they can no longer carry
   * load: a fixed block sitting on loose debris must fall too.
   */
  private severed = new Set<number>();
  private dirty = true;

  get size() {
    return this.nodes.size;
  }

  clear() {
    this.nodes.clear();
    this.links.clear();
    this.severed.clear();
    this.dirty = true;
  }

  markSevered(id: number) {
    this.severed.add(id);
  }

  isSevered(id: number) {
    return this.severed.has(id);
  }

  add(input: SupportNodeInput) {
    this.nodes.set(input.id, {
      ...input,
      center: input.center.clone(),
      half: input.half.clone(),
      grounded: input.center.y - input.half.y <= GROUND_Y,
    });
    this.dirty = true;
  }

  remove(id: number) {
    if (!this.nodes.delete(id)) return;
    this.severed.delete(id);
    this.links.delete(id);
    for (const neighbours of this.links.values()) neighbours.delete(id);
    this.dirty = true;
  }

  has(id: number) {
    return this.nodes.has(id);
  }

  /**
   * Ids that are no longer held up by the ground: anything disconnected from
   * every anchor, plus blocks hanging sideways off a support by more than
   * `CANTILEVER_REACH`.
   */
  unsupported(): Set<number> {
    const result = new Set<number>();
    if (!this.enabled) return result;
    this.rebuildLinks();

    const reached = this.reachFromGround();

    // Everything the ground can no longer hold has to be simulated.
    for (const id of this.nodes.keys()) {
      if (!reached.has(id)) result.add(id);
    }

    // A block that is still connected but rests on nothing and hangs too far
    // from its nearest anchored neighbour is a cantilever.
    const anchored = new Set<number>();
    for (const id of reached) {
      const node = this.nodes.get(id)!;
      if (node.grounded || this.restsOnSomething(id)) anchored.add(id);
    }
    for (const id of reached) {
      if (anchored.has(id)) continue;
      if (!this.restsOnSomething(id) && this.nearestAnchoredGap(id, anchored) > CANTILEVER_REACH) {
        result.add(id);
      }
    }
    return result;
  }

  /** True when the block has at least one neighbour underneath it. */
  private restsOnSomething(id: number): boolean {
    const node = this.nodes.get(id)!;
    for (const otherId of this.links.get(id) ?? []) {
      const other = this.nodes.get(otherId);
      if (!other) continue;
      if (other.center.y + other.half.y <= node.center.y - node.half.y + 0.13) return true;
    }
    return false;
  }

  private nearestAnchoredGap(id: number, anchored: Set<number>): number {
    const node = this.nodes.get(id)!;
    let best = Infinity;
    for (const otherId of anchored) {
      const other = this.nodes.get(otherId);
      if (!other) continue;
      best = Math.min(best, Math.hypot(other.center.x - node.center.x, other.center.z - node.center.z));
    }
    return best;
  }

  private reachFromGround(): Set<number> {
    const reached = new Set<number>();
    const queue: number[] = [];
    for (const [id, node] of this.nodes) {
      if (!node.grounded) continue;
      reached.add(id);
      queue.push(id);
    }
    while (queue.length > 0) {
      const id = queue.pop()!;
      // Severed modules are still "reached" (they need no further action) but
      // they stop conducting support upwards.
      if (this.severed.has(id)) continue;
      for (const otherId of this.links.get(id) ?? []) {
        if (reached.has(otherId)) continue;
        reached.add(otherId);
        queue.push(otherId);
      }
    }
    return reached;
  }

  private rebuildLinks() {
    if (!this.dirty) return;
    this.dirty = false;
    this.links.clear();
    for (const id of this.nodes.keys()) this.links.set(id, new Set());

    const entries = [...this.nodes.values()];
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        if (!touching(entries[i], entries[j])) continue;
        this.links.get(entries[i].id)!.add(entries[j].id);
        this.links.get(entries[j].id)!.add(entries[i].id);
      }
    }
  }
}

function touching(a: SupportNode, b: SupportNode) {
  const gapX = Math.abs(a.center.x - b.center.x) - (a.half.x + b.half.x);
  const gapY = Math.abs(a.center.y - b.center.y) - (a.half.y + b.half.y);
  const gapZ = Math.abs(a.center.z - b.center.z) - (a.half.z + b.half.z);
  return gapX <= TOUCH_GAP && gapY <= TOUCH_GAP && gapZ <= TOUCH_GAP;
}
