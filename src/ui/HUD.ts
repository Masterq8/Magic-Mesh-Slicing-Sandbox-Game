import type { InputMode } from '../input/InputManager';

export interface HudStats {
  fps: number;
  pieces: number;
  bodies: number;
  cuts: number;
}

/** Minimal first-person HUD; the 3D view keeps the screen. */
export class HUD {
  private modeChip = document.getElementById('mode-chip') as HTMLElement;
  private toastEl = document.getElementById('toast') as HTMLElement;
  private statFps = document.getElementById('stat-fps') as HTMLElement;
  private statPieces = document.getElementById('stat-pieces') as HTMLElement;
  private statBodies = document.getElementById('stat-bodies') as HTMLElement;
  private statCuts = document.getElementById('stat-cuts') as HTMLElement;
  private loadingEl = document.getElementById('loading') as HTMLElement;
  private toastTimer = 0;

  setMode(mode: InputMode) {
    this.modeChip.textContent = mode === 'cut' ? '切割模式 · 左键拖拽斩击' : '观察模式 · 点击锁定视角';
  }

  setStats(stats: HudStats) {
    this.statFps.textContent = `${Math.round(stats.fps)} FPS`;
    this.statPieces.textContent = `${stats.pieces} MESH`;
    this.statBodies.textContent = `${stats.bodies} BODY`;
    this.statCuts.textContent = `${stats.cuts} CUTS`;
  }

  toast(message: string, duration = 1200) {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, duration);
  }

  hideLoading() {
    this.loadingEl.classList.add('hidden');
  }

  showError(message: string) {
    this.loadingEl.classList.remove('hidden');
    this.loadingEl.innerHTML = `<div class="loading-card">
      <div class="loading-title" style="font-size:20px;letter-spacing:0.1em">启动失败</div>
      <div class="loading-sub" style="max-width:520px;line-height:1.7;letter-spacing:0">${message}</div>
    </div>`;
  }
}
