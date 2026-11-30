export type InputMode = 'look' | 'cut';

/**
 * Keyboard + mode management. Camera look is only produced while the pointer is
 * locked in `look` mode; `cut` mode frees the cursor so strokes can be drawn.
 */
export class InputManager {
  mode: InputMode = 'look';
  readonly keys = new Set<string>();
  /** Accumulated look delta in pixels since the previous frame. */
  readonly lookDelta = { x: 0, y: 0 };

  onModeChange?: (mode: InputMode) => void;
  /** Fires when a gesture-driven cut session starts or ends. */
  onGestureCutChange?: (active: boolean) => void;
  /** The player touched the keyboard or mouse while gesturing. */
  onHumanTakeover?: () => void;

  private canvas: HTMLCanvasElement;
  private pointerLocked = false;
  private tempCutFromRightButton = false;
  private gestureCut = false;
  private gestureRestoreMode: InputMode = 'look';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  get isPointerLocked() {
    return this.pointerLocked;
  }

  get isCutMode() {
    return this.mode === 'cut';
  }

  setMode(mode: InputMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    if (mode === 'cut' && this.pointerLocked) document.exitPointerLock();
    this.onModeChange?.(mode);
  }

  toggleCutMode() {
    this.setMode(this.mode === 'cut' ? 'look' : 'cut');
  }

  /** True while a pinch is driving cut mode. */
  get isGestureCut() {
    return this.gestureCut;
  }

  /**
   * A pinch must lock the camera pose, which is exactly what cut mode already
   * does, so gestures reuse it instead of inventing a fourth camera state.
   */
  enterGestureCut() {
    if (this.gestureCut) return;
    this.gestureCut = true;
    this.gestureRestoreMode = this.mode === 'cut' ? 'look' : this.mode;
    this.setMode('cut');
    this.onGestureCutChange?.(true);
  }

  /** Releases the camera back to whatever the player was doing before. */
  exitGestureCut() {
    if (!this.gestureCut) return;
    this.gestureCut = false;
    this.setMode(this.gestureRestoreMode);
    this.onGestureCutChange?.(false);
  }

  requestLookLock() {
    if (this.mode !== 'look') return;
    if (!this.pointerLocked) this.canvas.requestPointerLock?.();
  }

  consumeLookDelta() {
    const d = { x: this.lookDelta.x, y: this.lookDelta.y };
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    return d;
  }

  isDown(code: string) {
    return this.keys.has(code);
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    this.reportHumanInput();
    if (event.code === 'AltLeft' || event.code === 'AltRight') {
      event.preventDefault();
      if (!event.repeat) this.toggleCutMode();
      return;
    }
    this.keys.add(event.code);
    if (event.code === 'Space') event.preventDefault();
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };

  private handleBlur = () => {
    this.keys.clear();
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private handleMouseMove = (event: MouseEvent) => {
    if (!this.pointerLocked || this.mode !== 'look') return;
    this.lookDelta.x += event.movementX;
    this.lookDelta.y += event.movementY;
  };

  private handleMouseDown = (event: MouseEvent) => {
    this.reportHumanInput();
    if (event.button === 2) {
      event.preventDefault();
      this.tempCutFromRightButton = true;
      this.setMode('cut');
      return;
    }
    if (event.button === 0 && this.mode === 'look') this.requestLookLock();
  };

  private handleMouseUp = (event: MouseEvent) => {
    if (event.button === 2 && this.tempCutFromRightButton) {
      this.tempCutFromRightButton = false;
      this.setMode('look');
    }
  };

  private handleContextMenu = (event: Event) => {
    event.preventDefault();
  };

  /** Any real key press or click while gesturing hands control back to the mouse. */
  private reportHumanInput() {
    if (this.gestureCut) this.onHumanTakeover?.();
  }

  dispose() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
