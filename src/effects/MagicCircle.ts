import * as THREE from 'three';

const LAYERS = [
  { texture: 0, size: 1, spin: 1.5, opacity: 0.3 },
  { texture: 1, size: 0.74, spin: -2.1, opacity: 0.24 },
  { texture: 2, size: 0.46, spin: 3.4, opacity: 0.28 },
];

const LIFE = 0.62;
const SLOTS = 2;

interface Layer {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  spin: number;
  baseOpacity: number;
}

interface Sigil {
  group: THREE.Group;
  layers: Layer[];
  life: number;
  size: number;
  spinPhase: number;
}

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function canvas(size: number) {
  const element = document.createElement('canvas');
  element.width = size;
  element.height = size;
  return element;
}

/** Outer ring packed with rune glyphs, like the magic circle in the footage. */
function createRuneTexture(): THREE.CanvasTexture {
  const size = 512;
  const el = canvas(size);
  const ctx = el.getContext('2d')!;
  const rand = seeded(9137);
  const c = size / 2;

  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255, 226, 168, 0.95)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 244, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 228, 0, Math.PI * 2);
  ctx.stroke();

  // Rune glyphs between the two rings.
  const glyphs = 24;
  for (let i = 0; i < glyphs; i++) {
    const angle = (i / glyphs) * Math.PI * 2;
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(0, -236);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 241, 205, 1)' : 'rgba(255, 202, 118, 0.9)';
    ctx.beginPath();
    const strokes = 2 + Math.floor(rand() * 3);
    for (let s = 0; s < strokes; s++) {
      const x1 = (rand() - 0.5) * 16;
      const x2 = (rand() - 0.5) * 16;
      ctx.moveTo(x1, -8 + rand() * 4);
      ctx.lineTo(x2, 8 - rand() * 4);
    }
    ctx.stroke();
    if (rand() > 0.55) {
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Fine tick ring inside the glyphs.
  ctx.strokeStyle = 'rgba(255, 214, 138, 0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    const inner = i % 6 === 0 ? 196 : 204;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * 222, Math.sin(angle) * 222);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Concentric rings plus radial spokes: the structural part of the sigil. */
function createRingTexture(): THREE.CanvasTexture {
  const size = 512;
  const el = canvas(size);
  const ctx = el.getContext('2d')!;
  const c = size / 2;

  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255, 232, 178, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 240, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  for (const radius of [212, 186, 120, 66]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 200, 110, 0.7)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 68, Math.sin(angle) * 68);
    ctx.lineTo(Math.cos(angle) * 184, Math.sin(angle) * 184);
    ctx.stroke();
  }

  // Dashed outer band.
  ctx.setLineDash([16, 12]);
  ctx.strokeStyle = 'rgba(255, 246, 216, 0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 196, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Hexagram core with a bright centre. */
function createCoreTexture(): THREE.CanvasTexture {
  const size = 512;
  const el = canvas(size);
  const ctx = el.getContext('2d')!;
  const c = size / 2;

  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255, 250, 232, 1)';
  ctx.lineWidth = 3;
  for (const offset of [0, Math.PI / 3]) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = offset + (i / 3) * Math.PI * 2;
      const x = Math.cos(angle) * 230;
      const y = Math.sin(angle) * 230;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 214, 138, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.stroke();

  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
  gradient.addColorStop(0, 'rgba(255, 255, 245, 0.95)');
  gradient.addColorStop(0.4, 'rgba(255, 220, 150, 0.45)');
  gradient.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, 60, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * The big animated magic circle that unfolds on release: three concentric
 * layers of runes and geometry, each spinning at its own rate and fading out
 * before it can obscure the destruction it just caused.
 */
export class MagicCircle {
  private scene: THREE.Scene;
  private geometry = new THREE.PlaneGeometry(1, 1);
  private textures: THREE.CanvasTexture[];
  private sigils: Sigil[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.textures = [createRuneTexture(), createRingTexture(), createCoreTexture()];
  }

  spawn(position: THREE.Vector3, quaternion: THREE.Quaternion, size: number) {
    const sigil = this.acquire();
    sigil.group.position.copy(position);
    sigil.group.quaternion.copy(quaternion);
    sigil.group.scale.setScalar(size * 0.35);
    sigil.group.visible = true;
    sigil.size = size;
    sigil.life = LIFE;
    sigil.spinPhase = 0;
    for (const layer of sigil.layers) {
      layer.material.opacity = 0;
      layer.mesh.rotation.z = Math.random() * Math.PI * 2;
    }
  }

  update(dt: number) {
    for (const sigil of this.sigils) {
      if (sigil.life <= 0) continue;
      sigil.life -= dt;
      if (sigil.life <= 0) {
        sigil.group.visible = false;
        continue;
      }
      const t = 1 - sigil.life / LIFE;
      const open = Math.min(1, t / 0.2);
      const scale = sigil.size * (0.35 + 0.65 * (1 - Math.pow(1 - open, 3)));
      sigil.group.scale.setScalar(scale);
      sigil.spinPhase += dt;

      const fadeIn = Math.min(1, t / 0.07);
      const fadeOut = Math.pow(1 - t, 1.5);
      for (const layer of sigil.layers) {
        layer.mesh.rotation.z = sigil.spinPhase * layer.spin;
        layer.material.opacity = layer.baseOpacity * fadeIn * fadeOut;
      }
    }
  }

  setVisible(visible: boolean) {
    for (const sigil of this.sigils) {
      if (!visible) {
        sigil.life = 0;
        sigil.group.visible = false;
      }
    }
  }

  reset() {
    for (const sigil of this.sigils) {
      sigil.life = 0;
      sigil.group.visible = false;
    }
  }

  private acquire(): Sigil {
    const free = this.sigils.find((sigil) => sigil.life <= 0);
    if (free) return free;
    if (this.sigils.length >= SLOTS) {
      // All busy: recycle whichever is closest to fading out.
      let oldest = this.sigils[0];
      for (const sigil of this.sigils) if (sigil.life < oldest.life) oldest = sigil;
      return oldest;
    }

    const group = new THREE.Group();
    group.visible = false;
    const layers: Layer[] = [];

    for (const spec of LAYERS) {
      const material = new THREE.MeshBasicMaterial({
        map: this.textures[spec.texture],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.scale.setScalar(spec.size);
      mesh.renderOrder = 24;
      group.add(mesh);
      layers.push({ mesh, material, spin: spec.spin, baseOpacity: spec.opacity });
    }

    group.renderOrder = 24;
    this.scene.add(group);
    const sigil: Sigil = { group, layers, life: 0, size: 1, spinPhase: 0 };
    this.sigils.push(sigil);
    return sigil;
  }

  dispose() {
    for (const sigil of this.sigils) {
      this.scene.remove(sigil.group);
      for (const layer of sigil.layers) layer.material.dispose();
    }
    this.sigils.length = 0;
    this.geometry.dispose();
    for (const texture of this.textures) texture.dispose();
  }
}
