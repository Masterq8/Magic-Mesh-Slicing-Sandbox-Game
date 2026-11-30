import * as THREE from 'three';
import type { EntityMaterial } from '../destruction/DestructionSystem';

interface NoiseOptions {
  type: BiquadFilterType;
  from: number;
  to: number;
  q?: number;
  peak: number;
  attack: number;
  duration: number;
  /** Extra detuned sweep layered on top of the noise. */
  sweep?: { from: number; to: number; peak: number; type: OscillatorType };
}

/**
 * Fully procedural WebAudio sound design: no asset pipeline.
 *
 * The context is created on the first real user gesture (autoplay policy), and
 * every entry point is a silent no-op before that or when audio is switched
 * off, so headless tests never depend on it.
 */
export class AudioManager {
  enabled = true;
  volume = 0.6;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private listener = new THREE.Vector3();
  private chargeVoice: { osc: OscillatorNode; gain: GainNode } | null = null;
  private lastImpact = 0;
  private activeSources = 0;
  /** Contacts collected since the previous frame, used to decide on a rumble. */
  private impactCount = 0;
  private rumbleVoice: { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private rumbleTarget = 0;

  /** Per-material colour: filter shape, sweep and body resonance. */
  private static readonly IMPACT_TONE: Record<
    EntityMaterial,
    { filter: BiquadFilterType; from: number; to: number; q: number; osc: OscillatorType; oscFrom: number; oscTo: number; gain: number }
  > = {
    // Sharp low-mid crack with a short wooden-ish body.
    stone: { filter: 'lowpass', from: 760, to: 300, q: 0.9, osc: 'sine', oscFrom: 132, oscTo: 54, gain: 0.9 },
    // Hollow knock: band-passed noise plus a higher triangle body.
    wood: { filter: 'bandpass', from: 1250, to: 460, q: 2.4, osc: 'triangle', oscFrom: 240, oscTo: 132, gain: 0.75 },
    // Soft dull thud: everything pushed down and slowed.
    soil: { filter: 'lowpass', from: 340, to: 120, q: 0.7, osc: 'sine', oscFrom: 88, oscTo: 38, gain: 1 },
  };

  get ready() {
    return !!this.ctx && !!this.master && this.enabled;
  }

  /** Must be called from a user gesture (pointerdown / keydown). */
  unlock() {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(1.4);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(enabled ? this.volume : 0, this.ctx.currentTime, 0.05);
    }
    if (!enabled) {
      this.stopCharge();
      this.stopRumble();
    }
  }

  setVolume(volume: number) {
    this.volume = THREE.MathUtils.clamp(volume, 0, 1);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.05);
    }
  }

  setListener(position: THREE.Vector3) {
    this.listener.copy(position);
  }

  /** Rising energy hum while the player draws the slash. */
  startCharge() {
    if (!this.ready || !this.ctx || !this.master) return;
    this.stopCharge();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 1.1);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.075, now + 1.05);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    this.chargeVoice = { osc, gain };
  }

  stopCharge() {
    if (!this.chargeVoice || !this.ctx) return;
    const { osc, gain } = this.chargeVoice;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.stop(now + 0.16);
    this.chargeVoice = null;
  }

  /** Air-ripping whoosh plus a low thump when the blade is released. */
  release(strength: number) {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    const power = THREE.MathUtils.clamp(strength, 0.4, 1.6);

    this.playNoise({
      type: 'bandpass',
      from: 520,
      to: 3400,
      q: 1.1,
      peak: 0.24 * power,
      attack: 0.02,
      duration: 0.42,
      sweep: { from: 90, to: 42, peak: 0.2 * power, type: 'sine' },
    });

    const shing = this.ctx.createOscillator();
    shing.type = 'triangle';
    shing.frequency.setValueAtTime(1500, now);
    shing.frequency.exponentialRampToValueAtTime(2800, now + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06 * power, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    shing.connect(gain);
    gain.connect(this.master!);
    shing.start(now);
    shing.stop(now + 0.32);
  }

  /** Stone/steel chirp at the moment the plane bites into geometry. */
  cut(count: number) {
    if (!this.ready) return;
    this.playNoise({
      type: 'highpass',
      from: 2200,
      to: 4200,
      q: 0.7,
      peak: 0.16 + Math.min(count, 4) * 0.03,
      attack: 0.004,
      duration: 0.2,
    });
  }

  /**
   * Debris hitting the ground or another block.
   *
   * Each material gets its own resonance, and a burst of simultaneous high
   * energy contacts is folded into one continuous rumble bed instead of a
   * machine-gun of clicks.
   */
  impact(position: THREE.Vector3, speed: number, material: EntityMaterial = 'stone') {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastImpact < 0.022) {
      this.impactCount++;
      return;
    }

    const distance = position.distanceTo(this.listener);
    const attenuation = Math.max(0, 1 - distance / 60);
    const strength = Math.min(speed / 9, 1);
    const peak = attenuation * attenuation * strength * 0.3;
    if (peak < 0.012) return;
    this.lastImpact = now;
    this.impactCount++;

    const tone = AudioManager.IMPACT_TONE[material];
    this.playNoise({
      type: tone.filter,
      from: tone.from,
      to: tone.to,
      q: tone.q,
      peak: peak * (material === 'soil' ? 0.8 : 1),
      attack: material === 'soil' ? 0.01 : 0.004,
      duration: material === 'wood' ? 0.12 : 0.16,
    });

    const osc = this.ctx.createOscillator();
    osc.type = tone.osc;
    osc.frequency.setValueAtTime(tone.oscFrom, now);
    osc.frequency.exponentialRampToValueAtTime(tone.oscTo, now + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak * tone.gain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  /**
   * Per-frame audio tick: turns a cluster of simultaneous impacts into one
   * decaying low rumble bed. Silent (and allocation free) before unlock.
   */
  update(dt: number) {
    if (!this.ready) {
      this.impactCount = 0;
      return;
    }
    const crowded = this.impactCount >= 5;
    if (crowded) {
      this.rumbleTarget = Math.min(1, this.rumbleTarget + dt * 2.4 + Math.min(this.impactCount, 24) * 0.008);
    } else {
      this.rumbleTarget = Math.max(0, this.rumbleTarget - dt * 1.6);
    }
    this.impactCount = 0;

    if (this.rumbleTarget > 0.002) this.ensureRumble();
    if (!this.rumbleVoice || !this.ctx) return;
    this.rumbleVoice.gain.gain.setTargetAtTime(this.rumbleTarget * 0.085, this.ctx.currentTime, 0.09);
    if (this.rumbleTarget <= 0.002) this.stopRumble();
  }

  private ensureRumble() {
    if (this.rumbleVoice || !this.ctx || !this.master || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    // Two cascaded low-passes keep it below speech and above sub rumble.
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 110;
    filter.Q.value = 0.6;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
    gain.gain.setTargetAtTime(this.rumbleTarget * 0.085, now, 0.12);
    this.rumbleVoice = { source, gain, filter };
  }

  private stopRumble() {
    if (!this.rumbleVoice || !this.ctx) return;
    const { source, gain } = this.rumbleVoice;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.0001, now, 0.12);
    try {
      source.stop(now + 0.4);
    } catch {
      /* already stopped */
    }
    this.rumbleVoice = null;
  }

  private playNoise(options: NoiseOptions) {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    if (this.activeSources > 22) return;
    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = options.type;
    filter.Q.value = options.q ?? 1;
    filter.frequency.setValueAtTime(options.from, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(options.to, 40), now + options.duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(options.peak, 0.0002), now + options.attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    this.activeSources++;
    source.onended = () => {
      this.activeSources = Math.max(0, this.activeSources - 1);
    };
    source.start(now);
    source.stop(now + options.duration + 0.05);

    if (options.sweep) {
      const osc = this.ctx.createOscillator();
      osc.type = options.sweep.type;
      osc.frequency.setValueAtTime(options.sweep.from, now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(options.sweep.to, 20),
        now + options.duration,
      );
      const sweepGain = this.ctx.createGain();
      sweepGain.gain.setValueAtTime(0.0001, now);
      sweepGain.gain.exponentialRampToValueAtTime(
        Math.max(options.sweep.peak, 0.0002),
        now + 0.03,
      );
      sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);
      osc.connect(sweepGain);
      sweepGain.connect(this.master);
      osc.start(now);
      osc.stop(now + options.duration + 0.05);
    }
  }

  private createNoiseBuffer(seconds: number) {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  dispose() {
    this.stopCharge();
    this.stopRumble();
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}
