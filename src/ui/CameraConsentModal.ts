export type ConsentState = 'idle' | 'requesting' | 'ready' | 'denied' | 'unsupported' | 'error';

export interface CameraConsentOptions {
  onEnable: () => void;
  onDisable: (reason: 'user' | 'hidden') => void;
}

const LABEL: Record<ConsentState, string> = {
  idle: '体感手势',
  requesting: '正在请求摄像头…',
  ready: '体感手势 · 识别中',
  denied: '摄像头被拒绝',
  unsupported: '未检测到摄像头',
  error: '体感手势不可用',
};

/**
 * Opt-in surface for the camera.
 *
 * Two jobs: spell out that inference happens on-device and no video leaves the
 * machine, and own the lifecycle rule that a hidden tab must release the camera
 * track instead of recording the room in the background.
 */
export class CameraConsentModal {
  private options: CameraConsentOptions;
  private dock: HTMLButtonElement;
  private dot: HTMLElement;
  private label: HTMLElement;
  private modal: HTMLElement;
  private note: HTMLElement;
  private accept: HTMLButtonElement;
  private state: ConsentState = 'idle';

  constructor(options: CameraConsentOptions) {
    this.options = options;

    const dock = document.createElement('button');
    dock.type = 'button';
    dock.className = 'camera-dock';
    dock.innerHTML = '<i class="camera-dot"></i><span class="camera-dock-label">体感手势</span>';

    this.dot = dock.querySelector('.camera-dot') as HTMLElement;
    this.label = dock.querySelector('.camera-dock-label') as HTMLElement;
    dock.addEventListener('click', () => {
      if (this.state === 'ready') {
        this.options.onDisable('user');
        return;
      }
      this.show();
    });
    this.dock = dock;

    const modal = document.createElement('div');
    modal.className = 'camera-modal';
    modal.innerHTML = `
      <div class="camera-card" role="dialog" aria-modal="true" aria-labelledby="camera-title">
        <div class="camera-title" id="camera-title">体感手势 · 摄像头</div>
        <p class="camera-copy">
          手部识别由 MediaPipe 在你本机浏览器内完成（WASM 端侧推理），
          <b>摄像头画面不会上传到任何服务器</b>，也不会被录制或保存。
        </p>
        <p class="camera-copy camera-copy--muted">
          开启后：捏合拇指与食指并横向划动即可斩击，松开释放；鼠标与键盘随时可以接管。
          切换到其他标签页会自动释放摄像头。
        </p>
        <div class="camera-actions">
          <button type="button" class="camera-primary">开启摄像头</button>
          <button type="button" class="camera-secondary">暂不开启</button>
        </div>
        <div class="camera-note"></div>
      </div>`;

    this.accept = modal.querySelector('.camera-primary') as HTMLButtonElement;
    this.accept.addEventListener('click', () => {
      this.hide();
      this.options.onEnable();
    });
    (modal.querySelector('.camera-secondary') as HTMLButtonElement).addEventListener('click', () => this.hide());
    this.note = modal.querySelector('.camera-note') as HTMLElement;
    this.modal = modal;

    document.body.append(dock, modal);
    this.setState('idle');

    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  get currentState() {
    return this.state;
  }

  show() {
    this.modal.classList.add('visible');
  }

  hide() {
    this.modal.classList.remove('visible');
  }

  setState(state: ConsentState, detail?: string) {
    this.state = state;
    this.dock.dataset.state = state;
    this.dot.dataset.state = state;
    this.label.textContent = LABEL[state];
    this.accept.disabled = state === 'requesting';
    this.accept.textContent = state === 'requesting' ? '正在开启…' : '开启摄像头';
    this.note.textContent = detail ?? '';
  }

  private handleVisibility = () => {
    if (document.hidden && this.state === 'ready') {
      this.options.onDisable('hidden');
    }
  };

  dispose() {
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.dock.remove();
    this.modal.remove();
  }
}
