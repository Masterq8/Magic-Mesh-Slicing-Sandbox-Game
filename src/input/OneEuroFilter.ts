/**
 * 1€ filter (Casiez, Roussel & Vogel, CHI 2012).
 *
 * It is a low-pass whose cutoff frequency rises with the signal's own speed:
 * a hanging hand gets heavy smoothing (no jitter), a fast slash keeps almost
 * no lag. Two scalar instances per axis is all a screen-space pointer needs.
 */
export interface OneEuroOptions {
  /** Cutoff at rest, in Hz. Lower = smoother but laggier. */
  minCutoff?: number;
  /** How much the cutoff follows the speed derivative. Higher = snappier. */
  beta?: number;
  /** Cutoff of the internal derivative filter, in Hz. */
  dCutoff?: number;
}

class LowPass {
  private initialized = false;
  private value = 0;

  get last() {
    return this.value;
  }

  reset() {
    this.initialized = false;
    this.value = 0;
  }

  filter(sample: number, alpha: number) {
    if (!this.initialized) {
      this.initialized = true;
      this.value = sample;
      return sample;
    }
    this.value = alpha * sample + (1 - alpha) * this.value;
    return this.value;
  }
}

/** Fixed-step exponential smoothing coefficient for a cutoff frequency. */
function smoothingFactor(cutoff: number, dt: number) {
  const tau = 1 / (2 * Math.PI * Math.max(cutoff, 1e-4));
  return 1 / (1 + tau / Math.max(dt, 1e-4));
}

export class OneEuroFilter {
  readonly minCutoff: number;
  readonly beta: number;
  readonly dCutoff: number;

  private x = new LowPass();
  private dx = new LowPass();
  private lastRaw = 0;
  private hasLast = false;

  constructor(options: OneEuroOptions = {}) {
    this.minCutoff = options.minCutoff ?? 1.2;
    this.beta = options.beta ?? 0.015;
    this.dCutoff = options.dCutoff ?? 1;
  }

  reset() {
    this.x.reset();
    this.dx.reset();
    this.hasLast = false;
    this.lastRaw = 0;
  }

  /**
   * @param sample    raw value
   * @param dt        seconds since the previous sample
   */
  filter(sample: number, dt: number): number {
    if (!(dt > 0) || !Number.isFinite(sample)) return this.x.last;

    // The derivative is itself filtered so noise does not open the cutoff.
    const rawDerivative = this.hasLast ? (sample - this.lastRaw) / dt : 0;
    this.hasLast = true;
    this.lastRaw = sample;

    const derivative = this.dx.filter(rawDerivative, smoothingFactor(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(derivative);
    return this.x.filter(sample, smoothingFactor(cutoff, dt));
  }
}

export interface Vec2 {
  x: number;
  y: number;
}

/** Two independent 1€ channels sharing the same time step. */
export class OneEuroVec2Filter {
  readonly x: OneEuroFilter;
  readonly y: OneEuroFilter;

  constructor(options: OneEuroOptions = {}) {
    this.x = new OneEuroFilter(options);
    this.y = new OneEuroFilter(options);
  }

  reset() {
    this.x.reset();
    this.y.reset();
  }

  filter(sample: Vec2, dt: number): Vec2 {
    return {
      x: this.x.filter(sample.x, dt),
      y: this.y.filter(sample.y, dt),
    };
  }
}
