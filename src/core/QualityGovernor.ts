export type QualityLevel = 0 | 1 | 2;

export interface QualityHooks {
  setGrassDensity: (fraction: number) => void;
  setShadowResolution: (size: number) => void;
  onLevelChange?: (level: QualityLevel, fps: number) => void;
}

interface QualityPreset {
  name: string;
  density: number;
  shadow: number;
}

const PRESETS: QualityPreset[] = [
  { name: '高', density: 1, shadow: 2048 },
  { name: '中', density: 0.6, shadow: 1024 },
  { name: '低', density: 0.35, shadow: 512 },
];

const WINDOW = 2;
const DOWNGRADE_FPS = [47, 34];
const UPGRADE_FPS = 56;

/**
 * Watches the frame rate and trims the two cheapest-to-lose quality knobs:
 * meadow density and shadow resolution. Post-processing and magic effects are
 * never touched here - those switches stay in the user's hands so the
 * "effects off" comparison always means what it says.
 */
export class QualityGovernor {
  enabled = true;
  private level: QualityLevel = 0;
  private accum = 0;
  private frames = 0;
  private goodWindows = 0;
  private cooldownWindows = 0;

  constructor(private hooks: QualityHooks) {}

  get currentLevel(): QualityLevel {
    return this.level;
  }

  get presetName() {
    return PRESETS[this.level].name;
  }

  update(dt: number) {
    if (!this.enabled) return;
    // A tab that was hidden or a long stall must not be read as a slow machine.
    if (dt > 0.5) {
      this.reset();
      return;
    }
    this.accum += dt;
    this.frames++;
    if (this.accum < WINDOW) return;

    const fps = this.frames / this.accum;
    this.accum = 0;
    this.frames = 0;

    if (this.cooldownWindows > 0) {
      this.cooldownWindows--;
      return;
    }

    if (this.level < 2 && fps < DOWNGRADE_FPS[this.level]) {
      this.apply((this.level + 1) as QualityLevel);
      return;
    }
    if (fps >= UPGRADE_FPS) {
      this.goodWindows++;
      // Three calm windows in a row before spending the pixels again.
      if (this.goodWindows >= 3 && this.level > 0) {
        this.apply((this.level - 1) as QualityLevel);
        this.goodWindows = 0;
      }
      return;
    }
    this.goodWindows = 0;
  }

  private apply(level: QualityLevel) {
    this.level = level;
    const preset = PRESETS[level];
    this.hooks.setGrassDensity(preset.density);
    this.hooks.setShadowResolution(preset.shadow);
    this.hooks.onLevelChange?.(level, 0);
    // Give the GPU a couple of windows to settle before judging again.
    this.cooldownWindows = 3;
    this.goodWindows = 0;
  }

  reset() {
    this.accum = 0;
    this.frames = 0;
    this.goodWindows = 0;
    this.cooldownWindows = 0;
  }

  /** Forces a preset; used by the debug panel and the automated tests. */
  setLevel(level: QualityLevel) {
    this.apply(level);
  }
}
