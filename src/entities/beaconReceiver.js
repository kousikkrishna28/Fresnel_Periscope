/**
 * Beacon Receiver Entity (Logic & State Only)
 *
 * Photo-optical sensor that validates incoming beam intersection and direction.
 * Supports temporary (HOLD) or permanent (LATCH) activation and optional puzzle
 * group membership, kept strictly separate from Canvas rendering.
 */

import { getOrientationVector, normalizePrismOrientation } from './prism.js';

export const DEFAULT_RECEIVER_CONFIG = Object.freeze({
  width: 32,
  height: 32,
  requiredDirection: null, // 0, 90, 180, 270 (beam travel dir) or null for any
  permanent: false, // false = deactivates when beam lost; true = stays active once lit
  active: false,
  puzzleGroupId: 'default',
  label: 'Beacon Receiver',
});

export class BeaconReceiver {
  /**
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   width?: number,
   *   height?: number,
   *   requiredDirection?: number | null,
   *   permanent?: boolean,
   *   active?: boolean,
   *   puzzleGroupId?: string,
   *   label?: string,
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.x = Number(config.x) || 0;
    this.y = Number(config.y) || 0;
    this.width = Math.max(8, config.width ?? DEFAULT_RECEIVER_CONFIG.width);
    this.height = Math.max(8, config.height ?? DEFAULT_RECEIVER_CONFIG.height);

    const rawDir = config.requiredDirection;
    this.requiredDirection =
      rawDir === null || rawDir === undefined
        ? null
        : normalizePrismOrientation(rawDir);

    this.permanent = Boolean(config.permanent ?? DEFAULT_RECEIVER_CONFIG.permanent);
    this.initialActive = Boolean(config.active ?? DEFAULT_RECEIVER_CONFIG.active);
    this.puzzleGroupId = config.puzzleGroupId ?? DEFAULT_RECEIVER_CONFIG.puzzleGroupId;
    this.label = config.label ?? DEFAULT_RECEIVER_CONFIG.label;

    this.active = this.initialActive;
    this.isIlluminated = false;
    this.pulseTime = 0;
  }

  /**
   * Restore initial receiver state on level start or restart.
   */
  reset() {
    this.active = this.initialActive;
    this.isIlluminated = false;
    this.pulseTime = 0;
  }

  /**
   * Return world-space AABB active detection area centered at (x, y).
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getBounds() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      width: this.width,
      height: this.height,
    };
  }

  /**
   * Validate whether an incoming beam unit vector matches requiredDirection.
   * @param {number} dx
   * @param {number} dy
   * @returns {boolean}
   */
  matchesIncomingDirection(dx, dy) {
    if (this.requiredDirection === null) {
      return true;
    }

    const req = getOrientationVector(this.requiredDirection);
    const dot = dx * req.x + dy * req.y;
    return dot >= 0.95;
  }

  /**
   * Update illumination and active state.
   * Deactivates when beam is lost unless permanent is true.
   * @param {boolean} illuminatedValidly
   * @returns {boolean} True if active state changed.
   */
  setIlluminated(illuminatedValidly) {
    const prevActive = this.active;
    this.isIlluminated = Boolean(illuminatedValidly);

    if (this.isIlluminated) {
      this.active = true;
    } else if (!this.permanent) {
      this.active = this.initialActive;
    }

    return this.active !== prevActive;
  }

  /**
   * Advance subtle glow animation timer.
   * @param {number} dt
   */
  update(dt) {
    if (dt > 0) {
      this.pulseTime += dt;
    }
  }

  /**
   * Read-only diagnostic snapshot.
   */
  getSnapshot() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      requiredDirection: this.requiredDirection,
      permanent: this.permanent,
      puzzleGroupId: this.puzzleGroupId,
      active: this.active,
      isIlluminated: this.isIlluminated,
      label: this.label,
    };
  }
}
