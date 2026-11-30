import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';

export type ProceduralTextureKey =
  | 'brick'
  | 'stone'
  | 'wood'
  | 'plaster'
  | 'roof'
  | 'grass'
  | 'soil';

const SIZE = 256;

/** Deterministic PRNG so every reload produces the same materials. */
function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Draws a filled circle, repeating it across the canvas border so the texture
 * tiles without a visible seam.
 */
function wrappedCircle(
  ctx: CanvasRenderingContext2D,
  size: number,
  x: number,
  y: number,
  radius: number,
  fill: string,
) {
  ctx.fillStyle = fill;
  const xs = x < radius ? [x, x + size] : x > size - radius ? [x, x - size] : [x];
  const ys = y < radius ? [y, y + size] : y > size - radius ? [y, y - size] : [y];
  for (const px of xs) {
    for (const py of ys) {
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function speckles(
  ctx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  count: number,
  min: number,
  max: number,
  alpha: number,
  maxRadius: number,
) {
  for (let i = 0; i < count; i++) {
    const v = Math.round((min + rand() * (max - min)) * 255);
    wrappedCircle(
      ctx,
      size,
      rand() * size,
      rand() * size,
      0.5 + rand() * maxRadius,
      `rgba(${v},${v},${v},${alpha * (0.4 + rand() * 0.6)})`,
    );
  }
}

type Painter = (ctx: CanvasRenderingContext2D, size: number, rand: () => number) => void;

interface NoiseLayer {
  cellsX: number;
  cellsY: number;
  amplitude: number;
}

/**
 * Tileable value noise: the lattice wraps at the texture border, so every layer
 * repeats seamlessly.
 */
function tileNoise(
  size: number,
  cellsX: number,
  cellsY: number,
  rand: () => number,
): Float32Array {
  const lattice = new Float32Array(cellsX * cellsY);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
  const out = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cellsY;
    const y0 = Math.floor(fy) % cellsY;
    const y1 = (y0 + 1) % cellsY;
    const rawY = fy - Math.floor(fy);
    const ty = rawY * rawY * (3 - 2 * rawY);
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cellsX;
      const x0 = Math.floor(fx) % cellsX;
      const x1 = (x0 + 1) % cellsX;
      const rawX = fx - Math.floor(fx);
      const tx = rawX * rawX * (3 - 2 * rawX);

      const a = lattice[y0 * cellsX + x0];
      const b = lattice[y0 * cellsX + x1];
      const c = lattice[y1 * cellsX + x0];
      const d = lattice[y1 * cellsX + x1];
      const top = a + (b - a) * tx;
      const bottom = c + (d - c) * tx;
      out[y * size + x] = top + (bottom - top) * ty;
    }
  }
  return out;
}

/**
 * Fills the canvas with fractal grain. This is what makes a beige box read as
 * sandstone instead of plastic: several octaves of noise at different scales,
 * summed around a light grey base so the material colour still shows through.
 */
function paintNoise(
  ctx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  layers: NoiseLayer[],
  base: number,
) {
  const image = ctx.createImageData(size, size);
  const data = image.data;
  const fields = layers.map((layer) => tileNoise(size, layer.cellsX, layer.cellsY, rand));

  for (let i = 0; i < size * size; i++) {
    let v = base;
    for (let l = 0; l < fields.length; l++) {
      v += (fields[l][i] - 0.5) * 2 * layers[l].amplitude;
    }
    const value = Math.max(0, Math.min(255, Math.round(v * 255)));
    data[i * 4] = value;
    data[i * 4 + 1] = value;
    data[i * 4 + 2] = value;
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * Greyscale detail layers. The factories keep owning the hue (their palette
 * colour multiplies the map), so the same sheet can serve sandstone, brick and
 * plaster without tinting them.
 */
const PAINTERS: Record<ProceduralTextureKey, Painter> = {
  /** Fired clay: broad colour drift and sand grain. */
  brick: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 5, cellsY: 5, amplitude: 0.09 },
        { cellsX: 20, cellsY: 20, amplitude: 0.07 },
        { cellsX: 90, cellsY: 90, amplitude: 0.05 },
      ],
      0.92,
    );
    speckles(ctx, size, rand, 700, 0.6, 0.95, 0.22, 1.3);
    ctx.strokeStyle = 'rgba(120,110,96,0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + (rand() - 0.5) * 8, size * 0.7, y + (rand() - 0.5) * 8, size, y);
      ctx.stroke();
    }
  },

  /** Rough ashlar: coarse blotches, gravel grain and a few hairline cracks. */
  stone: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 3, cellsY: 3, amplitude: 0.13 },
        { cellsX: 11, cellsY: 11, amplitude: 0.08 },
        { cellsX: 44, cellsY: 44, amplitude: 0.06 },
      ],
      0.9,
    );
    speckles(ctx, size, rand, 1100, 0.58, 0.95, 0.24, 1.4);
    ctx.strokeStyle = 'rgba(92,86,76,0.14)';
    for (let i = 0; i < 8; i++) {
      ctx.lineWidth = 0.6 + rand() * 0.6;
      let x = rand() * size;
      let y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rand() - 0.5) * 30;
        y += (rand() - 0.5) * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },

  /** Timber: grain running along U, one knot, a little weathering. */
  wood: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 3, cellsY: 22, amplitude: 0.14 },
        { cellsX: 9, cellsY: 60, amplitude: 0.09 },
        { cellsX: 34, cellsY: 120, amplitude: 0.05 },
      ],
      0.9,
    );
    // Horizontal grain: lines of constant V read as fibres along the beam.
    for (let i = 0; i < 130; i++) {
      const v = 0.62 + rand() * 0.34;
      const shade = Math.round(v * 255);
      const y = rand() * size;
      const amp = 1 + rand() * 3.5;
      ctx.strokeStyle = `rgba(${shade},${Math.round(shade * 0.94)},${Math.round(shade * 0.85)},${0.1 + rand() * 0.2})`;
      ctx.lineWidth = 0.6 + rand() * 1.4;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        const wobble = Math.sin((x / size) * Math.PI * 2 * (1 + Math.floor(rand() * 2)) + i) * amp;
        if (x === 0) ctx.moveTo(x, y + wobble);
        else ctx.lineTo(x, y + wobble);
      }
      ctx.stroke();
    }
    // Knot.
    const kx = size * (0.2 + rand() * 0.6);
    const ky = size * (0.2 + rand() * 0.6);
    for (let r = 11; r > 0; r -= 2) {
      ctx.strokeStyle = `rgba(${105 + r * 4},${84 + r * 3},${60 + r * 2},0.22)`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 0.7, r, 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  },

  /** Lime plaster: almost white with fine tooth and soft damp patches. */
  plaster: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 4, cellsY: 4, amplitude: 0.05 },
        { cellsX: 26, cellsY: 26, amplitude: 0.05 },
        { cellsX: 120, cellsY: 120, amplitude: 0.04 },
      ],
      0.95,
    );
  },

  /** Fired roof tiles: overlapping rows with per-tile shade variation. */
  roof: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 6, cellsY: 6, amplitude: 0.1 },
        { cellsX: 26, cellsY: 26, amplitude: 0.07 },
        { cellsX: 90, cellsY: 90, amplitude: 0.04 },
      ],
      0.9,
    );
    const rows = 8;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = r % 2 === 0 ? 0 : rowH * 0.5;
      for (let c = -1; c < 9; c++) {
        const x = c * rowH + offset;
        const v = Math.round(205 + rand() * 50);
        ctx.fillStyle = `rgba(${v},${v - 6},${v - 14},0.4)`;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, rowH - 2, rowH - 2, 4);
        ctx.fill();
      }
      // Shadow line under each course.
      ctx.fillStyle = 'rgba(60,50,42,0.2)';
      ctx.fillRect(0, y + rowH - 2, size, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(0, y + 1, size, 1.5);
    }
  },

  /** Meadow skin: light blade mottling, multiplied by the hill vertex colours. */
  grass: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 7, cellsY: 7, amplitude: 0.09 },
        { cellsX: 28, cellsY: 28, amplitude: 0.09 },
        { cellsX: 110, cellsY: 110, amplitude: 0.05 },
      ],
      0.94,
    );
    for (let i = 0; i < 2600; i++) {
      const v = Math.round(170 + rand() * 85);
      ctx.fillStyle = `rgba(${v},${v + 4},${v - 8},0.28)`;
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillRect(x, y, 1.6, 2 + rand() * 4);
    }
  },

  /** Cross-section soil: gravel, roots and damp clods. */
  soil: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 4, cellsY: 4, amplitude: 0.15 },
        { cellsX: 15, cellsY: 15, amplitude: 0.1 },
        { cellsX: 60, cellsY: 60, amplitude: 0.07 },
      ],
      0.9,
    );
    for (let i = 0; i < 260; i++) {
      const v = Math.round(115 + rand() * 95);
      wrappedCircle(ctx, size, rand() * size, rand() * size, 0.8 + rand() * 2.6, `rgba(${v},${v - 6},${v - 12},0.3)`);
    }
    ctx.strokeStyle = 'rgba(96,78,58,0.14)';
    for (let i = 0; i < 26; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.lineWidth = 0.8 + rand();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 20, y + (rand() - 0.5) * 20);
      ctx.stroke();
    }
  },
};

/**
 * Canvas-painted surface detail for the procedurally generated architecture and
 * terrain. Textures are cached and registered with the ResourceManager so a
 * scene reset can dispose them.
 */
export class ProceduralTextures {
  private cache = new Map<ProceduralTextureKey, THREE.Texture>();

  constructor(private resources: ResourceManager) {}

  get(key: ProceduralTextureKey): THREE.Texture {
    const cached = this.cache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;
    PAINTERS[key](ctx, SIZE, rng(0x9e3779b9 ^ key.length * 7919));

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.name = `procedural-${key}`;
    this.resources.trackTexture(texture);
    this.cache.set(key, texture);
    return texture;
  }

  dispose() {
    for (const texture of this.cache.values()) texture.dispose();
    this.cache.clear();
  }
}
