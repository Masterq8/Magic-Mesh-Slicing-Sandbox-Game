/**
 * Unified input contract for spell casting.
 *
 * `MouseInputProvider` implements this today. A future
 * `HandGestureInputProvider` (MediaPipe) only has to emit the same four
 * events, without touching spells, slicing or physics.
 */
export interface PointerSample {
  /** Screen-space X in CSS pixels. */
  x: number;
  /** Screen-space Y in CSS pixels. */
  y: number;
  /** High-resolution timestamp in milliseconds. */
  t: number;
}

export interface CastInputProvider {
  onCastStart?: (sample: PointerSample) => void;
  onCastMove?: (sample: PointerSample) => void;
  onCastEnd?: (sample: PointerSample) => void;
  onCastCancel?: () => void;

  /** Enables/disables emission without tearing down listeners. */
  setEnabled(enabled: boolean): void;
  dispose(): void;
}
