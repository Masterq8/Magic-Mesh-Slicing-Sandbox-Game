import type { CastInputProvider, PointerSample } from '../input/InputTypes';
import type { CleaveSpell } from './CleaveSpell';

/**
 * Binds a cast input provider to the active spell.
 *
 * Providers are hot-swappable: switching between the mouse and the MediaPipe
 * hand is a `setProvider` call, and the spell never learns which one it is
 * talking to.
 */
export class SpellManager {
  private enabled = false;

  constructor(
    private spell: CleaveSpell,
    private provider: CastInputProvider,
  ) {
    this.bind(provider);
  }

  get activeProvider() {
    return this.provider;
  }

  setProvider(provider: CastInputProvider) {
    if (provider === this.provider) return;
    // Let the outgoing provider finish/cancel cleanly before its handlers are
    // detached, otherwise a half-drawn stroke would leak into the new one.
    this.provider.setEnabled(false);
    this.unbind(this.provider);
    this.provider = provider;
    this.bind(provider);
    provider.setEnabled(this.enabled);
    if (!this.enabled) this.spell.cancel();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.provider.setEnabled(enabled);
    if (!enabled) this.spell.cancel();
  }

  get isCasting() {
    return this.spell.isCasting;
  }

  private bind(provider: CastInputProvider) {
    provider.onCastStart = (sample: PointerSample) => this.spell.startCast(sample);
    provider.onCastMove = (sample: PointerSample) => this.spell.updateCast(sample);
    provider.onCastEnd = (sample: PointerSample) => {
      this.spell.releaseCast(sample);
    };
    provider.onCastCancel = () => this.spell.cancel();
  }

  private unbind(provider: CastInputProvider) {
    provider.onCastStart = undefined;
    provider.onCastMove = undefined;
    provider.onCastEnd = undefined;
    provider.onCastCancel = undefined;
  }
}
