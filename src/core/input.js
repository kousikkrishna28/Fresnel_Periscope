/**
 * Centralized Keyboard & Navigation Input Controller
 *
 * Handles:
 * - Escape to pause/resume during gameplay or back out of sub-menus
 * - ArrowUp / ArrowDown focus navigation within the active screen
 * - Enter to activate focused buttons cleanly
 * - Temporary development test shortcuts (F8 Game Over, F9 Victory)
 * - Preventing conflicting browser scroll / button double-activation
 */

import { GAME_STATES } from './stateManager.js';

export class InputController {
  /**
   * @param {{
   *   getState: () => string | null,
   *   onPauseToggle: () => void,
   *   onBackToMenu: () => void,
   *   onDevGameOver: () => void,
   *   onDevVictory: () => void,
   *   getFocusableControls: () => HTMLElement[],
   * }} callbacks
   */
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.isAttached = false;
    this.handleKeyDown = (event) => this.#onKeyDown(event);
  }

  init() {
    if (this.isAttached) {
      return;
    }
    window.addEventListener('keydown', this.handleKeyDown);
    this.isAttached = true;
  }

  destroy() {
    if (!this.isAttached) {
      return;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    this.isAttached = false;
  }

  /**
   * @param {KeyboardEvent} event
   */
  #onKeyDown(event) {
    const state = this.callbacks.getState();
    if (!state) {
      return;
    }

    // Escape: Pause / Resume in gameplay, Back in Settings/Credits
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED) {
        this.callbacks.onPauseToggle();
      } else if (state === GAME_STATES.SETTINGS || state === GAME_STATES.CREDITS) {
        this.callbacks.onBackToMenu();
      }
      return;
    }

    // Temporary Phase 05 dev-only state triggers while PLAYING
    if (state === GAME_STATES.PLAYING) {
      if (event.key === 'F8') {
        event.preventDefault();
        this.callbacks.onDevGameOver();
        return;
      }
      if (event.key === 'F9') {
        event.preventDefault();
        this.callbacks.onDevVictory();
        return;
      }
    }

    // ArrowUp / ArrowDown navigation across active screen controls
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const controls = this.callbacks.getFocusableControls();
      if (controls.length === 0) {
        return;
      }

      event.preventDefault();
      const currentIndex = controls.indexOf(document.activeElement);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex =
        currentIndex === -1
          ? 0
          : (currentIndex + delta + controls.length) % controls.length;

      controls[nextIndex].focus();
      return;
    }

    // Prevent Space from scrolling page when not typing in an input
    if (event.key === ' ') {
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'BUTTON' && activeTag !== 'INPUT') {
        event.preventDefault();
      }
      return;
    }

    // Enter activates focused button (or focuses first control if none focused)
    if (event.key === 'Enter') {
      const controls = this.callbacks.getFocusableControls();
      if (controls.length === 0) {
        return;
      }

      const active = document.activeElement;
      if (active && controls.includes(active) && active.tagName === 'BUTTON') {
        event.preventDefault();
        active.click();
      } else if (!active || !controls.includes(active)) {
        event.preventDefault();
        controls[0].focus();
      }
    }
  }
}
