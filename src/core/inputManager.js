/**
 * Reusable Keyboard & Mouse Input Manager
 *
 * Responsibilities:
 * - Track held, newly pressed, and released keys without duplicate listeners.
 * - Support WASD and Arrow keys as movement inputs (ready for Phase 07+).
 * - Track mouse position in logical 1280x720 canvas coordinates and mouse clicks.
 * - Handle Escape pause/resume and menu keyboard navigation safely.
 * - Clear held inputs on window focus loss, visibility loss, and state changes.
 */

import { GAME_STATES } from './stateManager.js';
import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from './viewport.js';

const KEY_ALIASES = Object.freeze({
  w: 'KeyW',
  a: 'KeyA',
  s: 'KeyS',
  d: 'KeyD',
  q: 'KeyQ',
  e: 'KeyE',
  r: 'KeyR',
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  space: 'Space',
  ' ': 'Space',
  escape: 'Escape',
  enter: 'Enter',
});

const GAMEPLAY_PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

function normalizeKeyCode(keyOrCode) {
  if (!keyOrCode) {
    return '';
  }
  const lower = keyOrCode.toLowerCase();
  return KEY_ALIASES[lower] ?? keyOrCode;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export class InputManager {
  /**
   * @param {{
   *   canvas: HTMLCanvasElement,
   *   viewport: import('./viewport.js').Viewport,
   *   getState: () => string | null,
   *   onPauseToggle: () => void,
   *   onBackToMenu: () => void,
   *   onDevGameOver: () => void,
   *   onDevVictory: () => void,
   *   getFocusableControls: () => HTMLElement[],
   * }} options
   */
  constructor(options) {
    this.canvas = options.canvas;
    this.viewport = options.viewport;
    this.getState = options.getState;
    this.onPauseToggle = options.onPauseToggle;
    this.onBackToMenu = options.onBackToMenu;
    this.onDevGameOver = options.onDevGameOver;
    this.onDevVictory = options.onDevVictory;
    this.getFocusableControls = options.getFocusableControls;

    this.isInitialized = false;

    // Keyboard state
    this.heldKeys = new Set();
    this.pressedKeys = new Set();
    this.releasedKeys = new Set();

    // Mouse state (in 1280x720 logical coordinates)
    this.mouse = {
      x: 0,
      y: 0,
      insideCanvas: false,
      buttonsHeld: new Set(),
      buttonsPressed: new Set(),
      clicked: false,
      lastClick: null,
    };

    // Bound listener references to guarantee clean removal & prevent duplicates
    this.handleKeyDown = (event) => this.#onKeyDown(event);
    this.handleKeyUp = (event) => this.#onKeyUp(event);
    this.handleWindowBlur = () => this.clearHeldInputs();
    this.handleVisibilityChange = () => {
      if (document.hidden) {
        this.clearHeldInputs();
      }
    };
    this.handleMouseMove = (event) => this.#onMouseMove(event);
    this.handleMouseDown = (event) => this.#onMouseDown(event);
    this.handleMouseUp = (event) => this.#onMouseUp(event);
    this.handleCanvasClick = (event) => this.#onCanvasClick(event);
    this.handleMouseLeave = () => {
      this.mouse.insideCanvas = false;
    };
  }

  /**
   * Attach keyboard, mouse, and focus-safety listeners once.
   */
  init() {
    if (this.isInitialized) {
      return;
    }

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('mouseup', this.handleMouseUp);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    if (this.canvas) {
      this.canvas.addEventListener('mousemove', this.handleMouseMove);
      this.canvas.addEventListener('mousedown', this.handleMouseDown);
      this.canvas.addEventListener('click', this.handleCanvasClick);
      this.canvas.addEventListener('mouseleave', this.handleMouseLeave);
    }

    this.isInitialized = true;
  }

  /**
   * Detach all listeners and clear held input state.
   */
  destroy() {
    if (!this.isInitialized) {
      return;
    }

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    if (this.canvas) {
      this.canvas.removeEventListener('mousemove', this.handleMouseMove);
      this.canvas.removeEventListener('mousedown', this.handleMouseDown);
      this.canvas.removeEventListener('click', this.handleCanvasClick);
      this.canvas.removeEventListener('mouseleave', this.handleMouseLeave);
    }

    this.clearHeldInputs();
    this.isInitialized = false;
  }

  /**
   * Clear single-frame transient flags at the end of each game loop update tick.
   */
  endFrame() {
    this.pressedKeys.clear();
    this.releasedKeys.clear();
    this.mouse.buttonsPressed.clear();
    this.mouse.clicked = false;
  }

  /**
   * Reset all held and transient inputs (on blur, visibility loss, or state change).
   */
  clearHeldInputs() {
    this.heldKeys.clear();
    this.pressedKeys.clear();
    this.releasedKeys.clear();
    this.mouse.buttonsHeld.clear();
    this.mouse.buttonsPressed.clear();
    this.mouse.clicked = false;
  }

  /**
   * Check if a key (code or alias like 'KeyW', 'w', 'ArrowUp') is currently held.
   * @param {string} keyOrCode
   * @returns {boolean}
   */
  isKeyHeld(keyOrCode) {
    return this.heldKeys.has(normalizeKeyCode(keyOrCode));
  }

  /**
   * Check if a key was newly pressed during the current frame.
   * @param {string} keyOrCode
   * @returns {boolean}
   */
  isKeyPressed(keyOrCode) {
    return this.pressedKeys.has(normalizeKeyCode(keyOrCode));
  }

  /**
   * Check if a key was released during the current frame.
   * @param {string} keyOrCode
   * @returns {boolean}
   */
  isKeyReleased(keyOrCode) {
    return this.releasedKeys.has(normalizeKeyCode(keyOrCode));
  }

  /**
   * Compute directional intent from WASD and Arrow keys without moving anything yet.
   * @returns {{ x: number, y: number }}
   */
  getMovementVector() {
    const left = this.isKeyHeld('KeyA') || this.isKeyHeld('ArrowLeft') ? 1 : 0;
    const right = this.isKeyHeld('KeyD') || this.isKeyHeld('ArrowRight') ? 1 : 0;
    const up = this.isKeyHeld('KeyW') || this.isKeyHeld('ArrowUp') ? 1 : 0;
    const down = this.isKeyHeld('KeyS') || this.isKeyHeld('ArrowDown') ? 1 : 0;

    return {
      x: right - left,
      y: down - up,
    };
  }

  /**
   * Return current mouse pointer position in 1280x720 logical coordinates.
   * @returns {{ x: number, y: number, insideCanvas: boolean }}
   */
  getMousePosition() {
    return {
      x: this.mouse.x,
      y: this.mouse.y,
      insideCanvas: this.mouse.insideCanvas,
    };
  }

  /**
   * Check if the canvas was clicked during the current frame.
   * @returns {boolean}
   */
  wasMouseClicked() {
    return this.mouse.clicked;
  }

  /**
   * Check if a mouse button (0=left, 1=middle, 2=right) is currently held.
   * @param {number} [button]
   * @returns {boolean}
   */
  isMouseButtonHeld(button = 0) {
    return this.mouse.buttonsHeld.has(button);
  }

  /**
   * Check if a mouse button was newly pressed during the current frame.
   * @param {number} [button]
   * @returns {boolean}
   */
  isMouseButtonPressed(button = 0) {
    return this.mouse.buttonsPressed.has(button);
  }

  /**
   * Return a read-only snapshot of current keyboard and mouse states for diagnostics.
   */
  getSnapshot() {
    return {
      heldKeys: Array.from(this.heldKeys),
      pressedKeys: Array.from(this.pressedKeys),
      releasedKeys: Array.from(this.releasedKeys),
      movement: this.getMovementVector(),
      mouse: {
        x: this.mouse.x,
        y: this.mouse.y,
        insideCanvas: this.mouse.insideCanvas,
        buttonsHeld: Array.from(this.mouse.buttonsHeld),
        clicked: this.mouse.clicked,
        lastClick: this.mouse.lastClick ? { ...this.mouse.lastClick } : null,
      },
    };
  }

  /**
   * @param {KeyboardEvent} event
   */
  #onKeyDown(event) {
    const state = this.getState();
    const code = event.code || normalizeKeyCode(event.key);

    // Do not hijack browser/system modifier shortcuts (Ctrl+R, Alt+Tab, etc.)
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    // Track held & newly pressed keys (ignoring auto-repeat for pressedKeys)
    if (code) {
      if (!event.repeat && !this.heldKeys.has(code)) {
        this.pressedKeys.add(code);
      }
      this.heldKeys.add(code);
    }

    if (!state) {
      return;
    }

    // Escape: Pause / Resume during gameplay, or Back in Settings / Instructions / Level Select / Credits
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED) {
        this.onPauseToggle();
      } else if (
        state === GAME_STATES.SETTINGS ||
        state === GAME_STATES.INSTRUCTIONS ||
        state === GAME_STATES.LEVEL_SELECT ||
        state === GAME_STATES.CREDITS
      ) {
        this.onBackToMenu();
      }
      return;
    }

    if (state === GAME_STATES.PLAYING) {
      if (GAMEPLAY_PREVENT_DEFAULT_CODES.has(code)) {
        event.preventDefault();
      }

      if (event.key === 'F8') {
        event.preventDefault();
        this.onDevGameOver();
        return;
      }

      if (event.key === 'F9') {
        event.preventDefault();
        this.onDevVictory();
        return;
      }
      return;
    }

    // Menu keyboard navigation (MAIN_MENU, PAUSED, GAME_OVER, VICTORY, SETTINGS, CREDITS)
    this.#handleMenuNavigation(event);
  }

  /**
   * @param {KeyboardEvent} event
   */
  #onKeyUp(event) {
    const code = event.code || normalizeKeyCode(event.key);
    if (!code) {
      return;
    }

    if (this.heldKeys.has(code)) {
      this.heldKeys.delete(code);
      this.releasedKeys.add(code);
    }
  }

  /**
   * @param {KeyboardEvent} event
   */
  #handleMenuNavigation(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const controls = this.getFocusableControls();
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

    if (event.key === ' ') {
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'BUTTON' && activeTag !== 'INPUT') {
        event.preventDefault();
      }
      return;
    }

    if (event.key === 'Enter') {
      const controls = this.getFocusableControls();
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

  /**
   * @param {MouseEvent} event
   */
  #updateLogicalMouse(event) {
    if (!this.viewport || !this.canvas) {
      return;
    }

    const pos = this.viewport.screenToLogical(event.clientX, event.clientY);
    this.mouse.x = clamp(Math.round(pos.x * 100) / 100, 0, LOGICAL_WIDTH);
    this.mouse.y = clamp(Math.round(pos.y * 100) / 100, 0, LOGICAL_HEIGHT);
    this.mouse.insideCanvas =
      pos.x >= 0 && pos.x <= LOGICAL_WIDTH && pos.y >= 0 && pos.y <= LOGICAL_HEIGHT;
  }

  /**
   * @param {MouseEvent} event
   */
  #onMouseMove(event) {
    this.#updateLogicalMouse(event);
  }

  /**
   * @param {MouseEvent} event
   */
  #onMouseDown(event) {
    this.#updateLogicalMouse(event);
    if (!this.mouse.buttonsHeld.has(event.button)) {
      this.mouse.buttonsPressed.add(event.button);
    }
    this.mouse.buttonsHeld.add(event.button);
  }

  /**
   * @param {MouseEvent} event
   */
  #onMouseUp(event) {
    if (this.mouse.buttonsHeld.has(event.button)) {
      this.mouse.buttonsHeld.delete(event.button);
    }
  }

  /**
   * @param {MouseEvent} event
   */
  #onCanvasClick(event) {
    this.#updateLogicalMouse(event);
    this.mouse.clicked = true;
    this.mouse.lastClick = {
      x: this.mouse.x,
      y: this.mouse.y,
      button: event.button,
      timestamp: performance.now(),
    };
  }
}
