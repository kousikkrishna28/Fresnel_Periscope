/**
 * Game Rendering Loop
 *
 * Drives requestAnimationFrame with clamped delta-time calculation and
 * keeps update(dt) strictly separated from render().
 */

export class GameLoop {
  /**
   * @param {{
   *   onUpdate: (dt: number) => void,
   *   onRender: () => void,
   *   maxDeltaSeconds?: number
   * }} options
   */
  constructor({ onUpdate, onRender, maxDeltaSeconds = 0.05 }) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
    this.maxDeltaSeconds = maxDeltaSeconds;

    this.rafId = null;
    this.isRunning = false;
    this.lastTimestamp = 0;

    this.handleFrame = (timestamp) => this.#tick(timestamp);
    this.handleVisibilityChange = () => this.#onVisibilityChange();
  }

  /**
   * Start the animation loop cleanly.
   */
  start() {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.lastTimestamp = performance.now();
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.rafId = window.requestAnimationFrame(this.handleFrame);
  }

  /**
   * Stop the animation loop and clean up listeners.
   */
  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  #onVisibilityChange() {
    if (!document.hidden) {
      // Reset frame clock when returning to tab to prevent dt spikes
      this.lastTimestamp = performance.now();
    }
  }

  /**
   * @param {number} timestamp
   */
  #tick(timestamp) {
    if (!this.isRunning) {
      return;
    }

    const rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    const dt = Math.min(rawDt, this.maxDeltaSeconds);

    this.onUpdate(dt);
    this.onRender();

    this.rafId = window.requestAnimationFrame(this.handleFrame);
  }
}
