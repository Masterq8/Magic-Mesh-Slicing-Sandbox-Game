import type GUI from 'lil-gui';
import type { Controller } from 'lil-gui';
import type { DebugVisuals } from '../debug/DebugVisuals';
import type { CleaveSpell } from '../spell/CleaveSpell';
import type { SpellEffectManager } from '../effects/SpellEffectManager';
import type { PostProcessing } from '../core/PostProcessing';
import type { AudioManager } from '../audio/AudioManager';

export interface DebugStats {
  fps: number;
  pieces: number;
  bodies: number;
  triangles: number;
  cuts: number;
  drawCalls: number;
  geometries: number;
  materials: number;
}

export interface DebugPanelDeps {
  visuals: DebugVisuals;
  spell: CleaveSpell;
  effects: SpellEffectManager;
  post: PostProcessing;
  audio: AudioManager;
  onReset: () => void;
  onTimeScale: (scale: number) => void;
  onParticleScale: (scale: number) => void;
  onPostFx: (enabled: boolean) => void;
  onAutoQuality: (enabled: boolean) => void;
  /** Phase 8: switch building modules back to all-dynamic. */
  onSupportGraph: (enabled: boolean) => void;
}

/**
 * lil-gui panel. Everything here is diagnostic: overlays, spell tuning, particle
 * budget, post-processing, audio, time scale and live counters.
 */
export class DebugPanel {
  readonly stats: DebugStats = {
    fps: 0,
    pieces: 0,
    bodies: 0,
    triangles: 0,
    cuts: 0,
    drawCalls: 0,
    geometries: 0,
    materials: 0,
  };
  readonly options = {
    showCutPlane: false,
    showTrail: true,
    showRays: false,
    showColliders: false,
    effectsEnabled: true,
    castDistance: 26,
    impactSpeed: 4.2,
    particleScale: 1,
    timeScale: 1,
    postFx: true,
    bloom: 0.12,
    aberration: 0.0011,
    warp: 0.14,
    vignette: 0.28,
    distortion: 1,
    audioEnabled: true,
    volume: 0.6,
    autoQuality: true,
    supportGraph: true,
  };

  private gui: GUI | null = null;
  private visible = false;
  private effectsController?: Controller;
  private postFxController?: Controller;
  private audioController?: Controller;
  private deps: DebugPanelDeps;

  constructor(deps: DebugPanelDeps) {
    this.deps = deps;
    this.options.castDistance = deps.spell.config.castDistance;
    this.options.impactSpeed = deps.spell.config.impactSpeed;
    this.options.bloom = deps.post.settings.bloom;
    this.options.aberration = deps.post.settings.aberration;
    this.options.warp = deps.post.settings.warp;
    this.options.vignette = deps.post.settings.vignette;
    this.options.distortion = deps.post.settings.distortion;
    this.options.audioEnabled = deps.audio.enabled;
    this.options.volume = deps.audio.volume;
  }

  /**
   * The panel is diagnostic, so `lil-gui` is only downloaded the first time the
   * player actually opens it (F). That keeps it out of the boot payload.
   */
  private async ensureGui(): Promise<GUI> {
    if (this.gui) return this.gui;
    const { default: GUI } = await import('lil-gui');
    const deps = this.deps;
    const gui = new GUI({ title: '调试 · Debug' });
    this.gui = gui;
    gui.hide();

    const overlays = gui.addFolder('可视化 Overlays');
    overlays
      .add(this.options, 'showCutPlane')
      .name('显示切割平面')
      .onChange((v: boolean) => {
        deps.visuals.showCutPlane = v;
        deps.visuals.refreshVisibility();
      });
    overlays
      .add(this.options, 'showTrail')
      .name('显示鼠标轨迹')
      .onChange((v: boolean) => deps.effects.trail.setVisible(v));
    overlays
      .add(this.options, 'showRays')
      .name('显示射线')
      .onChange((v: boolean) => {
        deps.visuals.showRays = v;
        deps.visuals.refreshVisibility();
      });
    overlays
      .add(this.options, 'showColliders')
      .name('显示碰撞体')
      .onChange((v: boolean) => {
        deps.visuals.showColliders = v;
        deps.visuals.refreshVisibility();
      });

    const spell = gui.addFolder('斩击 Cleave');
    spell
      .add(this.options, 'castDistance', 3, 80, 1)
      .name('施法距离')
      .onChange((v: number) => (deps.spell.config.castDistance = v));
    spell
      .add(this.options, 'impactSpeed', 0, 16, 0.1)
      .name('斩击冲击力')
      .onChange((v: number) => (deps.spell.config.impactSpeed = v));
    spell
      .add(this.options, 'particleScale', 0, 3, 0.1)
      .name('粒子倍率')
      .onChange((v: number) => deps.onParticleScale(v));

    const fx = gui.addFolder('后处理 Post FX');
    this.postFxController = fx
      .add(this.options, 'postFx')
      .name('后处理')
      .onChange((v: boolean) => deps.onPostFx(v));
    fx.add(this.options, 'bloom', 0, 1, 0.01)
      .name('泛光强度')
      .onChange((v: number) => {
        deps.post.settings.bloom = v;
        deps.post.applySettings();
      });
    fx.add(this.options, 'aberration', 0, 0.006, 0.0002)
      .name('色差')
      .onChange((v: number) => {
        deps.post.settings.aberration = v;
        deps.post.applySettings();
      });
    fx.add(this.options, 'warp', 0, 0.5, 0.01)
      .name('空间扭曲')
      .onChange((v: number) => {
        deps.post.settings.warp = v;
        deps.post.applySettings();
      });
    fx.add(this.options, 'vignette', 0, 0.8, 0.01)
      .name('暗角')
      .onChange((v: number) => {
        deps.post.settings.vignette = v;
        deps.post.applySettings();
      });
    fx.add(this.options, 'distortion', 0, 2.5, 0.05)
      .name('斩击折射')
      .onChange((v: number) => {
        deps.post.settings.distortion = v;
        deps.post.applySettings();
      });

    const audio = gui.addFolder('音效 Audio');
    this.audioController = audio
      .add(this.options, 'audioEnabled')
      .name('音效开关')
      .onChange((v: boolean) => deps.audio.setEnabled(v));
    audio
      .add(this.options, 'volume', 0, 1, 0.05)
      .name('音量')
      .onChange((v: number) => deps.audio.setVolume(v));

    const world = gui.addFolder('世界 World');
    world
      .add(this.options, 'timeScale', 0.05, 1.5, 0.05)
      .name('时间流速')
      .onChange((v: number) => deps.onTimeScale(v));
    this.effectsController = world
      .add(this.options, 'effectsEnabled')
      .name('视觉特效')
      .onChange((v: boolean) => deps.effects.setEnabled(v));
    world
      .add(this.options, 'autoQuality')
      .name('自动画质')
      .onChange((v: boolean) => deps.onAutoQuality(v));
    world
      .add(this.options, 'supportGraph')
      .name('建筑粘接图')
      .onChange((v: boolean) => deps.onSupportGraph(v));
    world.add({ reset: () => deps.onReset() }, 'reset').name('重置场景 (R)');

    const stats = gui.addFolder('性能 Stats');
    stats.add(this.stats, 'fps').name('FPS').listen().disable();
    stats.add(this.stats, 'pieces').name('Mesh 数量').listen().disable();
    stats.add(this.stats, 'bodies').name('刚体数量').listen().disable();
    stats.add(this.stats, 'triangles').name('三角形').listen().disable();
    stats.add(this.stats, 'drawCalls').name('绘制调用').listen().disable();
    stats.add(this.stats, 'geometries').name('几何体').listen().disable();
    stats.add(this.stats, 'materials').name('材质').listen().disable();
    stats.add(this.stats, 'cuts').name('累计切割').listen().disable();
    return gui;
  }

  /** Keeps the panel in sync when the hotkeys are used. */
  setEffectsEnabled(enabled: boolean) {
    this.options.effectsEnabled = enabled;
    this.effectsController?.updateDisplay();
  }

  setPostFxEnabled(enabled: boolean) {
    this.options.postFx = enabled;
    this.postFxController?.updateDisplay();
  }

  setAudioEnabled(enabled: boolean) {
    this.options.audioEnabled = enabled;
    this.audioController?.updateDisplay();
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (!visible) {
      this.gui?.hide();
      return;
    }
    void this.ensureGui().then((gui) => gui.show());
  }

  isVisible() {
    return this.visible;
  }

  toggle() {
    const visible = this.visible;
    this.setVisible(!visible);
  }

  update(measured: DebugStats) {
    Object.assign(this.stats, measured);
  }

  dispose() {
    this.gui?.destroy();
  }
}
