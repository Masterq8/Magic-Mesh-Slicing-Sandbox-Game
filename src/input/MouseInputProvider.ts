import type { CastInputProvider, PointerSample } from './InputTypes';

/**
 * Mouse implementation of the cast input contract: press = charge,
 * drag = draw the stroke, release = cast.
 */
export class MouseInputProvider implements CastInputProvider {
  onCastStart?: (sample: PointerSample) => void;
  onCastMove?: (sample: PointerSample) => void;
  onCastEnd?: (sample: PointerSample) => void;
  onCastCancel?: () => void;

  private element: HTMLElement;
  private enabled = true;
  private dragging = false;
  private activePointerId = -1;

  constructor(element: HTMLElement) {
    this.element = element;
    this.element.addEventListener('pointerdown', this.handleDown);
    window.addEventListener('pointermove', this.handleMove);
    window.addEventListener('pointerup', this.handleUp);
    window.addEventListener('pointercancel', this.handleCancel);
    this.element.addEventListener('contextmenu', this.preventDefault);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled && this.dragging) {
      this.dragging = false;
      this.onCastCancel?.();
    }
  }

  private sample(event: PointerEvent): PointerSample {
    return { x: event.clientX, y: event.clientY, t: performance.now() };
  }

  private handleDown = (event: PointerEvent) => {
    if (!this.enabled || event.button !== 0) return;
    this.dragging = true;
    this.activePointerId = event.pointerId;
    // Capture keeps the stroke alive outside the canvas; synthetic pointers
    // (automation) have no active pointer id, so this may throw.
    try {
      this.element.setPointerCapture?.(event.pointerId);
    } catch {
      /* ignore */
    }
    this.onCastStart?.(this.sample(event));
  };

  private handleMove = (event: PointerEvent) => {
    if (!this.enabled || !this.dragging) return;
    this.onCastMove?.(this.sample(event));
  };

  private handleUp = (event: PointerEvent) => {
    if (!this.enabled || !this.dragging || event.button !== 0) return;
    this.dragging = false;
    if (this.activePointerId >= 0) {
      try {
        this.element.releasePointerCapture?.(this.activePointerId);
      } catch {
        /* ignore */
      }
      this.activePointerId = -1;
    }
    this.onCastEnd?.(this.sample(event));
  };

  private handleCancel = () => {
    if (!this.dragging) return;
    this.dragging = false;
    this.onCastCancel?.();
  };

  private preventDefault = (event: Event) => event.preventDefault();

  dispose() {
    this.element.removeEventListener('pointerdown', this.handleDown);
    window.removeEventListener('pointermove', this.handleMove);
    window.removeEventListener('pointerup', this.handleUp);
    window.removeEventListener('pointercancel', this.handleCancel);
    this.element.removeEventListener('contextmenu', this.preventDefault);
  }
}
