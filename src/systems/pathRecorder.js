/**
 * Bounded Player Path Recorder
 *
 * Records player world coordinates and active simulation timestamps into a
 * pre-allocated circular ring buffer (zero per-frame heap allocations) and
 * provides O(log N) linear interpolation for delayed shadow replay.
 */

export const DEFAULT_RECORDER_CONFIG = Object.freeze({
  historyDuration: 4.5, // Seconds of rolling history (>= 3.0s required delay)
  sampleInterval: 1 / 60, // ~60 Hz sample rate independent of display refresh
});

export class PathRecorder {
  /**
   * @param {{
   *   historyDuration?: number,
   *   sampleInterval?: number,
   * }} [config]
   */
  constructor(config = {}) {
    this.historyDuration = Math.max(3.5, config.historyDuration ?? DEFAULT_RECORDER_CONFIG.historyDuration);
    this.sampleInterval = Math.max(0.005, config.sampleInterval ?? DEFAULT_RECORDER_CONFIG.sampleInterval);

    this.capacity = Math.max(64, Math.ceil(this.historyDuration / this.sampleInterval) + 8);
    this.slots = Array.from({ length: this.capacity }, () => ({
      t: 0,
      x: 0,
      y: 0,
      facing: 1,
      animState: 'idle',
    }));

    this.head = 0;
    this.count = 0;
    this.elapsedTime = 0;
    this.lastSampleTime = -Infinity;
  }

  /**
   * Clear all recorded path history and reset active recording clock.
   */
  reset() {
    this.head = 0;
    this.count = 0;
    this.elapsedTime = 0;
    this.lastSampleTime = -Infinity;
  }

  /**
   * Advance active recording clock and record player position into ring buffer.
   * @param {number} dt - Active simulation delta time in seconds.
   * @param {{ x: number, y: number, facing?: number, animState?: string }} playerState
   */
  record(dt, playerState) {
    if (dt < 0 || !playerState) {
      return;
    }

    this.elapsedTime += dt;

    if (this.count === 0) {
      this.#writeSlot(0, this.elapsedTime, playerState);
      this.head = 0;
      this.count = 1;
      this.lastSampleTime = this.elapsedTime;
      return;
    }

    if (this.elapsedTime - this.lastSampleTime < this.sampleInterval) {
      return;
    }

    const writeIndex = (this.head + this.count) % this.capacity;
    this.#writeSlot(writeIndex, this.elapsedTime, playerState);

    if (this.count < this.capacity) {
      this.count += 1;
    } else {
      this.head = (this.head + 1) % this.capacity;
    }

    this.lastSampleTime = this.elapsedTime;
  }

  /**
   * Interpolate player position at targetTime into a caller-supplied sample object.
   * Clamps safely to oldest/newest recorded samples without jumping.
   *
   * @param {number} targetTime
   * @param {{ t: number, x: number, y: number, facing: number, animState: string }} outSample
   * @returns {boolean} True if at least one sample exists.
   */
  sampleAt(targetTime, outSample) {
    if (this.count === 0 || !outSample) {
      return false;
    }

    const oldest = this.slots[this.head];
    if (this.count === 1 || targetTime <= oldest.t) {
      outSample.t = oldest.t;
      outSample.x = oldest.x;
      outSample.y = oldest.y;
      outSample.facing = oldest.facing;
      outSample.animState = oldest.animState;
      return true;
    }

    const newestIdx = (this.head + this.count - 1) % this.capacity;
    const newest = this.slots[newestIdx];
    if (targetTime >= newest.t) {
      outSample.t = newest.t;
      outSample.x = newest.x;
      outSample.y = newest.y;
      outSample.facing = newest.facing;
      outSample.animState = newest.animState;
      return true;
    }

    // Binary search for bracketing samples [lo, lo + 1]
    let lo = 0;
    let hi = this.count - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      const midSlot = this.slots[(this.head + mid) % this.capacity];
      if (midSlot.t <= targetTime) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const a = this.slots[(this.head + lo) % this.capacity];
    const b = this.slots[(this.head + hi) % this.capacity];
    const span = b.t - a.t;
    const alpha = span > 1e-6 ? Math.min(Math.max((targetTime - a.t) / span, 0), 1) : 0;

    outSample.t = targetTime;
    outSample.x = a.x + (b.x - a.x) * alpha;
    outSample.y = a.y + (b.y - a.y) * alpha;
    outSample.facing = alpha < 0.5 ? a.facing : b.facing;
    outSample.animState = alpha < 0.5 ? a.animState : b.animState;

    return true;
  }

  getElapsedTime() {
    return this.elapsedTime;
  }

  getCount() {
    return this.count;
  }

  getCapacity() {
    return this.capacity;
  }

  #writeSlot(index, t, state) {
    const slot = this.slots[index];
    slot.t = t;
    slot.x = state.x;
    slot.y = state.y;
    slot.facing = state.facing ?? 1;
    slot.animState = state.animState ?? 'idle';
  }
}
