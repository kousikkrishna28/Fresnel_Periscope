/**
 * Interactive Door Entity (Logic & State Only)
 *
 * Supports configurable open/closed initial states, locked state,
 * configurable interaction key (default KeyE), proximity checks,
 * self-entrapment protection, and smooth openProgress animation.
 */

import { rectsOverlap } from '../systems/collisionSystem.js';

export const DEFAULT_DOOR_CONFIG = Object.freeze({
  isOpen: false,
  locked: false,
  orientation: 'vertical', // 'vertical' | 'horizontal'
  interactKey: 'KeyE',
  interactMargin: 28,
  animSpeed: 5.5,
  label: 'Bulkhead Door',
});

export class Door {
  /**
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   width: number,
   *   height: number,
   *   isOpen?: boolean,
   *   locked?: boolean,
   *   orientation?: 'vertical' | 'horizontal',
   *   interactKey?: string,
   *   interactMargin?: number,
   *   animSpeed?: number,
   *   label?: string,
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.x = config.x;
    this.y = config.y;
    this.width = config.width;
    this.height = config.height;
    this.orientation = config.orientation ?? DEFAULT_DOOR_CONFIG.orientation;
    this.interactKey = config.interactKey ?? DEFAULT_DOOR_CONFIG.interactKey;
    this.interactMargin = config.interactMargin ?? DEFAULT_DOOR_CONFIG.interactMargin;
    this.animSpeed = config.animSpeed ?? DEFAULT_DOOR_CONFIG.animSpeed;
    this.label = config.label ?? DEFAULT_DOOR_CONFIG.label;

    this.initialOpen = Boolean(config.isOpen ?? DEFAULT_DOOR_CONFIG.isOpen);
    this.initialLocked = Boolean(config.locked ?? DEFAULT_DOOR_CONFIG.locked);

    this.isOpen = this.initialOpen;
    this.locked = this.initialLocked;
    this.openProgress = this.isOpen ? 1 : 0;
  }

  /**
   * Reset door back to its configured initial state.
   */
  reset() {
    this.isOpen = this.initialOpen;
    this.locked = this.initialLocked;
    this.openProgress = this.isOpen ? 1 : 0;
  }

  /**
   * Return world-space AABB for collision and overlap checks.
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
   * Return active solid collider when closed, or null when open.
   */
  getCollider() {
    if (this.isOpen) {
      return null;
    }
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      label: this.label,
    };
  }

  /**
   * Check whether the player AABB is close enough to interact with this door.
   * @param {{ x: number, y: number, width: number, height: number }} playerBounds
   * @returns {boolean}
   */
  isPlayerNearby(playerBounds) {
    const m = this.interactMargin;
    const interactZone = {
      x: this.x - m,
      y: this.y - m,
      width: this.width + m * 2,
      height: this.height + m * 2,
    };
    return rectsOverlap(playerBounds, interactZone);
  }

  /**
   * Check if closing the door right now would trap the player inside the doorway.
   * @param {{ x: number, y: number, width: number, height: number }} playerBounds
   * @returns {boolean}
   */
  isBlockedByPlayer(playerBounds) {
    return this.isOpen && rectsOverlap(playerBounds, this.getBounds());
  }

  /**
   * Toggle open/closed state if unlocked and not obstructed by the player.
   * @param {{ x: number, y: number, width: number, height: number }} [playerBounds]
   * @returns {boolean} True if state changed.
   */
  toggle(playerBounds = null) {
    if (this.locked) {
      return false;
    }

    if (this.isOpen && playerBounds && this.isBlockedByPlayer(playerBounds)) {
      return false;
    }

    this.isOpen = !this.isOpen;
    return true;
  }

  /**
   * Explicitly set open/closed state (useful for future optical/switch triggers).
   * @param {boolean} open
   */
  setOpen(open) {
    this.isOpen = Boolean(open);
  }

  /**
   * Advance smooth visual slide animation.
   * @param {number} dt
   */
  update(dt) {
    if (dt <= 0) {
      return;
    }
    const target = this.isOpen ? 1 : 0;
    if (this.openProgress < target) {
      this.openProgress = Math.min(1, this.openProgress + this.animSpeed * dt);
    } else if (this.openProgress > target) {
      this.openProgress = Math.max(0, this.openProgress - this.animSpeed * dt);
    }
  }
}
