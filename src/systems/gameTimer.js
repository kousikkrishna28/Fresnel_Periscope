/**
 * Reusable Level Game Timer (Logic & State Only)
 *
 * Supports both count-up (default) and optional countdown modes, tracks active
 * simulation time cleanly via delta time, pauses/resumes without drift, and
 * stays strictly decoupled from HUD rendering.
 */

export const TIMER_MODES = Object.freeze({
  COUNTUP: 'countup',
  COUNTDOWN: 'countdown',
});

export function formatTimerSeconds(seconds) {
  const whole = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = String(Math.floor(whole / 60)).padStart(2, '0');
  const secs = String(whole % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export class GameTimer {
  /**
   * @param {{
   *   mode?: 'countup' | 'countdown',
   *   durationSeconds?: number,
   *   onExpire?: () => void,
   * }} [options]
   */
  constructor(options = {}) {
    this.mode =
      options.mode === TIMER_MODES.COUNTDOWN ? TIMER_MODES.COUNTDOWN : TIMER_MODES.COUNTUP;
    this.durationSeconds = Math.max(0, Number(options.durationSeconds) || 0);
    this.onExpire = typeof options.onExpire === 'function' ? options.onExpire : null;

    this.elapsedSeconds = 0;
    this.remainingSeconds = this.durationSeconds;
    this.running = true;
    this.paused = false;
    this.expired = false;
  }

  /**
   * Reset timer state for a new level run or restart.
   * @param {{ mode?: 'countup' | 'countdown', durationSeconds?: number }} [overrides]
   */
  reset(overrides = {}) {
    if (overrides.mode) {
      this.mode =
        overrides.mode === TIMER_MODES.COUNTDOWN ? TIMER_MODES.COUNTDOWN : TIMER_MODES.COUNTUP;
    }
    if (overrides.durationSeconds !== undefined) {
      this.durationSeconds = Math.max(0, Number(overrides.durationSeconds) || 0);
    }

    this.elapsedSeconds = 0;
    this.remainingSeconds = this.durationSeconds;
    this.running = true;
    this.paused = false;
    this.expired = false;
  }

  pause() {
    this.paused = true;
  }

  resume() {
    if (this.running && !this.expired) {
      this.paused = false;
    }
  }

  stop() {
    this.running = false;
    this.paused = true;
  }

  /**
   * Advance timer by active simulation delta time.
   * @param {number} dt
   * @returns {boolean} True if countdown expired on this tick.
   */
  update(dt) {
    if (!this.running || this.paused || this.expired || dt <= 0) {
      return false;
    }

    this.elapsedSeconds += dt;

    if (this.mode === TIMER_MODES.COUNTDOWN) {
      this.remainingSeconds = Math.max(0, this.durationSeconds - this.elapsedSeconds);
      if (this.remainingSeconds <= 0) {
        this.remainingSeconds = 0;
        this.expired = true;
        this.running = false;
        this.onExpire?.();
        return true;
      }
    }

    return false;
  }

  getDisplaySeconds() {
    return this.mode === TIMER_MODES.COUNTDOWN ? this.remainingSeconds : this.elapsedSeconds;
  }

  getFormattedTime() {
    return formatTimerSeconds(this.getDisplaySeconds());
  }

  getSnapshot() {
    return {
      mode: this.mode,
      durationSeconds: this.durationSeconds,
      elapsedSeconds: this.elapsedSeconds,
      remainingSeconds: this.remainingSeconds,
      displaySeconds: this.getDisplaySeconds(),
      formatted: this.getFormattedTime(),
      running: this.running,
      paused: this.paused,
      expired: this.expired,
    };
  }
}
