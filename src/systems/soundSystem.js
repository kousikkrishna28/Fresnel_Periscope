/**
 * Procedural Web Audio Sound System
 *
 * Synthesizes subtle mechanical, optical, and harmonic coastal sound cues
 * using the browser Web Audio API without external audio assets or dependencies.
 * Safely handles locked AudioContext states and respects Settings volume levels.
 */

export class SoundSystem {
  /**
   * @param {{ musicVolume?: number, sfxVolume?: number }} [options]
   */
  constructor(options = {}) {
    this.ctx = null;
    this.musicVolume = this.#clampVolume(options.musicVolume ?? 70);
    this.sfxVolume = this.#clampVolume(options.sfxVolume ?? 85);
    this.muted = false;
  }

  #clampVolume(percent) {
    return Math.max(0, Math.min(1, Number(percent) / 100 || 0));
  }

  setVolumes({ musicVolume, sfxVolume } = {}) {
    if (musicVolume !== undefined) {
      this.musicVolume = this.#clampVolume(musicVolume);
    }
    if (sfxVolume !== undefined) {
      this.sfxVolume = this.#clampVolume(sfxVolume);
    }
  }

  #ensureContext() {
    if (this.muted || this.sfxVolume <= 0.001) {
      return null;
    }
    if (typeof window === 'undefined') {
      return null;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  #playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.14, gain = 0.12, delay = 0 }) {
    const ctx = this.#ensureContext();
    if (!ctx || ctx.state !== 'running') {
      return;
    }

    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      const peak = Math.max(0.0001, gain * this.sfxVolume);

      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== null && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
      }

      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(peak, start + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // Fail silently if browser blocks audio playback before interaction
    }
  }

  playDoorToggle(isOpen) {
    if (isOpen) {
      this.#playTone({ freq: 140, endFreq: 210, type: 'triangle', duration: 0.16, gain: 0.14 });
    } else {
      this.#playTone({ freq: 190, endFreq: 110, type: 'triangle', duration: 0.16, gain: 0.14 });
    }
  }

  playDoorLocked() {
    this.#playTone({ freq: 130, endFreq: 95, type: 'sawtooth', duration: 0.12, gain: 0.08 });
  }

  playPrismSelect() {
    this.#playTone({ freq: 520, endFreq: 660, type: 'sine', duration: 0.1, gain: 0.08 });
  }

  playPrismRotate() {
    this.#playTone({ freq: 390, endFreq: 585, type: 'triangle', duration: 0.14, gain: 0.11 });
    this.#playTone({ freq: 780, endFreq: 940, type: 'sine', duration: 0.11, gain: 0.06, delay: 0.04 });
  }

  playReceiverActivated() {
    this.#playTone({ freq: 523.25, type: 'sine', duration: 0.22, gain: 0.11 });
    this.#playTone({ freq: 659.25, type: 'sine', duration: 0.26, gain: 0.11, delay: 0.07 });
    this.#playTone({ freq: 783.99, type: 'triangle', duration: 0.32, gain: 0.09, delay: 0.14 });
  }

  playLevelComplete() {
    this.#playTone({ freq: 440, type: 'sine', duration: 0.24, gain: 0.1 });
    this.#playTone({ freq: 554.37, type: 'sine', duration: 0.28, gain: 0.1, delay: 0.09 });
    this.#playTone({ freq: 659.25, type: 'sine', duration: 0.35, gain: 0.11, delay: 0.18 });
    this.#playTone({ freq: 880, type: 'triangle', duration: 0.45, gain: 0.09, delay: 0.28 });
  }

  playShadowWarning() {
    this.#playTone({ freq: 118, endFreq: 86, type: 'sine', duration: 0.22, gain: 0.08 });
  }

  playSentryAlert() {
    this.#playTone({ freq: 620, endFreq: 460, type: 'sawtooth', duration: 0.16, gain: 0.09 });
  }

  destroy() {
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
