/**
 * Level Exit Zone Entity (Logic & State Only)
 *
 * Defines configurable rectangular exit regions that trigger level completion
 * only when active and overlapped by the player's collision bounds.
 */

import { rectsOverlap } from '../systems/collisionSystem.js';

export class ExitZone {
  /**
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   width: number,
   *   height: number,
   *   active?: boolean,
   *   label?: string,
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.x = config.x;
    this.y = config.y;
    this.width = config.width;
    this.height = config.height;
    this.initialActive = Boolean(config.active ?? true);
    this.active = this.initialActive;
    this.label = config.label ?? 'Level Exit';
  }

  /**
   * Restore initial activation state on level start or restart.
   */
  reset() {
    this.active = this.initialActive;
  }

  /**
   * Enable or lock this exit zone dynamically.
   * @param {boolean} active
   */
  setActive(active) {
    this.active = Boolean(active);
  }

  /**
   * Return world-space AABB rectangle.
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getBounds() {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
    };
  }

  /**
   * Check whether the player AABB overlaps this exit zone.
   * @param {{ x: number, y: number, width: number, height: number }} playerBounds
   * @returns {boolean}
   */
  containsPlayer(playerBounds) {
    return rectsOverlap(playerBounds, this.getBounds());
  }

  /**
   * Return true only if this exit is active and entered by the player.
   * @param {{ x: number, y: number, width: number, height: number }} playerBounds
   * @returns {boolean}
   */
  checkTrigger(playerBounds) {
    return this.active && this.containsPlayer(playerBounds);
  }
}
