/**
 * Centralized Game State Manager
 *
 * Manages state registration, transition validation, lifecycle hooks
 * (enter / exit / update / render), and prevents invalid state transitions.
 */

export const GAME_STATES = Object.freeze({
  MAIN_MENU: 'MAIN_MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY',
  SETTINGS: 'SETTINGS',
  INSTRUCTIONS: 'INSTRUCTIONS',
  LEVEL_SELECT: 'LEVEL_SELECT',
  CREDITS: 'CREDITS',
});

export const ALLOWED_TRANSITIONS = Object.freeze({
  [GAME_STATES.MAIN_MENU]: new Set([
    GAME_STATES.PLAYING,
    GAME_STATES.SETTINGS,
    GAME_STATES.INSTRUCTIONS,
    GAME_STATES.LEVEL_SELECT,
    GAME_STATES.CREDITS,
  ]),
  [GAME_STATES.SETTINGS]: new Set([GAME_STATES.MAIN_MENU]),
  [GAME_STATES.INSTRUCTIONS]: new Set([GAME_STATES.MAIN_MENU]),
  [GAME_STATES.LEVEL_SELECT]: new Set([GAME_STATES.MAIN_MENU, GAME_STATES.PLAYING]),
  [GAME_STATES.CREDITS]: new Set([GAME_STATES.MAIN_MENU]),
  [GAME_STATES.PLAYING]: new Set([
    GAME_STATES.PAUSED,
    GAME_STATES.GAME_OVER,
    GAME_STATES.VICTORY,
    GAME_STATES.MAIN_MENU,
  ]),
  [GAME_STATES.PAUSED]: new Set([GAME_STATES.PLAYING, GAME_STATES.MAIN_MENU]),
  [GAME_STATES.GAME_OVER]: new Set([GAME_STATES.PLAYING, GAME_STATES.MAIN_MENU]),
  [GAME_STATES.VICTORY]: new Set([GAME_STATES.PLAYING, GAME_STATES.MAIN_MENU]),
});

const VALID_STATE_SET = new Set(Object.values(GAME_STATES));

export class StateManager {
  /**
   * @param {{ onStateChange?: (next: string, prev: string | null, payload: object) => void }} [options]
   */
  constructor(options = {}) {
    this.handlers = new Map();
    this.currentState = null;
    this.previousState = null;
    this.isTransitioning = false;
    this.onStateChange = options.onStateChange ?? null;
  }

  /**
   * Register lifecycle callbacks for a specific state.
   * @param {string} stateName
   * @param {{
   *   enter?: (prevState: string | null, payload: object) => void,
   *   exit?: (nextState: string, payload: object) => void,
   *   update?: (dt: number) => void,
   *   render?: (ctx: CanvasRenderingContext2D) => void,
   * }} handler
   */
  register(stateName, handler) {
    if (!VALID_STATE_SET.has(stateName)) {
      throw new Error(`[StateManager] Unknown state: ${stateName}`);
    }
    this.handlers.set(stateName, handler);
  }

  /**
   * Enter the initial game state.
   * @param {string} [initialState]
   * @param {object} [payload]
   * @returns {boolean}
   */
  start(initialState = GAME_STATES.MAIN_MENU, payload = {}) {
    if (this.currentState !== null) {
      return false;
    }

    if (!VALID_STATE_SET.has(initialState) || !this.handlers.has(initialState)) {
      console.error(`[StateManager] Cannot start unregistered state: ${initialState}`);
      return false;
    }

    this.currentState = initialState;
    this.previousState = null;

    const handler = this.handlers.get(initialState);
    handler.enter?.(null, payload);
    this.onStateChange?.(this.currentState, null, payload);

    return true;
  }

  /**
   * Check whether transitioning from the current state to nextState is allowed.
   * @param {string} nextState
   * @returns {boolean}
   */
  canTransition(nextState) {
    if (!this.currentState || !VALID_STATE_SET.has(nextState)) {
      return false;
    }
    if (nextState === this.currentState) {
      return false;
    }
    const allowed = ALLOWED_TRANSITIONS[this.currentState];
    return Boolean(allowed && allowed.has(nextState) && this.handlers.has(nextState));
  }

  /**
   * Safely transition to nextState, invoking exit() and enter() hooks.
   * @param {string} nextState
   * @param {object} [payload]
   * @returns {boolean}
   */
  transition(nextState, payload = {}) {
    if (this.isTransitioning) {
      console.warn(`[StateManager] Ignored re-entrant transition to ${nextState}`);
      return false;
    }

    if (!this.canTransition(nextState)) {
      console.warn(
        `[StateManager] Blocked invalid transition: ${this.currentState} -> ${nextState}`
      );
      return false;
    }

    this.isTransitioning = true;
    const prevState = this.currentState;
    const prevHandler = this.handlers.get(prevState);
    const nextHandler = this.handlers.get(nextState);

    try {
      prevHandler?.exit?.(nextState, payload);
      this.previousState = prevState;
      this.currentState = nextState;
      nextHandler?.enter?.(prevState, payload);
      this.onStateChange?.(nextState, prevState, payload);
      return true;
    } finally {
      this.isTransitioning = false;
    }
  }

  /**
   * Delegate frame update to the active state's update handler.
   * @param {number} dt
   */
  update(dt) {
    if (!this.currentState) {
      return;
    }
    this.handlers.get(this.currentState)?.update?.(dt);
  }

  /**
   * Delegate rendering to the active state's render handler.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.currentState) {
      return;
    }
    this.handlers.get(this.currentState)?.render?.(ctx);
  }

  /**
   * Return the active state identifier.
   * @returns {string | null}
   */
  getState() {
    return this.currentState;
  }

  /**
   * Clear registered state handlers cleanly.
   */
  destroy() {
    this.handlers.clear();
    this.currentState = null;
    this.previousState = null;
    this.isTransitioning = false;
  }
}
