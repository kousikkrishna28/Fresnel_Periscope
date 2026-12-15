/**
 * Centralized Audio Manager
 *
 * Manages Master, Music/Ambience, and SFX volumes, Mute state, localStorage
 * persistence, browser autoplay unlock, pause/resume attenuation, cooldown
 * throttling, procedural Web Audio synthesis, and graceful fallback for any
 * optional external audio assets.
 */

const SETTINGS_STORAGE_KEY = 'fresnel_periscope_audio_settings_v1';

export const DEFAULT_AUDIO_SETTINGS = Object.freeze({
  masterVolume: 85,
  musicVolume: 70,
  sfxVolume: 85,
  muted: false,
  effectsEnabled: true,
});

function clampPercent(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.max(0, Math.min(100, Math.round(n)));
}

export class AudioManager {
  /**
   * @param {{
   *   masterVolume?: number,
   *   musicVolume?: number,
   *   sfxVolume?: number,
   *   muted?: boolean,
   *   storageKey?: string,
   * }} [options]
   */
  constructor(options = {}) {
    this.storageKey = options.storageKey ?? SETTINGS_STORAGE_KEY;
    this.settings = this.#loadSavedSettings(options);

    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.ambienceNodes = null;
    this.ambienceTargetFactor = 0; // 0 in menus/paused, 1 in active PLAYING
    this.isPaused = false;
    this.unlocked = false;

    this.loadedAssets = new Map();
    this.lastPlayedAt = new Map();
    this.handleVisibilityChange = () => this.#onVisibilityChange();
    this.visibilityBound = false;
  }

  #loadSavedSettings(overrides) {
    let saved = {};
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            saved = parsed;
          }
        }
      } catch {
        // Ignore blocked or malformed storage cleanly
      }
    }

    return {
      masterVolume: clampPercent(
        overrides.masterVolume ?? saved.masterVolume,
        DEFAULT_AUDIO_SETTINGS.masterVolume
      ),
      musicVolume: clampPercent(
        overrides.musicVolume ?? saved.musicVolume,
        DEFAULT_AUDIO_SETTINGS.musicVolume
      ),
      sfxVolume: clampPercent(
        overrides.sfxVolume ?? saved.sfxVolume,
        DEFAULT_AUDIO_SETTINGS.sfxVolume
      ),
      muted: Boolean(overrides.muted ?? saved.muted ?? DEFAULT_AUDIO_SETTINGS.muted),
      effectsEnabled: Boolean(
        overrides.effectsEnabled ?? saved.effectsEnabled ?? DEFAULT_AUDIO_SETTINGS.effectsEnabled
      ),
    };
  }

  #persistSettings() {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(this.settings));
    } catch {
      // Fail gracefully if storage quota/sandbox forbids writes
    }
  }

  getSettings() {
    return { ...this.settings };
  }

  setSettings(next = {}) {
    if (next.masterVolume !== undefined) {
      this.settings.masterVolume = clampPercent(next.masterVolume, this.settings.masterVolume);
    }
    if (next.musicVolume !== undefined) {
      this.settings.musicVolume = clampPercent(next.musicVolume, this.settings.musicVolume);
    }
    if (next.sfxVolume !== undefined) {
      this.settings.sfxVolume = clampPercent(next.sfxVolume, this.settings.sfxVolume);
    }
    if (next.muted !== undefined) {
      this.settings.muted = Boolean(next.muted);
    }
    if (next.effectsEnabled !== undefined) {
      this.settings.effectsEnabled = Boolean(next.effectsEnabled);
    }

    this.#persistSettings();
    this.#applyGainLevels();
    return this.getSettings();
  }

  resetSettings() {
    this.settings = { ...DEFAULT_AUDIO_SETTINGS };
    this.#persistSettings();
    this.#applyGainLevels();
    return this.getSettings();
  }

  toggleMute() {
    return this.setSettings({ muted: !this.settings.muted });
  }

  setMuted(muted) {
    return this.setSettings({ muted: Boolean(muted) });
  }

  /**
   * Initialize and unlock Web Audio cleanly after a user gesture.
   */
  unlock() {
    if (typeof window === 'undefined') {
      return false;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return false;
    }

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        return false;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.unlocked = true;
    if (typeof document !== 'undefined' && !this.visibilityBound) {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityBound = true;
    }
    this.#ensureAmbienceBed();
    this.#applyGainLevels();
    return true;
  }

  #onVisibilityChange() {
    if (!this.ctx || typeof document === 'undefined') {
      return;
    }
    if (document.hidden) {
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (!this.isPaused && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Gracefully attempt to preload an optional external audio file without throwing
   * or emitting console errors if missing.
   * @param {string} key
   * @param {string} url
   */
  async loadAsset(key, url) {
    if (!this.unlock() || !this.ctx || typeof fetch !== 'function') {
      return false;
    }
    try {
      const resp = await fetch(url);
      if (!resp.ok) {
        return false;
      }
      const arr = await resp.arrayBuffer();
      const buffer = await this.ctx.decodeAudioData(arr);
      this.loadedAssets.set(key, buffer);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Control coastal background ambience playback state across GameState transitions.
   * @param {{ playing?: boolean, paused?: boolean }} state
   */
  setPlaybackState({ playing = false, paused = false } = {}) {
    this.isPaused = Boolean(paused);
    if (this.isPaused) {
      this.ambienceTargetFactor = 0;
    } else if (playing) {
      this.ambienceTargetFactor = 1;
    } else {
      // Very gentle low presence in Title/Settings/Credits, silent on pause
      this.ambienceTargetFactor = 0.28;
    }
    this.#applyGainLevels();
  }

  #getEffectiveMaster() {
    return this.settings.muted ? 0 : this.settings.masterVolume / 100;
  }

  #getEffectiveMusic() {
    return this.#getEffectiveMaster() * (this.settings.musicVolume / 100);
  }

  #getEffectiveSfx() {
    return this.#getEffectiveMaster() * (this.settings.sfxVolume / 100);
  }

  #applyGainLevels() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const master = this.#getEffectiveMaster();
    const music = (this.settings.musicVolume / 100) * this.ambienceTargetFactor;
    const sfx = this.settings.sfxVolume / 100;

    try {
      this.masterGain.gain.setTargetAtTime(master, now, 0.04);
      this.musicGain.gain.setTargetAtTime(music, now, 0.14);
      this.sfxGain.gain.setTargetAtTime(sfx, now, 0.03);
    } catch {
      // Ignore closed context
    }
  }

  #ensureAmbienceBed() {
    if (this.ambienceNodes || !this.ctx || !this.musicGain) {
      return;
    }

    try {
      const ctx = this.ctx;

      // Subtle lighthouse low coastal drone (two detuned low sine waves)
      const droneA = ctx.createOscillator();
      const droneB = ctx.createOscillator();
      const droneGain = ctx.createGain();
      droneA.type = 'sine';
      droneB.type = 'triangle';
      droneA.frequency.value = 55; // A1 coastal resonance
      droneB.frequency.value = 82.41; // E2 fifth
      droneGain.gain.value = 0.035;

      // Procedural 2-second brown-noise ocean surf loop filtered softly
      const sampleRate = ctx.sampleRate || 44100;
      const frameCount = sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, frameCount, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < frameCount; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 1.8;
      }

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;

      const surfGain = ctx.createGain();
      surfGain.gain.value = 0.04;

      droneA.connect(droneGain);
      droneB.connect(droneGain);
      droneGain.connect(this.musicGain);

      noiseSrc.connect(filter);
      filter.connect(surfGain);
      surfGain.connect(this.musicGain);

      droneA.start();
      droneB.start();
      noiseSrc.start();

      this.ambienceNodes = { droneA, droneB, noiseSrc, droneGain, surfGain };
    } catch {
      this.ambienceNodes = null;
    }
  }

  #canPlayCue(key, cooldownMs) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayedAt.get(key) ?? -Infinity;
    if (nowMs - prev < cooldownMs) {
      return false;
    }
    this.lastPlayedAt.set(key, nowMs);
    return true;
  }

  #playTone({
    freq = 440,
    endFreq = null,
    type = 'sine',
    duration = 0.14,
    gain = 0.12,
    delay = 0,
  }) {
    if (this.#getEffectiveSfx() <= 0.001) {
      return;
    }
    if (!this.unlock() || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') {
      return;
    }

    try {
      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      const peak = Math.max(0.0001, gain);

      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== null && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
      }

      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(peak, start + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(amp);
      amp.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // Ignore audio scheduling failure gracefully
    }
  }

  playFootstep() {
    if (this.isPaused || !this.#canPlayCue('footstep', 230)) {
      return;
    }
    const pitchJitter = 92 + Math.random() * 18;
    this.#playTone({ freq: pitchJitter, endFreq: 54, type: 'triangle', duration: 0.06, gain: 0.055 });
  }

  playDoorToggle(isOpen) {
    if (!this.#canPlayCue('door', 140)) {
      return;
    }
    if (isOpen) {
      this.#playTone({ freq: 140, endFreq: 225, type: 'triangle', duration: 0.17, gain: 0.14 });
    } else {
      this.#playTone({ freq: 205, endFreq: 108, type: 'triangle', duration: 0.17, gain: 0.14 });
    }
  }

  playDoorLocked() {
    if (!this.#canPlayCue('doorLocked', 240)) {
      return;
    }
    this.#playTone({ freq: 130, endFreq: 90, type: 'sawtooth', duration: 0.12, gain: 0.08 });
  }

  playPrismSelect() {
    if (!this.#canPlayCue('prismSelect', 120)) {
      return;
    }
    this.#playTone({ freq: 520, endFreq: 660, type: 'sine', duration: 0.1, gain: 0.08 });
  }

  playPrismRotate() {
    if (!this.#canPlayCue('prismRotate', 110)) {
      return;
    }
    this.#playTone({ freq: 390, endFreq: 585, type: 'triangle', duration: 0.14, gain: 0.11 });
    this.#playTone({ freq: 780, endFreq: 960, type: 'sine', duration: 0.11, gain: 0.06, delay: 0.04 });
  }

  playBeamActivate() {
    if (!this.#canPlayCue('beamActivate', 280)) {
      return;
    }
    this.#playTone({ freq: 330, endFreq: 495, type: 'sine', duration: 0.2, gain: 0.075 });
  }

  playReceiverActivated() {
    if (!this.#canPlayCue('receiver', 220)) {
      return;
    }
    this.#playTone({ freq: 523.25, type: 'sine', duration: 0.22, gain: 0.11 });
    this.#playTone({ freq: 659.25, type: 'sine', duration: 0.26, gain: 0.11, delay: 0.07 });
    this.#playTone({ freq: 783.99, type: 'triangle', duration: 0.32, gain: 0.09, delay: 0.14 });
  }

  playPuzzleComplete() {
    if (!this.#canPlayCue('puzzle', 400)) {
      return;
    }
    this.#playTone({ freq: 587.33, type: 'sine', duration: 0.25, gain: 0.1 });
    this.#playTone({ freq: 880, type: 'triangle', duration: 0.34, gain: 0.09, delay: 0.1 });
  }

  playShadowWarning(isDanger = false) {
    if (!this.#canPlayCue('shadowWarn', 750)) {
      return;
    }
    this.#playTone({
      freq: isDanger ? 142 : 114,
      endFreq: isDanger ? 92 : 82,
      type: 'sine',
      duration: 0.24,
      gain: isDanger ? 0.1 : 0.075,
    });
  }

  playSentryAlert() {
    if (!this.#canPlayCue('sentryAlert', 550)) {
      return;
    }
    this.#playTone({ freq: 640, endFreq: 470, type: 'sawtooth', duration: 0.17, gain: 0.095 });
  }

  playLevelComplete() {
    if (!this.#canPlayCue('levelComplete', 500)) {
      return;
    }
    this.#playTone({ freq: 440, type: 'sine', duration: 0.24, gain: 0.1 });
    this.#playTone({ freq: 554.37, type: 'sine', duration: 0.28, gain: 0.1, delay: 0.09 });
    this.#playTone({ freq: 659.25, type: 'sine', duration: 0.35, gain: 0.11, delay: 0.18 });
    this.#playTone({ freq: 880, type: 'triangle', duration: 0.45, gain: 0.09, delay: 0.28 });
  }

  playMenuAction(kind = 'click') {
    if (!this.#canPlayCue(`menu-${kind}`, 75)) {
      return;
    }
    if (kind === 'focus') {
      this.#playTone({ freq: 420, endFreq: 480, type: 'sine', duration: 0.045, gain: 0.035 });
    } else {
      this.#playTone({ freq: 480, endFreq: 620, type: 'triangle', duration: 0.08, gain: 0.065 });
    }
  }

  destroy() {
    if (typeof document !== 'undefined' && this.visibilityBound) {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityBound = false;
    }
    if (this.ambienceNodes) {
      try {
        this.ambienceNodes.droneA.stop();
        this.ambienceNodes.droneB.stop();
        this.ambienceNodes.noiseSrc.stop();
      } catch {
        // Ignore already stopped
      }
      this.ambienceNodes = null;
    }
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.loadedAssets.clear();
  }
}
