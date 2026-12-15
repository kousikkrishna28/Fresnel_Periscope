/**
 * Prism Stalk Entity (Logic, Orientation State & Rotation Animation)
 *
 * Represents a reusable optical Fresnel prism stalk in 1280x720 logical coordinates.
 * Stores orientation as a structured 0..3 step index (0°, 90°, 180°, 270°),
 * keeps final orientation accurate during smooth rotation animations, and
 * enforces active/selection/range rules independently from rendering.
 */

export const PRISM_ORIENTATIONS = Object.freeze([0, 90, 180, 270]);

export const DEFAULT_PRISM_CONFIG = Object.freeze({
  width: 32,
  height: 48,
  orientation: 0,
  interactionRange: 56,
  rotationDuration: 0.18, // Seconds per 90° clockwise step
  active: true,
  interactKey: 'KeyE',
  label: 'Fresnel Prism',
});

/**
 * Normalize degrees to a 0..3 integer orientation step (0=0°, 1=90°, 2=180°, 3=270°).
 * @param {number} degrees
 * @returns {number}
 */
export function normalizePrismOrientationIndex(degrees) {
  if (!Number.isFinite(degrees)) {
    return 0;
  }
  return ((Math.round(degrees / 90) % 4) + 4) % 4;
}

/**
 * Normalize an angle in degrees to one of the four valid orientations: 0, 90, 180, 270.
 * @param {number} degrees
 * @returns {number}
 */
export function normalizePrismOrientation(degrees) {
  return PRISM_ORIENTATIONS[normalizePrismOrientationIndex(degrees)];
}

/**
 * Convert a prism orientation (0, 90, 180, 270) into a unit direction vector.
 * Ready for Phase 13 light-beam reflection.
 * @param {number} orientation
 * @returns {{ x: number, y: number }}
 */
export function getOrientationVector(orientation) {
  const index = normalizePrismOrientationIndex(orientation);
  switch (index) {
    case 1:
      return { x: 0, y: 1 };
    case 2:
      return { x: -1, y: 0 };
    case 3:
      return { x: 0, y: -1 };
    case 0:
    default:
      return { x: 1, y: 0 };
  }
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

export class Prism {
  /**
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   width?: number,
   *   height?: number,
   *   orientation?: number,
   *   interactionRange?: number,
   *   rotationDuration?: number,
   *   active?: boolean,
   *   interactKey?: string,
   *   label?: string,
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.x = config.x;
    this.y = config.y;
    this.width = config.width ?? DEFAULT_PRISM_CONFIG.width;
    this.height = config.height ?? DEFAULT_PRISM_CONFIG.height;
    this.interactionRange =
      config.interactionRange ?? DEFAULT_PRISM_CONFIG.interactionRange;
    this.rotationDuration = Math.max(
      0.01,
      config.rotationDuration ?? DEFAULT_PRISM_CONFIG.rotationDuration
    );
    this.interactKey = config.interactKey ?? DEFAULT_PRISM_CONFIG.interactKey;
    this.label = config.label ?? DEFAULT_PRISM_CONFIG.label;

    this.initialOrientationIndex = normalizePrismOrientationIndex(
      config.orientation ?? DEFAULT_PRISM_CONFIG.orientation
    );
    this.initialActive = Boolean(config.active ?? DEFAULT_PRISM_CONFIG.active);

    this.orientationIndex = this.initialOrientationIndex;
    this.orientation = PRISM_ORIENTATIONS[this.orientationIndex];
    this.active = this.initialActive;
    this.selected = false;

    // Animation & visual feedback state
    this.visualAngle = this.orientation;
    this.animStartAngle = this.orientation;
    this.animTargetAngle = this.orientation;
    this.animElapsed = 0;
    this.isRotating = false;
    this.completionFlash = 0;
    this.pulseTime = 0;
  }

  /**
   * Restore initial orientation, active state, animation, and clear selection.
   */
  reset() {
    this.orientationIndex = this.initialOrientationIndex;
    this.orientation = PRISM_ORIENTATIONS[this.orientationIndex];
    this.active = this.initialActive;
    this.selected = false;

    this.visualAngle = this.orientation;
    this.animStartAngle = this.orientation;
    this.animTargetAngle = this.orientation;
    this.animElapsed = 0;
    this.isRotating = false;
    this.completionFlash = 0;
    this.pulseTime = 0;
  }

  /**
   * Return world-space bounding box centered at (x, y).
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
   * Structured orientation index (0=0°, 1=90°, 2=180°, 3=270°).
   * @returns {number}
   */
  getOrientationIndex() {
    return this.orientationIndex;
  }

  /**
   * Final logical orientation in degrees (0, 90, 180, or 270).
   * Remains accurate even while the rotation animation is playing.
   * @returns {number}
   */
  getOrientationDegrees() {
    return this.orientation;
  }

  /**
   * Unit direction vector for the prism's logical orientation (Phase 13 ready).
   * @returns {{ x: number, y: number }}
   */
  getDirectionVector() {
    return getOrientationVector(this.orientation);
  }

  /**
   * Set orientation immediately while enforcing valid 0/90/180/270 steps.
   * @param {number} degrees
   */
  setOrientation(degrees) {
    this.orientationIndex = normalizePrismOrientationIndex(degrees);
    this.orientation = PRISM_ORIENTATIONS[this.orientationIndex];
    this.visualAngle = this.orientation;
    this.animStartAngle = this.orientation;
    this.animTargetAngle = this.orientation;
    this.animElapsed = 0;
    this.isRotating = false;
  }

  /**
   * Enable or disable this prism stalk.
   * @param {boolean} active
   */
  setActive(active) {
    this.active = Boolean(active);
    if (!this.active) {
      this.selected = false;
    }
  }

  /**
   * Select or deselect this prism.
   * @param {boolean} selected
   */
  setSelected(selected) {
    this.selected = this.active && Boolean(selected);
  }

  /**
   * Check whether the player's bounding center is within interaction range.
   * @param {{ x: number, y: number, width: number, height: number }} playerBounds
   * @returns {boolean}
   */
  isPlayerNearby(playerBounds) {
    const pcx = playerBounds.x + playerBounds.width / 2;
    const pcy = playerBounds.y + playerBounds.height / 2;
    const dist = Math.hypot(pcx - this.x, pcy - this.y);
    return dist <= this.interactionRange;
  }

  /**
   * Check whether this prism can currently be rotated by the player.
   * @param {{ x: number, y: number, width: number, height: number } | null} [playerBounds]
   * @returns {boolean}
   */
  canRotate(playerBounds = null) {
    if (!this.active || !this.selected) {
      return false;
    }
    if (playerBounds && !this.isPlayerNearby(playerBounds)) {
      return false;
    }
    return true;
  }

  /**
   * Advance the prism 90° clockwise (0 -> 90 -> 180 -> 270 -> 0).
   * Stored orientation updates immediately; visual angle tweens smoothly.
   * @returns {boolean} True if rotation started.
   */
  rotateClockwise() {
    if (!this.active) {
      return false;
    }

    const baseTarget = this.isRotating ? this.animTargetAngle : this.orientation;
    this.orientationIndex = (this.orientationIndex + 1) % PRISM_ORIENTATIONS.length;
    this.orientation = PRISM_ORIENTATIONS[this.orientationIndex];

    this.animStartAngle = this.visualAngle;
    this.animTargetAngle = baseTarget + 90;
    this.animElapsed = 0;
    this.isRotating = true;

    return true;
  }

  /**
   * Advance rotation tween, completion pulse, and ambient selection timer.
   * @param {number} dt - Delta time in seconds.
   */
  update(dt) {
    if (dt <= 0) {
      return;
    }

    this.pulseTime += dt;

    if (this.isRotating) {
      this.animElapsed += dt;
      const rawT = this.animElapsed / this.rotationDuration;
      const t = rawT >= 1 - 1e-6 ? 1 : Math.min(1, rawT);
      const eased = easeOutCubic(t);
      this.visualAngle =
        this.animStartAngle + (this.animTargetAngle - this.animStartAngle) * eased;

      if (t >= 1) {
        this.isRotating = false;
        this.visualAngle = this.orientation;
        this.animStartAngle = this.orientation;
        this.animTargetAngle = this.orientation;
        this.animElapsed = 0;
        this.completionFlash = 1;
      }
    }

    if (this.completionFlash > 0) {
      this.completionFlash = Math.max(0, this.completionFlash - dt * 2.4);
    }
  }

  /**
   * Read-only snapshot for diagnostics, HUD, and Phase 13 raycasting.
   */
  getSnapshot() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      orientationIndex: this.orientationIndex,
      orientation: this.orientation,
      visualAngle: this.visualAngle,
      isRotating: this.isRotating,
      direction: this.getDirectionVector(),
      interactionRange: this.interactionRange,
      active: this.active,
      selected: this.selected,
      label: this.label,
    };
  }
}
