/**
 * Turns 21 hand landmarks into the three cast events the spell layer knows.
 *
 * Pure logic, no MediaPipe and no DOM: the same instance is driven by the live
 * camera loop and by the `injectHandFrame` automation hook, so tests exercise
 * exactly the production thresholds.
 */

/** Normalised landmark as emitted by MediaPipe Hands (0..1 image space). */
export interface HandLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type GestureEvent = 'start' | 'move' | 'end' | 'cancel';

export interface GestureThresholds {
  /** Pinch ratio below which a cast starts. */
  pinchOn: number;
  /** Pinch ratio above which a cast is released. */
  pinchOff: number;
  /** Consecutive frames needed to accept a start/release transition. */
  confirmFrames: number;
  /** How long an open, still palm must be held to abandon the cast (ms). */
  openHoldCancel: number;
  /** Handedness score below which the frame counts as unreliable. */
  minConfidence: number;
  /** How long low confidence may last before the cast is cancelled (ms). */
  lowConfidenceCancel: number;
}

export const DEFAULT_THRESHOLDS: GestureThresholds = {
  pinchOn: 0.34,
  pinchOff: 0.48,
  confirmFrames: 2,
  openHoldCancel: 500,
  minConfidence: 0.6,
  lowConfidenceCancel: 250,
};

const THUMB_TIP = 4;
const INDEX_TIP = 8;
const INDEX_MCP = 5;
const PINKY_MCP = 17;
/** Tip / pip pairs used to tell an open palm from a closed one. */
const FINGER_TIPS = [8, 12, 16, 20];
const FINGER_PIPS = [6, 10, 14, 18];
const THUMB_TIP_PAIR = { tip: 4, mcp: 3 };
const WRIST = 0;

/** Only the centre 65% of the camera image is mapped onto the viewport. */
export const HAND_ACTIVE_REGION = 0.65;

/**
 * Camera image space (mirrored, centre crop) to CSS pixels. Shared by the
 * pointer pipeline and the virtual hand so both agree on where the hand is.
 */
export function mapHandToScreen(
  point: { x: number; y: number },
  viewport = { width: window.innerWidth, height: window.innerHeight },
): { x: number; y: number } {
  const offset = (1 - HAND_ACTIVE_REGION) / 2;
  const u = Math.min(1, Math.max(0, (point.x - offset) / HAND_ACTIVE_REGION));
  const v = Math.min(1, Math.max(0, (point.y - offset) / HAND_ACTIVE_REGION));
  return {
    x: (1 - u) * viewport.width,
    y: v * viewport.height,
  };
}

function distance3(a: HandLandmark, b: HandLandmark) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.hypot(dx, dy, dz);
}

export class GestureStateMachine {
  state: 'idle' | 'pinched' = 'idle';
  readonly thresholds: GestureThresholds;

  private onFrames = 0;
  private offFrames = 0;
  private lowSince = 0;
  private openSince = 0;
  private lastMid: { x: number; y: number } | null = null;

  constructor(thresholds: Partial<GestureThresholds> = {}) {
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...thresholds };
  }

  get isPinching() {
    return this.state === 'pinched';
  }

  /** Thumb tip (#4) to index tip (#8), divided by the palm span (#5 -> #17). */
  static pinchRatioOf(landmarks: HandLandmark[]): number {
    const span = distance3(landmarks[INDEX_MCP], landmarks[PINKY_MCP]);
    if (span < 1e-4) return 1;
    return distance3(landmarks[THUMB_TIP], landmarks[INDEX_TIP]) / span;
  }

  /** Midpoint of the pinching fingertips: the natural spell cursor. */
  static pinchPointOf(landmarks: HandLandmark[]): { x: number; y: number; z: number } {
    const a = landmarks[THUMB_TIP];
    const b = landmarks[INDEX_TIP];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 };
  }

  /** All five fingers extended: the "let go" pose. */
  static isOpenPalm(landmarks: HandLandmark[]): boolean {
    const wrist = landmarks[WRIST];
    let extended = 0;
    for (let i = 0; i < FINGER_TIPS.length; i++) {
      const tip = distance3(landmarks[FINGER_TIPS[i]], wrist);
      const pip = distance3(landmarks[FINGER_PIPS[i]], wrist);
      if (tip > pip * 1.08) extended++;
    }
    if (distance3(landmarks[THUMB_TIP_PAIR.tip], wrist) > distance3(landmarks[THUMB_TIP_PAIR.mcp], wrist) * 1.05) {
      extended++;
    }
    return extended >= 5;
  }

  reset() {
    this.state = 'idle';
    this.onFrames = 0;
    this.offFrames = 0;
    this.lowSince = 0;
    this.openSince = 0;
    this.lastMid = null;
  }

  /**
   * Feeds one frame.
   *
   * @param landmarks  21 landmarks, or null when no hand is in view
   * @param confidence handedness score of the detected hand (0 when absent)
   * @param timestamp  milliseconds, monotonically increasing
   * @returns the event produced by this frame, if any
   */
  update(
    landmarks: HandLandmark[] | null,
    confidence: number,
    timestamp: number,
  ): GestureEvent | null {
    const missing = !landmarks || landmarks.length < 21;

    if (missing || confidence < this.thresholds.minConfidence) {
      this.onFrames = 0;
      this.offFrames = 0;
      this.openSince = 0;
      this.lastMid = null;
      if (this.lowSince === 0) this.lowSince = timestamp;
      // A pinch that outlives the tracker is a dropped cast, not a release:
      // firing `end` here would cut through whatever the hand happened to
      // hover over while the tracking died.
      if (
        this.state === 'pinched' &&
        timestamp - this.lowSince >= this.thresholds.lowConfidenceCancel
      ) {
        this.reset();
        return 'cancel';
      }
      return null;
    }

    this.lowSince = 0;
    const ratio = GestureStateMachine.pinchRatioOf(landmarks);

    if (this.state === 'idle') {
      this.offFrames = 0;
      this.onFrames = ratio < this.thresholds.pinchOn ? this.onFrames + 1 : 0;
      if (this.onFrames >= this.thresholds.confirmFrames) {
        this.onFrames = 0;
        this.openSince = 0;
        this.lastMid = null;
        this.state = 'pinched';
        return 'start';
      }
      return null;
    }

    // ---- pinched ----
    this.onFrames = 0;
    this.offFrames = ratio > this.thresholds.pinchOff ? this.offFrames + 1 : 0;

    if (this.offFrames >= this.thresholds.confirmFrames) {
      this.offFrames = 0;
      this.openSince = 0;
      this.state = 'idle';
      return 'end';
    }

    // "Give up" pose: five fingers spread, hand held still, pinch never quite
    // opens past the release threshold. Without this the cast would hang.
    const point = GestureStateMachine.pinchPointOf(landmarks);
    const previous = this.lastMid;
    this.lastMid = { x: point.x, y: point.y };
    const moved = previous
      ? Math.hypot(point.x - previous.x, point.y - previous.y) > 0.02
      : true;
    const open = ratio > this.thresholds.pinchOn && GestureStateMachine.isOpenPalm(landmarks);

    if (!open || moved) {
      this.openSince = 0;
    } else if (this.openSince === 0) {
      this.openSince = timestamp;
    } else if (timestamp - this.openSince >= this.thresholds.openHoldCancel) {
      this.reset();
      return 'cancel';
    }

    return 'move';
  }
}
