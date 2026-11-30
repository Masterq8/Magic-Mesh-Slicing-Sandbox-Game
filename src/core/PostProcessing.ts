import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

const SLASH_MAX = 20;

const composerFragment = /* glsl */ `
  #define SLASH_MAX 20
  uniform sampler2D tDiffuse;
  uniform float uPulse;
  uniform float uAberration;
  uniform float uWarp;
  uniform float uVignette;
  uniform vec3 uTint;
  uniform vec2 uResolution;
  uniform vec2 uSlashPts[SLASH_MAX];
  uniform float uSlashCount;
  uniform float uSlashStrength;
  uniform float uDistortion;
  varying vec2 vUv;

  /**
   * Local refraction around the drawn stroke: every pixel measures its distance
   * to the screen-space polyline and is pushed away from the closest point on
   * it. The falloff keeps the effect hugging the slash instead of smearing the
   * whole frame, so the cut geometry underneath stays fully readable.
   */
  vec2 slashBend(vec2 pPx, out float influence) {
    influence = 0.0;
    if (uSlashCount < 0.5) return vec2(0.0);

    vec2 closest = uSlashPts[0] * uResolution;
    float best = length(pPx - closest);

    if (uSlashCount >= 1.5) {
      vec2 prev = closest;
      for (int i = 1; i < SLASH_MAX; i++) {
        if (float(i) >= uSlashCount) break;
        vec2 cur = uSlashPts[i] * uResolution;
        vec2 seg = cur - prev;
        float len2 = max(dot(seg, seg), 1e-3);
        float t = clamp(dot(pPx - prev, seg) / len2, 0.0, 1.0);
        vec2 proj = prev + seg * t;
        float d = length(pPx - proj);
        if (d < best) {
          best = d;
          closest = proj;
        }
        prev = cur;
      }
    }

    // Square-normalised so the refraction band keeps the same visual width on
    // 4K / high-DPR viewports instead of shrinking with the short edge.
    float radius = min(uResolution.x, uResolution.y) * 0.065;
    influence = exp(-(best * best) / (radius * radius));
    return normalize(pPx - closest + vec2(1e-4));  }

  void main() {
    vec2 centered = vUv - 0.5;
    float r2 = dot(centered, centered);
    vec2 dir = normalize(centered + vec2(1e-5));

    // Barrel warp that gets stronger for a split second after the slash, so the
    // world visibly "flexes" instead of the cut being covered by particles.
    float warp = uWarp * (1.0 + uPulse * 3.6);
    vec2 uv = vUv + centered * r2 * warp;

    vec3 color;
    if (uPulse < 0.004) {
      float shift = uAberration * (0.35 + r2 * 1.8);
      color.r = texture2D(tDiffuse, uv + dir * shift).r;
      color.g = texture2D(tDiffuse, uv).g;
      color.b = texture2D(tDiffuse, uv - dir * shift).b;
    } else {
      // Radial smear: six taps pulled toward the screen centre.
      color = vec3(0.0);
      float total = 0.0;
      float shift = (uAberration + uPulse * 0.005) * (0.35 + r2 * 1.8);
      for (int i = 0; i < 6; i++) {
        float t = float(i) / 5.0;
        float scale = mix(1.0, 0.92, t * uPulse);
        vec2 suv = 0.5 + (uv - 0.5) * scale;
        color.r += texture2D(tDiffuse, suv + dir * shift).r;
        color.g += texture2D(tDiffuse, suv).g;
        color.b += texture2D(tDiffuse, suv - dir * shift).b;
        total += 1.0;
      }
      color /= total;
    }

    // Local space refraction along the drawn stroke.
    if (uSlashStrength > 0.003) {
      float influence;
      vec2 bendDir = slashBend(vUv * uResolution, influence);
      float falloff = pow(influence, 1.45);
      float bend = falloff * uSlashStrength * uDistortion;
      vec2 offset = bendDir * bend * 0.024;
      float chroma = bend * 0.0035;
      vec2 suv = uv + offset;
      vec3 refracted;
      refracted.r = texture2D(tDiffuse, suv + bendDir * chroma).r;
      refracted.g = texture2D(tDiffuse, suv).g;
      refracted.b = texture2D(tDiffuse, suv - bendDir * chroma).b;
      color = mix(color, refracted, clamp(bend * 2.4, 0.0, 1.0));
      // Torn-space violet shimmer hugging the blade, additive only.
      color += vec3(0.28, 0.16, 0.5) * pow(influence, 3.0) * bend * 0.2;
    }

    // Purple-black space tint with a golden bloom on the impact frame.
    color = mix(color, color * vec3(0.9, 0.84, 1.08), uPulse * 0.45);
    color += uTint * uPulse * 0.12;

    float vignette = smoothstep(0.95, 0.22, length(centered) * 1.3);
    color *= mix(1.0, vignette, uVignette);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const composerVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export interface PostFxSettings {
  enabled: boolean;
  bloom: number;
  aberration: number;
  warp: number;
  vignette: number;
  /** Global multiplier for the slash-local distortion. */
  distortion: number;
}

/**
 * Tone-mapped render path: scene -> bloom -> screen-space magic distortion ->
 * sRGB output -> FXAA. The distortion is a plain fullscreen shader, so nothing
 * it does can alter the geometry that was actually cut.
 *
 * `enabled = false` falls straight back to a normal forward render, which is the
 * "one switch off" path used to prove slicing and physics do not depend on FX.
 */
export class PostProcessing {
  readonly settings: PostFxSettings = {
    enabled: true,
    bloom: 0.12,
    aberration: 0.0009,
    warp: 0.12,
    vignette: 0.26,
    distortion: 1,
  };

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private composer: EffectComposer;
  private magicPass: ShaderPass;
  private bloomPass: UnrealBloomPass;
  private fxaaPass: ShaderPass;
  private pulseLevel = 0;
  private elapsed = 0;

  private slashPts: THREE.Vector2[] = [];
  private slashCount = 0;
  private slashStrength = 0;
  private slashTarget = 0;

  /** Live strength of the stroke-local distortion (0 when idle). */
  get distortionStrength() {
    return this.slashStrength;
  }

  get distortionPoints() {
    return this.slashCount;
  }

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0,
      0.6,
      1.12,
    );
    this.composer.addPass(this.bloomPass);

    this.slashPts = Array.from({ length: SLASH_MAX }, () => new THREE.Vector2());

    this.magicPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uPulse: { value: 0 },
        uAberration: { value: this.settings.aberration },
        uWarp: { value: this.settings.warp },
        uVignette: { value: this.settings.vignette },
        uTint: { value: new THREE.Color(0xffcf87) },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uSlashPts: { value: this.slashPts },
        uSlashCount: { value: 0 },
        uSlashStrength: { value: 0 },
        uDistortion: { value: this.settings.distortion },
      },
      vertexShader: composerVertex,
      fragmentShader: composerFragment,
    });
    this.composer.addPass(this.magicPass);

    this.composer.addPass(new OutputPass());

    this.fxaaPass = new ShaderPass(FXAAShader);
    this.composer.addPass(this.fxaaPass);

    this.applySettings();
    this.updateFxaaResolution();
    window.addEventListener('resize', this.handleResize);
  }

  setEnabled(enabled: boolean) {
    this.settings.enabled = enabled;
    if (!enabled) {
      this.pulseLevel = 0;
      this.clearSlash();
      this.slashStrength = 0;
      this.magicPass.uniforms.uSlashStrength.value = 0;
    }
  }

  /**
   * Screen-space polyline the blade is currently sweeping. The distortion is
   * purely a fullscreen refraction, so it can never hide the geometry that was
   * actually cut. Points are in CSS pixels (same space as pointer events).
   */
  setSlash(points: ReadonlyArray<{ x: number; y: number }>, strength: number) {
    if (!this.settings.enabled || points.length === 0) return;
    const count = Math.min(points.length, SLASH_MAX);
    const last = points.length - 1;
    for (let i = 0; i < count; i++) {
      const src = points[count === 1 ? 0 : Math.round((i / (count - 1)) * last)];
      this.slashPts[i].set(src.x / window.innerWidth, 1 - src.y / window.innerHeight);
    }
    this.slashCount = count;
    this.magicPass.uniforms.uSlashCount.value = count;
    this.slashTarget = Math.min(1.5, Math.max(0, strength));
  }

  /** Fades the distortion out; points are kept so the last frame can linger. */
  clearSlash() {
    this.slashTarget = 0;
  }

  /** Called on a slash release; decays over a few frames. */
  pulse(strength: number) {
    if (!this.settings.enabled) return;
    this.pulseLevel = Math.min(1, Math.max(this.pulseLevel, strength));
  }

  applySettings() {
    this.bloomPass.strength = this.settings.bloom;
    this.magicPass.uniforms.uAberration.value = this.settings.aberration;
    this.magicPass.uniforms.uWarp.value = this.settings.warp;
    this.magicPass.uniforms.uVignette.value = this.settings.vignette;
    this.magicPass.uniforms.uDistortion.value = this.settings.distortion;
  }

  render(dt: number) {
    if (!this.settings.enabled) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.elapsed += dt;
    this.pulseLevel = Math.max(0, this.pulseLevel - dt * 3.2);
    this.magicPass.uniforms.uPulse.value = this.pulseLevel;

    // Fast attack while drawing, softer release so the bent space relaxes.
    this.slashStrength += (this.slashTarget - this.slashStrength) * Math.min(1, dt * 10);
    if (this.slashTarget === 0 && this.slashStrength < 0.004) this.slashStrength = 0;
    this.magicPass.uniforms.uSlashStrength.value = this.slashStrength;

    this.composer.render(dt);
  }

  private updateFxaaResolution() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.fxaaPass.material.uniforms.resolution.value.set(1 / size.x, 1 / size.y);
  }

  private handleResize = () => {
    this.composer.setSize(window.innerWidth, window.innerHeight);
    this.bloomPass.setSize(window.innerWidth, window.innerHeight);
    this.magicPass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    this.updateFxaaResolution();
  };

  dispose() {
    window.removeEventListener('resize', this.handleResize);
    this.composer.dispose();
  }
}
