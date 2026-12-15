/**
 * Fresnel Periscope (G0727) — Phase 04 Entry Point
 *
 * Reuses the single #game-canvas and manages:
 * - Responsive 1280x720 (16:9) Viewport scaling with high-DPI support
 * - Decoupled GameLoop (update vs. render)
 * - Temporary lighthouse interior Canvas 2D environment
 * - Title / Active screen initialization and clean resource teardown
 */

import { Viewport } from './core/viewport.js';
import { GameLoop } from './core/loop.js';
import { LighthouseScene } from './render/lighthouseScene.js';

const GAME_STATES = Object.freeze({
  TITLE: 'TITLE',
  INITIALIZING: 'INITIALIZING',
  ACTIVE: 'ACTIVE',
});

class FresnelPeriscopeGame {
  constructor() {
    this.container = document.getElementById('game-container');
    this.canvas = document.getElementById('game-canvas');
    this.titleScreen = document.getElementById('title-screen');
    this.startButton = document.getElementById('start-button');
    this.statusReadout = document.getElementById('status-readout');
    this.sessionOverlay = document.getElementById('session-overlay');
    this.sessionStatus = document.getElementById('session-status');
    this.returnButton = document.getElementById('return-button');

    this.ctx = null;
    this.viewport = null;
    this.loop = null;
    this.scene = new LighthouseScene();

    this.state = GAME_STATES.TITLE;
    this.isInitialized = false;

    this.handleStartClick = () => this.startGame();
    this.handleReturnClick = () => this.returnToTitle();
    this.handleUnload = () => this.destroy();
  }

  /**
   * Initialize canvas viewport, UI listeners, and rendering loop once.
   * @returns {boolean}
   */
  init() {
    if (this.isInitialized) {
      return true;
    }

    if (!this.container || !this.canvas || !this.startButton || !this.titleScreen) {
      console.error('[FresnelPeriscope] Required DOM elements are missing.');
      return false;
    }

    const context = this.canvas.getContext('2d');
    if (!context) {
      console.error('[FresnelPeriscope] 2D canvas context is unavailable.');
      if (this.statusReadout) {
        this.statusReadout.textContent = 'CANVAS 2D UNAVAILABLE';
      }
      return false;
    }

    this.ctx = context;
    this.viewport = new Viewport(this.canvas, this.container, { maxDpr: 2 });
    this.viewport.init();

    this.loop = new GameLoop({
      onUpdate: (dt) => this.update(dt),
      onRender: () => this.render(),
      maxDeltaSeconds: 0.05,
    });

    this.startButton.addEventListener('click', this.handleStartClick);
    if (this.returnButton) {
      this.returnButton.addEventListener('click', this.handleReturnClick);
    }
    window.addEventListener('pagehide', this.handleUnload);

    this.isInitialized = true;
    this.#setState(GAME_STATES.TITLE);
    this.loop.start();

    return true;
  }

  /**
   * Update simulation and environment state.
   * @param {number} dt - Clamped delta time in seconds.
   */
  update(dt) {
    this.scene.update(dt);
  }

  /**
   * Render the active scene in 1280x720 logical coordinates.
   */
  render() {
    if (!this.ctx || !this.viewport) {
      return;
    }

    this.viewport.beginFrame(this.ctx);
    this.scene.render(this.ctx, this.state);
  }

  /**
   * Transition from Title Screen to Active Chamber view.
   */
  startGame() {
    if (!this.isInitialized || this.state !== GAME_STATES.TITLE) {
      return;
    }

    this.#setState(GAME_STATES.INITIALIZING);
    this.startButton.disabled = true;

    if (this.statusReadout) {
      this.statusReadout.textContent = 'INITIALIZING WATCH...';
    }

    window.requestAnimationFrame(() => {
      if (!this.isInitialized) {
        return;
      }

      this.#setState(GAME_STATES.ACTIVE);
      this.titleScreen.classList.remove('is-visible');
      this.titleScreen.hidden = true;

      if (this.sessionOverlay) {
        this.sessionOverlay.hidden = false;
      }

      if (this.sessionStatus) {
        this.sessionStatus.textContent = 'CHAMBER READY — 1280×720 // 16:9';
      }

      this.startButton.disabled = false;
    });
  }

  /**
   * Return cleanly to the Title Screen.
   */
  returnToTitle() {
    if (!this.isInitialized) {
      return;
    }

    if (this.sessionOverlay) {
      this.sessionOverlay.hidden = true;
    }

    this.titleScreen.hidden = false;
    window.requestAnimationFrame(() => {
      if (this.isInitialized) {
        this.titleScreen.classList.add('is-visible');
      }
    });

    this.#setState(GAME_STATES.TITLE);
  }

  /**
   * Clean up loop, viewport observers, and DOM listeners.
   */
  destroy() {
    if (!this.isInitialized) {
      return;
    }

    if (this.loop) {
      this.loop.stop();
      this.loop = null;
    }

    if (this.viewport) {
      this.viewport.destroy();
      this.viewport = null;
    }

    this.startButton?.removeEventListener('click', this.handleStartClick);
    this.returnButton?.removeEventListener('click', this.handleReturnClick);
    window.removeEventListener('pagehide', this.handleUnload);

    this.isInitialized = false;
  }

  #setState(nextState) {
    this.state = nextState;

    if (this.statusReadout && nextState === GAME_STATES.TITLE) {
      this.statusReadout.textContent = 'SYSTEM STANDBY';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const game = new FresnelPeriscopeGame();
  game.init();
});
