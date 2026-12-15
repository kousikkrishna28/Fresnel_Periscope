/**
 * Prism Stalk Entity (Logic & State Only)
 *
 * Represents a reusable optical Fresnel prism stalk placed in 1280x720 logical
 * world coordinates. Stores orientation (0, 90, 180, 270), interaction range,
 * active/inactive state, and selection status separately from rendering.
 */

export const PRISM_ORIENTATIONS = Object.freeze([0, 90, 180, 270]);

export const DEFAULT_PRISM_CONFIG = Object.freeze({
  width: 32,
  height: 48,
  orientation: 0,
  interactionRange: 56,
  active: true,
  interactKey: 'KeyE',
  label: 'Fresnel Prism',
});

/**
 * Normalize an angle in degrees to one of the four valid orientations: 0, 90, 180, 270.
 * @param {number} degrees
 * @returns {number}
 */
export function normalizePrismOrientation(degrees) {
  if (!Number.isFinite(degrees)) {
    return 0;
  }
  const wrapped = ((Math.round(degrees / 90) * 90) % 360 + 360) % 360;
  return PRISM_ORIENTATIONS.includes(wrapped) ? wrapped : 0;
}

/**
 * Convert a prism orientation (0, 90, 180, 270) into a unit direction vector.
 * Prepared for Phase 12 rotation and Phase 13 light reflection.
 * @param {number} orientation
 * @returns {{ x: number, y: number }}
 */
export function getOrientationVector(orientation) {
  const normalized = normalizePrismOrientation(orientation);
  switch (normalized) {
    case 90:
      return { x: 0, y: 1 };
    case 180:
      return { x: -1, y: 0 };
    case 270:
      return { x: 0, y: -1 };
    case 0:
    default:
      return { x: 1, y: 0 };
  }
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
    this.interactKey = config.interactKey ?? DEFAULT_PRISM_CONFIG.interactKey;
    this.label = config.label ?? DEFAULT_PRISM_CONFIG.label;

    this.initialOrientation = normalizePrismOrientation(
      config.orientation ?? DEFAULT_PRISM_CONFIG.orientation
    );
    this.initialActive = Boolean(config.active ?? DEFAULT_PRISM_CONFIG.active);

    this.orientation = this.initialOrientation;
    this.active = this.initialActive;
    this.selected = false;
    this.pulseTime = 0;
  }

  /**
   * Restore initial orientation, active state, and clear selection.
   */
  reset() {
    this.orientation = this.initialOrientation;
    this.active = this.initialActive;
    this.selected = false;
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
   * Update orientation while enforcing valid 0/90/180/270 steps.
   * @param {number} degrees
   */
  setOrientation(degrees) {
    this.orientation = normalizePrismOrientation(degrees);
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
   * Check whether the player's bounding center is within this prism's interaction range.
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
   * Advance subtle animation clock for active/selected highlights.
   * @param {number} dt
   */
  update(dt) {
    if (dt > 0) {
      this.pulseTime += dt;
    }
  }

  /**
   * Read-only snapshot for diagnostics, Phase 12 rotation, and Phase 13 raycasting.
   */
  getSnapshot() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      orientation: this.orientation,
      direction: getOrientationVector(this.orientation),
      interactionRange: this.interactionRange,
      active: this.active,
      selected: this.selected,
      label: this.label,
    };
  }
}
