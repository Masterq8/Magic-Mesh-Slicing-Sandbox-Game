import type { CastInputProvider, PointerSample } from './InputTypes';
import {
  GestureStateMachine,
  mapHandToScreen,
  type GestureEvent,
  type HandLandmark,
} from './GestureStateMachine';
import { OneEuroVec2Filter } from './OneEuroFilter';

export type CameraStatus = 'idle' | 'requesting' | 'ready' | 'denied' | 'unsupported' | 'error';

type VisionModule = typeof import('@mediapipe/tasks-vision');
type Landmarker = Awaited<ReturnType<VisionModule['HandLandmarker']['createFromOptions']>>;

/** Inference budget; the render loop keeps running at full rate regardless. */
const INFERENCE_INTERVAL_MS = 1000 / 30;
/** Linear look-ahead for the fast part of a slash. */
const LOOKAHEAD_SECONDS = 0.03;
const MAX_LOOKAHEAD_PX = 24;
/** Local wasm + model, served from `public/`. */
const WASM_ROOT = '/mediapipe/wasm';
const MODEL_URL = '/models/hand_landmarker.task';

export interface HandProviderOptions {
  onStatus?: (status: CameraStatus, detail?: string) => void;
  /** Called when the camera or the model cannot be used; the app falls back. */
  onFallback?: (reason: string) => void;
  /**
   * Fires around every cast transition. `start` comes before `onCastStart`
   * (so the app can lock the camera first), `end`/`cancel` after the event
   * (so the spell is not cancelled before it can release).
   */
  onCastIntent?: (phase: 'start' | 'end' | 'cancel') => void;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * MediaPipe Hands implementation of `CastInputProvider`.
 *
 * The provider owns the camera and the inference loop, and emits nothing but
 * the four cast events, so the spell, slicing and physics layers stay unaware
 * that the input source changed.
 */
export class HandGestureInputProvider implements CastInputProvider {
  onCastStart?: (sample: PointerSample) => void;
  onCastMove?: (sample: PointerSample) => void;
  onCastEnd?: (sample: PointerSample) => void;
  onCastCancel?: () => void;

  status: CameraStatus = 'idle';
  /** Last accepted landmark frame, consumed by the virtual hand visual. */
  lastLandmarks: HandLandmark[] | null = null;
  /** Current pinch ratio (>= 1 when no hand is tracked). */
  pinchRatio = 1;
  delegate: 'GPU' | 'CPU' | null = null;

  private options: HandProviderOptions;
  private machine = new GestureStateMachine();
  private filter = new OneEuroVec2Filter();
  private enabled = true;
  private disposed = false;

  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private landmarker: Landmarker | null = null;
  private raf = 0;
  private lastInferenceAt = 0;
  private lastVideoTime = -1;

  private smooth = { x: 0, y: 0 };
  private velocity = { x: 0, y: 0 };
  private hasSample = false;
  private lastSampleAt = 0;

  constructor(options: HandProviderOptions = {}) {
    this.options = options;
  }

  get cameraReady() {
    return !!this.stream && !!this.landmarker;
  }

  get videoElement() {
    return this.video;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    // The last frame is kept so the virtual hand does not flicker off whenever
    // the mode toggles; only `stop()` clears the tracking state.
    if (!enabled) this.machine.reset();
  }

  /** Opens the camera and the model. Returns false instead of throwing. */
  async start(): Promise<boolean> {
    if (this.cameraReady) return true;
    this.setStatus('requesting');

    try {
      await this.openCamera();
    } catch (error) {
      const denied =
        error instanceof DOMException &&
        (error.name === 'NotAllowedError' || error.name === 'SecurityError');
      const unsupported =
        error instanceof DOMException && (error.name === 'NotFoundError' || error.name === 'OverconstrainedError');
      this.setStatus(denied ? 'denied' : unsupported ? 'unsupported' : 'error', describe(error));
      this.releaseCamera();
      this.options.onFallback?.(denied ? 'permission' : 'camera');
      return false;
    }

    const ready = await this.createLandmarker();
    if (!ready) {
      this.releaseCamera();
      this.options.onFallback?.('model');
      return false;
    }

    this.setStatus('ready');
    this.startLoop();
    return true;
  }

  /** Releases the camera and the model; safe to call at any time. */
  stop() {
    this.stopLoop();
    this.releaseCamera();
    this.landmarker?.close?.();
    this.landmarker = null;
    this.delegate = null;
    this.machine.reset();
    this.filter.reset();
    this.lastLandmarks = null;
    this.pinchRatio = 1;
    this.hasSample = false;
    this.lastSampleAt = 0;
    this.setStatus('idle');
  }

  dispose() {
    this.disposed = true;
    this.stop();
  }

  /**
   * Automation hook: pushes one synthetic frame through the same filter,
   * state machine and pointer mapping the camera path uses. Works with no
   * camera attached.
   */
  injectFrame(landmarks: HandLandmark[] | null, timestamp: number): GestureEvent | null {
    return this.consume(landmarks, landmarks ? 1 : 0, timestamp);
  }

  private async openCamera() {
    const media = navigator.mediaDevices;
    if (!media?.getUserMedia) throw new DOMException('getUserMedia unavailable', 'NotFoundError');

    const stream = await media.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false,
    });
    this.stream = stream;

    const video = document.createElement('video');
    video.playsInline = true;
    video.muted = true;
    video.autoplay = true;
    video.srcObject = stream;
    video.style.position = 'fixed';
    video.style.width = '1px';
    video.style.height = '1px';
    video.style.opacity = '0';
    video.style.pointerEvents = 'none';
    video.style.left = '-10px';
    video.style.top = '-10px';
    document.body.appendChild(video);
    this.video = video;

    // A yanked USB camera ends the track without an error event.
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => {
        if (this.disposed) return;
        this.stop();
        this.options.onFallback?.('disconnected');
      });
    }

    await video.play().catch(() => undefined);
  }

  private async createLandmarker(): Promise<boolean> {
    try {
      const vision: VisionModule = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_ROOT);

      // GPU first, CPU as the guaranteed fallback on machines without WebGL2
      // compute support or with a blocked delegate.
      for (const delegate of ['GPU', 'CPU'] as const) {
        try {
          this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate },
            runningMode: 'VIDEO',
            numHands: 1,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
          this.delegate = delegate;
          return true;
        } catch {
          this.landmarker = null;
        }
      }
    } catch {
      /* module or wasm load failed */
    }
    this.setStatus('error', '手势模型加载失败');
    return false;
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed || !this.landmarker || !this.video) return;
      this.raf = requestAnimationFrame(tick);

      const now = performance.now();
      // Throttled to 30 Hz: inference never runs twice inside one render frame.
      if (now - this.lastInferenceAt < INFERENCE_INTERVAL_MS) return;
      this.lastInferenceAt = now;

      const video = this.video;
      if (video.readyState < 2) return;
      if (video.currentTime === this.lastVideoTime) return;
      this.lastVideoTime = video.currentTime;

      try {
        const result = this.landmarker.detectForVideo(video, now);
        const hand = result.landmarks?.[0] ?? null;
        const score = result.handednesses?.[0]?.[0]?.score ?? 1;
        this.consume(hand, hand ? score : 0, now);
      } catch {
        /* A single dropped inference must not break the game loop. */
      }
    };
    this.raf = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private releaseCamera() {
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    if (this.video) {
      this.video.srcObject = null;
      this.video.remove();
      this.video = null;
    }
    this.lastVideoTime = -1;
  }

  /** Shared pipeline: filter -> state machine -> pointer mapping -> events. */
  private consume(
    landmarks: HandLandmark[] | null,
    confidence: number,
    timestamp: number,
  ): GestureEvent | null {
    this.lastLandmarks = landmarks;
    this.pinchRatio = landmarks ? GestureStateMachine.pinchRatioOf(landmarks) : 1;

    const dt = this.lastSampleAt > 0 ? (timestamp - this.lastSampleAt) / 1000 : 1 / 30;
    this.lastSampleAt = timestamp;

    const event = this.machine.update(landmarks, confidence, timestamp);

    if (landmarks) {
      const screen = this.toScreen(GestureStateMachine.pinchPointOf(landmarks));
      this.updateSmoothing(screen, clamp(dt, 1 / 240, 0.2));
    }

    if (!this.enabled) return event;

    if (event === 'start') this.options.onCastIntent?.('start');

    switch (event) {
      case 'start':
        this.onCastStart?.(this.currentSample(timestamp));
        break;
      case 'move':
        this.onCastMove?.(this.currentSample(timestamp));
        break;
      case 'end':
        this.onCastEnd?.(this.currentSample(timestamp));
        break;
      case 'cancel':
        this.onCastCancel?.();
        break;
      default:
        break;
    }

    if (event === 'end' || event === 'cancel') this.options.onCastIntent?.(event);
    return event;
  }

  /** Centre 65% crop, horizontally mirrored, stretched to the viewport. */
  private toScreen(point: { x: number; y: number }): { x: number; y: number } {
    return mapHandToScreen(point);
  }

  private updateSmoothing(screen: { x: number; y: number }, dt: number) {
    if (!this.hasSample) {
      this.filter.reset();
      this.smooth = { ...screen };
      this.velocity = { x: 0, y: 0 };
      this.hasSample = true;
      return;
    }
    const previous = { ...this.smooth };
    this.smooth = this.filter.filter(screen, dt);
    this.velocity = {
      x: (this.smooth.x - previous.x) / dt,
      y: (this.smooth.y - previous.y) / dt,
    };
  }

  /** Smoothed position plus a capped velocity lead, in CSS pixels. */
  private currentSample(timestamp: number): PointerSample {
    const leadX = clamp(this.velocity.x * LOOKAHEAD_SECONDS, -MAX_LOOKAHEAD_PX, MAX_LOOKAHEAD_PX);
    const leadY = clamp(this.velocity.y * LOOKAHEAD_SECONDS, -MAX_LOOKAHEAD_PX, MAX_LOOKAHEAD_PX);
    return { x: this.smooth.x + leadX, y: this.smooth.y + leadY, t: timestamp };
  }

  private setStatus(status: CameraStatus, detail?: string) {
    this.status = status;
    this.options.onStatus?.(status, detail);
  }
}

function describe(error: unknown) {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}
