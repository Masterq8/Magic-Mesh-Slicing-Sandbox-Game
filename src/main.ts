import './style.css';
import * as THREE from 'three';
import { SceneManager } from './core/SceneManager';
import { PhysicsWorld } from './core/PhysicsWorld';
import { ResourceManager } from './core/ResourceManager';
import { EnvironmentManager } from './environment/EnvironmentManager';
import { PropFactory } from './factories/PropFactory';
import { BuildingFactory } from './factories/BuildingFactory';
import { TerrainFactory } from './factories/TerrainFactory';
import { DestructionSystem } from './destruction/DestructionSystem';
import { PlayerController } from './player/PlayerController';
import { InputManager } from './input/InputManager';
import { MouseInputProvider } from './input/MouseInputProvider';
import { HandGestureInputProvider } from './input/HandGestureInputProvider';
import type { GestureEvent, HandLandmark } from './input/GestureStateMachine';
import { CleaveSpell } from './spell/CleaveSpell';
import { SpellManager } from './spell/SpellManager';
import { SpellEffectManager } from './effects/SpellEffectManager';
import { DebugVisuals } from './debug/DebugVisuals';
import { DebugPanel } from './ui/DebugPanel';
import { HUD } from './ui/HUD';
import { CameraConsentModal } from './ui/CameraConsentModal';
import { PostProcessing } from './core/PostProcessing';
import { AudioManager } from './audio/AudioManager';
import { ProceduralTextures } from './materials/ProceduralTextures';
import { MaterialLibrary } from './materials/MaterialLibrary';
import { QualityGovernor } from './core/QualityGovernor';

interface TestHook {
  ready: boolean;
  version: string;
  stats: () => Record<string, number>;
  castStroke: (points: Array<{ x: number; y: number }>) => {
    cuts: number;
    reason: string;
    pieces: number;
  };
  setMode: (mode: 'look' | 'cut') => void;
  reset: () => void;
  setEffects: (enabled: boolean) => void;
  setPostFx: (enabled: boolean) => void;
  setAudio: (enabled: boolean) => void;
  fx: () => { effects: boolean; postFx: boolean; audio: boolean };
  config: () => Record<string, number>;
  /** Screen-space projection of a world point, for automated stroke targeting. */
  project: (x: number, y: number, z: number) => { x: number; y: number; depth: number };
  entities: () => Array<{
    id: number;
    tag: string;
    center: [number, number, number];
    radius: number;
    volume: number;
    triangles: number;
  }>;
  /** Named anchors for the Phase 2/3 structures (automation target points). */
  landmarks: () => Array<{
    name: string;
    kind: string;
    center: [number, number, number];
    radius: number;
  }>;
  camera: () => { position: [number, number, number]; yaw: number; pitch: number };
  lookAt: (x: number, y: number, z: number) => void;
  teleport: (x: number, y: number, z: number) => void;
  /** Resource counters used by the reset leak regression test. */
  memory: () => {
    entities: number;
    bodies: number;
    colliders: number;
    geometries: number;
    materials: number;
    textures: number;
    heap: number;
  };
  quality: () => { level: number; name: string; grass: number; auto: boolean };
  setQualityAuto: (enabled: boolean) => void;
  applyQuality: (level: 0 | 1 | 2) => void;
  /** Additive-blended meshes that would still draw; must be empty with effects off. */
  fxObjects: () => Array<{
    type: string;
    name: string;
    x: number;
    y: number;
    z: number;
    material: string;
    order: number;
    draw: number;
    verts: number;
  }>;
  /** Grabs the current frame as a PNG data URL (read from inside the render loop). */
  capture: () => Promise<string>;
  /** Phase 6 blade state: trail geometry + stroke-local space distortion. */
  warp: () => {
    strength: number;
    points: number;
    trail: number;
    trailVisible: boolean;
    enabled: boolean;
  };
  /** Forces the slash-distortion multiplier (0 disables the refraction). */
  setDistortion: (value: number) => void;
  /** Phase 7: which cast input source is driving the spell right now. */
  input: () => { active: 'mouse' | 'hand'; cameraReady: boolean };
  /** Phase 7: pushes a synthetic hand frame through the real gesture pipeline. */
  injectHandFrame: (
    landmarks: HandLandmark[],
    timestamp: number,
  ) => { event: GestureEvent | null; cuts: number; active: 'mouse' | 'hand' };
  /** Phase 8: simulated time scale and whether the hit-stop is holding. */
  timeScale: () => { timeScale: number; hitStop: boolean };
  /** Phase 8: debug switch back to the old all-dynamic buildings. */
  setSupportGraph: (enabled: boolean) => void;
  /** Phase 8: anchor-node count of the building support graph. */
  support: () => { enabled: boolean; nodes: number };
  /** Phase 9: batched multi-draw rendering state. */
  batching: () => { enabled: boolean; batches: number; instances: number; compactions: number };
  /** Phase 9: A/B switch between batched and per-piece rendering. */
  setBatching: (enabled: boolean) => void;
}

class MagicSandbox {
  private sceneManager: SceneManager;
  private physics = new PhysicsWorld();
  private resources = new ResourceManager();
  private hud = new HUD();

  private destruction!: DestructionSystem;
  private environment!: EnvironmentManager;
  private props!: PropFactory;
  private buildings!: BuildingFactory;
  private terrain!: TerrainFactory;
  private player!: PlayerController;
  private input!: InputManager;
  private spell!: CleaveSpell;
  private spellManager!: SpellManager;
  private effects!: SpellEffectManager;
  private visuals!: DebugVisuals;
  private debug!: DebugPanel;
  private post!: PostProcessing;
  private textures!: ProceduralTextures;
  private materials!: MaterialLibrary;
  private governor!: QualityGovernor;
  private audio = new AudioManager();
  private postFxEnabled = true;

  private mouseProvider!: MouseInputProvider;
  private hand: HandGestureInputProvider | null = null;
  private consent!: CameraConsentModal;
  private activeInput: 'mouse' | 'hand' = 'mouse';

  private timeScale = 1;
  /** Hit-stop: a few frames of near-frozen time on a heavy connecting slash. */
  private hitStopHold = 0;
  private hitStopFactor = 1;
  private fps = 60;
  private frameAccum = 0;
  private frameCount = 0;
  private frameWork: number[] = [];
  private physicsMs = 0;
  private running = false;
  private pendingCapture: ((dataUrl: string) => void) | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.sceneManager = new SceneManager(canvas);
  }

  async start() {
    await this.physics.init();

    const scene = this.sceneManager.scene;
    const camera = this.sceneManager.camera;

    this.resources = new ResourceManager();
    this.textures = new ProceduralTextures(this.resources);
    this.materials = new MaterialLibrary(this.resources, this.textures);
    this.destruction = new DestructionSystem(scene, this.physics, this.resources);
    this.environment = new EnvironmentManager(this.sceneManager, this.physics);
    this.environment.build();

    this.props = new PropFactory(this.destruction, this.materials);
    this.buildings = new BuildingFactory(this.destruction, this.resources, this.materials);
    this.terrain = new TerrainFactory(this.destruction, this.resources, this.materials);
    this.destruction.onPieceSpawned = (entity) => this.terrain.decorate(entity);
    this.spawnScene();
    this.syncMeadowExclusions();

    this.player = new PlayerController(this.physics, camera);
    this.player.init();

    this.post = new PostProcessing(this.sceneManager.renderer, scene, camera);
    this.effects = new SpellEffectManager(scene, document.getElementById('flash'), this.post);
    // Lets the faint cut preview sit on real surfaces instead of mid air.
    this.effects.surfaceProbe = (origin, direction, maxDistance) =>
      this.physics.raycast(origin, direction, maxDistance);
    this.visuals = new DebugVisuals(scene);
    this.input = new InputManager(this.canvas);

    this.spell = new CleaveSpell({
      camera,
      physics: this.physics,
      destruction: this.destruction,
      effects: this.effects,
      player: this.player,
      audio: this.audio,
      onCastStateChange: (casting) => {
        // Lock movement while cutting so the plane origin stays stable.
        this.player.moveEnabled = !casting;
      },
      onCastResolved: (result) => {
        const hitTerrain = this.destruction.recentCuts.some((cut) => cut.tag === 'terrain');
        // A heavy connecting slash gets a 55 ms freeze, then eases back over
        // 120 ms. Rendering and input keep running at full rate.
        if (result.cuts >= 3 || (result.cuts > 0 && hitTerrain)) this.triggerHitStop();
        if (result.cuts > 0) this.hud.toast(`斩击命中 ${result.cuts} 个目标`);
        else if (result.reason === 'too-short') this.hud.toast('轨迹太短');
      },
    });

    this.mouseProvider = new MouseInputProvider(this.canvas);
    this.spellManager = new SpellManager(this.spell, this.mouseProvider);
    this.spellManager.setEnabled(false);

    this.governor = new QualityGovernor({
      setGrassDensity: (fraction) => this.environment.setGrassDensity(fraction),
      setShadowResolution: (size) => this.environment.setShadowResolution(size),
      onLevelChange: () => this.hud.toast(`画质自动调整 · ${this.governor.presetName}`, 1600),
    });

    this.debug = new DebugPanel({
      visuals: this.visuals,
      spell: this.spell,
      effects: this.effects,
      post: this.post,
      audio: this.audio,
      onReset: () => this.reset(),
      onTimeScale: (scale) => {
        this.timeScale = scale;
      },
      onParticleScale: (scale) => this.effects.particles.setBudgetScale(scale),
      onPostFx: (enabled) => this.setPostFxEnabled(enabled),
      onAutoQuality: (enabled) => {
        this.governor.enabled = enabled;
        this.hud.toast(enabled ? '自动画质已开启' : '自动画质已关闭', 1400);
      },
      onSupportGraph: (enabled) => {
        this.destruction.setSupportGraphEnabled(enabled);
        this.hud.toast(enabled ? '建筑粘接图已开启' : '建筑全部动态（旧行为）', 1600);
      },
    });

    this.input.onModeChange = (mode) => this.applyMode(mode);
    this.applyMode('look');

    // Gestures are strictly opt-in: the dock opens the disclosure first.
    this.consent = new CameraConsentModal({
      onEnable: () => void this.enableHand(),
      onDisable: (reason) => this.disableHand(reason),
    });
    this.input.onHumanTakeover = () => this.takeOverFromGesture();

    document.getElementById('reset-button')?.addEventListener('click', () => this.reset());

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      if (event.code === 'KeyR') this.reset();
      if (event.code === 'KeyF') this.debug.setVisible(!this.debug.isVisible());
      if (event.code === 'KeyG') this.setEffectsEnabled(!this.effects.enabled);
      if (event.code === 'KeyM') this.setAudioEnabled(!this.audio.enabled);
    });

    // WebAudio needs a real gesture before it may start.
    const unlockAudio = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    this.exposeTestHook();
    this.hud.hideLoading();

    this.player.syncCamera(0);
    this.running = true;
    this.loop();
  }

  private applyMode(mode: 'look' | 'cut') {
    this.hud.setMode(mode);
    document.body.classList.toggle('cut-mode', mode === 'cut');
    this.player.lookEnabled = mode === 'look';
    this.spellManager.setEnabled(mode === 'cut');
    if (mode === 'cut') {
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      this.spell.cancel();
    }
    // The hand keeps watching the camera outside cut mode so that a pinch can
    // promote itself into one; the spell itself stays gated by `setEnabled`.
    if (this.activeInput === 'hand') this.hand?.setEnabled(true);
  }

  /** Lazily builds the gesture provider; the camera is opened separately. */
  private ensureHandProvider() {
    if (this.hand) return this.hand;
    this.hand = new HandGestureInputProvider({
      onStatus: (status, detail) => {
        this.consent?.setState(status, detail);
      },
      onFallback: () => {
        /* handled by enableHand so the toast has the real reason */
      },
      onCastIntent: (phase) => {
        // A pinch owns the camera pose; releasing it hands the view back.
        if (phase === 'start') this.input.enterGestureCut();
        else this.input.exitGestureCut();
      },
    });
    return this.hand;
  }

  private activateHand() {
    const hand = this.ensureHandProvider();
    this.activeInput = 'hand';
    this.spellManager.setProvider(hand);
    hand.setEnabled(true);
  }

  private async enableHand() {
    const hand = this.ensureHandProvider();
    const ok = await hand.start();
    if (!ok) {
      const status = hand.status;
      this.disableHand('fallback');
      this.consent.setState(status === 'idle' ? 'error' : status);
      this.hud.toast('摄像头不可用 · 已回退鼠标斩击', 2200);
      return;
    }
    this.activateHand();
    this.hud.toast('体感手势已开启 · 捏合拇指与食指划动斩击', 2400);
  }

  private disableHand(reason: 'user' | 'hidden' | 'fallback') {
    const status = this.hand?.status ?? 'idle';
    this.hand?.stop();
    this.activeInput = 'mouse';
    this.spellManager.setProvider(this.mouseProvider);
    this.input.exitGestureCut();
    if (reason === 'fallback') {
      this.consent.setState(status === 'ready' ? 'error' : status);
    } else {
      this.consent.setState('idle');
      this.hud.toast(reason === 'hidden' ? '已切到后台 · 摄像头已释放' : '已关闭体感手势', 1800);
    }
  }

  /** Any real key press or click while gesturing hands control back to the mouse. */
  private takeOverFromGesture() {
    if (this.activeInput !== 'hand') return;
    this.disableHand('user');
    this.hud.toast('已切换回鼠标 · 点击锁定视角', 1800);
  }

  private reset() {
    this.spell.cancel();
    this.destruction.clear();
    this.spawnScene();
    this.syncMeadowExclusions();
    this.effects.reset();
    this.visuals.setCutPlane(null);
    this.player.teleport(0, 1.2, 10);
    this.hud.toast('场景已重置');
  }

  /** Keeps meadow grass and trees out of buildings and hills. */
  private syncMeadowExclusions() {
    this.environment.setExclusions([
      ...this.buildings.anchors.map((anchor) => ({
        x: anchor.center[0],
        z: anchor.center[2],
        r: anchor.radius,
      })),
      ...this.terrain.anchors.map((anchor) => ({
        x: anchor.center[0],
        z: anchor.center[2],
        r: anchor.radius,
        hill: true,
      })),
    ]);
  }

  private setEffectsEnabled(enabled: boolean) {
    this.effects.setEnabled(enabled);
    this.post.setEnabled(enabled && this.postFxEnabled);
    this.debug.setEffectsEnabled(enabled);
    this.hud.toast(enabled ? '视觉特效已开启' : '视觉特效已关闭 · 切割与物理照常');
  }

  private setPostFxEnabled(enabled: boolean) {
    this.postFxEnabled = enabled;
    this.post.setEnabled(enabled && this.effects.enabled);
    this.debug.setPostFxEnabled(enabled);
  }

  private setAudioEnabled(enabled: boolean) {
    this.audio.setEnabled(enabled);
    this.debug.setAudioEnabled(enabled);
    this.hud.toast(enabled ? '音效已开启' : '音效已静音');
  }

  /** Phase 1 test props + Phase 2 buildings + Phase 3 hills. */
  private spawnScene() {
    this.props.spawn();
    this.buildings.spawn();
    this.terrain.spawn();
  }

  private loop = () => {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    const frameStart = performance.now();

    // The clock is read once: physics and animation use the clamped step, while
    // the FPS read-out and the quality governor need the real frame time.
    const rawDt = this.sceneManager.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    const look = this.input.consumeLookDelta();
    if (look.x !== 0 || look.y !== 0) this.player.addLook(look.x, look.y);

    const forward = (this.input.isDown('KeyW') ? 1 : 0) - (this.input.isDown('KeyS') ? 1 : 0);
    const right = (this.input.isDown('KeyD') ? 1 : 0) - (this.input.isDown('KeyA') ? 1 : 0);
    const sprint = this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight');
    const jump = this.input.isDown('Space');

    this.player.update(dt, { forward, right, sprint, jump });
    this.updateHitStop(dt);
    const simulatedDt = dt * this.hitStopFactor;
    const physicsStart = performance.now();
    this.physics.step(dt, this.timeScale * this.hitStopFactor);
    this.physicsMs = performance.now() - physicsStart;
    this.destruction.sync();
    this.destruction.updateSliceQueue();
    this.destruction.viewPosition.copy(this.sceneManager.camera.position);
    this.terrain.update();
    this.player.syncCamera(dt);
    this.audio.setListener(this.sceneManager.camera.position);
    this.environment.update(dt);
    this.forwardCollisionAudio();
    this.audio.update(dt);

    this.spell.update(dt);
    this.effects.update(simulatedDt);
    this.effects.updateVirtualHand(
      this.activeInput === 'hand' ? (this.hand?.lastLandmarks ?? null) : null,
      this.sceneManager.camera,
      dt,
      this.hand?.pinchRatio ?? 1,
    );

    if (this.spell.lastSolution && (this.visuals.showCutPlane || this.visuals.showRays)) {
      this.visuals.setCutPlane(this.spell.lastSolution);
      this.visuals.setRays(this.spell.lastSolution, this.spell.config.castDistance);
    }
    this.visuals.updateColliders(this.physics);

    this.governor.update(rawDt);
    this.sceneManager.renderer.info.reset();
    this.post.render(dt);
    this.pushFrameWork(performance.now() - frameStart);
    this.updateStats(rawDt);

    if (this.pendingCapture) {
      // Reading the canvas right after render avoids preserveDrawingBuffer.
      const resolve = this.pendingCapture;
      this.pendingCapture = null;
      resolve(this.canvas.toDataURL('image/png'));
    }
  };

  /** Turns the loudest contacts of this frame into positional impact sounds. */
  private forwardCollisionAudio() {
    const hits = this.physics.collisions;
    if (hits.length === 0) return;

    // Fast contacts also kick up a little collapse dust, so a toppling wall
    // leaves a faint haze behind without any effect ever touching the geometry.
    for (const hit of hits) {
      if (hit.speed > 3.2) {
        this.effects.particles.collapseDust(hit.position, Math.min(hit.speed / 6, 2));
      }
    }

    const loudest = hits.slice().sort((a, b) => b.speed - a.speed).slice(0, 3);
    for (const hit of loudest) this.audio.impact(hit.position, hit.speed, hit.material);
  }

  /** 55 ms of near-frozen time, then a 120 ms ramp back to full speed. */
  private triggerHitStop() {
    this.hitStopHold = 0.055;
    this.hitStopFactor = 0.08;
  }

  private updateHitStop(dt: number) {
    if (this.hitStopHold > 0) {
      this.hitStopHold = Math.max(0, this.hitStopHold - dt);
      this.hitStopFactor = 0.08;
      return;
    }
    if (this.hitStopFactor < 1) {
      this.hitStopFactor = Math.min(1, this.hitStopFactor + dt / 0.12);
    }
  }

  /** Ring buffer of the time this app spends per frame (excludes vsync idle). */
  private pushFrameWork(ms: number) {
    this.frameWork.push(ms);
    if (this.frameWork.length > 240) this.frameWork.shift();
  }

  private static percentile(samples: number[], ratio: number) {
    if (samples.length === 0) return 0;
    const sorted = [...samples].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
  }

  private updateStats(dt: number) {
    // Coming back from a hidden tab gives one enormous frame; don't report it.
    if (dt > 0.5) {
      this.frameAccum = 0;
      this.frameCount = 0;
      return;
    }
    this.frameAccum += dt;
    this.frameCount++;
    if (this.frameAccum < 0.25) return;

    this.fps = this.frameCount / this.frameAccum;
    this.frameAccum = 0;
    this.frameCount = 0;

    const destructionStats = this.destruction.stats;
    this.hud.setStats({
      fps: this.fps,
      pieces: destructionStats.pieces,
      bodies: this.physics.bodyCount,
      cuts: destructionStats.sliceCount,
    });
    this.debug.update({
      fps: Math.round(this.fps),
      pieces: destructionStats.pieces,
      bodies: this.physics.bodyCount,
      triangles: destructionStats.triangles,
      cuts: destructionStats.sliceCount,
      drawCalls: this.sceneManager.renderer.info.render.calls,
      geometries: this.resources.counts.geometries,
      materials: this.resources.counts.materials,
    });
  }

  /** Deterministic entry point used by the automated browser tests. */
  private exposeTestHook() {
    const hook: TestHook = {
      ready: true,
      version: '0.1.0',
      stats: () => ({
        fps: this.fps,
        pieces: this.destruction.stats.pieces,
        bodies: this.physics.bodyCount,
        colliders: this.physics.colliderCount,
        triangles: this.destruction.stats.triangles,
        cuts: this.destruction.sliceCount,
        drawCalls: this.sceneManager.renderer.info.render.calls,
        // Time this app actually spends per frame (vsync idle excluded).
        frameMs: this.frameWork[this.frameWork.length - 1] ?? 0,
        frameP99: MagicSandbox.percentile(this.frameWork, 0.99),
        physicsMs: this.physicsMs,
      }),
      castStroke: (points) => {
        if (points.length < 2) return { cuts: 0, reason: 'too-short', pieces: 0 };
        const now = performance.now();
        this.applyMode('cut');
        this.spell.cancel();
        this.spell.startCast({ x: points[0].x, y: points[0].y, t: now });
        for (let i = 1; i < points.length; i++) {
          this.spell.updateCast({ x: points[i].x, y: points[i].y, t: now + i * 8 });
        }
        const last = points[points.length - 1];
        const result = this.spell.releaseCast({ x: last.x, y: last.y, t: now + points.length * 8 });
        return {
          cuts: result.cuts,
          reason: result.reason,
          pieces: this.destruction.stats.pieces,
        };
      },
      setMode: (mode) => this.applyMode(mode),
      reset: () => this.reset(),
      setEffects: (enabled) => this.setEffectsEnabled(enabled),
      setPostFx: (enabled) => this.setPostFxEnabled(enabled),
      setAudio: (enabled) => this.setAudioEnabled(enabled),
      fx: () => ({
        effects: this.effects.enabled,
        postFx: this.post.settings.enabled,
        audio: this.audio.enabled,
      }),
      config: () => ({
        castDistance: this.spell.config.castDistance,
        impactSpeed: this.spell.config.impactSpeed,
        minStrokeLength: this.spell.config.minStrokeLength,
      }),
      project: (x, y, z) => {
        const v = new THREE.Vector3(x, y, z).project(this.sceneManager.camera);
        return {
          x: ((v.x + 1) / 2) * window.innerWidth,
          y: ((1 - v.y) / 2) * window.innerHeight,
          depth: v.z,
        };
      },
      entities: () =>
        this.destruction.entities.map((entity) => ({
          id: entity.id,
          tag: entity.tag,
          center: [entity.mesh.position.x, entity.mesh.position.y, entity.mesh.position.z] as [
            number,
            number,
            number,
          ],
          radius: entity.radius,
          volume: entity.volume,
          triangles: entity.mesh.geometry.getAttribute('position').count / 3,
        })),
      landmarks: () => [
        ...this.buildings.anchors.map((anchor) => ({
          name: anchor.name,
          kind: 'building',
          center: anchor.center,
          radius: anchor.radius,
        })),
        ...this.terrain.anchors.map((anchor) => ({
          name: anchor.name,
          kind: 'terrain',
          center: anchor.center,
          radius: anchor.radius,
        })),
      ],
      camera: () => ({
        position: [
          this.sceneManager.camera.position.x,
          this.sceneManager.camera.position.y,
          this.sceneManager.camera.position.z,
        ],
        yaw: this.player.yaw,
        pitch: this.player.pitch,
      }),
      lookAt: (x, y, z) => {
        const eye = this.player.eyePosition;
        const dir = new THREE.Vector3(x - eye.x, y - eye.y, z - eye.z).normalize();
        this.player.yaw = Math.atan2(-dir.x, -dir.z);
        this.player.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
        this.player.syncCamera(0);
      },
      teleport: (x, y, z) => {
        this.player.teleport(x, y, z);
        this.player.syncCamera(0);
      },
      memory: () => {
        const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        return {
          entities: this.destruction.entities.length,
          bodies: this.physics.bodyCount,
          colliders: this.physics.colliderCount,
          geometries: this.resources.counts.geometries,
          materials: this.resources.counts.materials,
          textures: this.resources.counts.textures,
          heap: heap?.usedJSHeapSize ?? 0,
        };
      },
      quality: () => ({
        level: this.governor.currentLevel,
        name: this.governor.presetName,
        grass: this.environment.grassDensity,
        auto: this.governor.enabled,
      }),
      setQualityAuto: (enabled) => {
        this.governor.enabled = enabled;
        this.debug.options.autoQuality = enabled;
      },
      applyQuality: (level) => this.governor.setLevel(level),
      fxObjects: () => this.effects.visibleEffectObjects(),
      warp: () => ({
        strength: this.post.distortionStrength,
        points: this.post.distortionPoints,
        trail: this.effects.trail.activePoints,
        trailVisible: this.effects.trail.mesh.visible,
        enabled: this.post.settings.enabled,
      }),
      setDistortion: (value) => {
        this.post.settings.distortion = value;
        this.post.applySettings();
        this.debug.options.distortion = value;
      },
      input: () => ({
        active: this.activeInput,
        cameraReady: !!this.hand?.cameraReady,
      }),
      injectHandFrame: (landmarks, timestamp) => {
        // No camera required: the frame goes through the same filter, state
        // machine and pointer mapping the live provider uses.
        const hand = this.ensureHandProvider();
        if (this.activeInput !== 'hand') this.activateHand();
        this.input.enterGestureCut();
        const event = hand.injectFrame(landmarks, timestamp);
        return { event, cuts: this.destruction.sliceCount, active: this.activeInput };
      },
      timeScale: () => ({ timeScale: this.hitStopFactor * this.timeScale, hitStop: this.hitStopHold > 0 }),
      setSupportGraph: (enabled) => {
        this.destruction.setSupportGraphEnabled(enabled);
        this.debug.options.supportGraph = enabled;
      },
      support: () => ({ enabled: this.destruction.support.enabled, nodes: this.destruction.support.size }),
      batching: () => this.destruction.batch.stats,
      setBatching: (enabled) => this.destruction.setBatching(enabled),
      capture: () =>
        new Promise<string>((resolve) => {
          this.pendingCapture = resolve;
        }),
    };
    (window as unknown as { __MAGIC__: TestHook }).__MAGIC__ = hook;
  }
}

function bootstrap() {
  const canvas = document.getElementById('viewport') as HTMLCanvasElement;
  const sandbox = new MagicSandbox(canvas);
  sandbox.start().catch((error: unknown) => {
    console.error(error);
    new HUD().showError(String(error instanceof Error ? error.message : error));
  });
}

bootstrap();
