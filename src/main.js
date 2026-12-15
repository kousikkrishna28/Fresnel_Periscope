/**
 * Fresnel Periscope (G0727) — Phase 06 Entry Point
 *
 * Reuses the single #game-canvas, Viewport, GameLoop, StateManager,
 * and LighthouseScene, and integrates the unified InputManager.
 */

import { Viewport, LOGICAL_WIDTH, LOGICAL_HEIGHT } from './core/viewport.js';
import { GameLoop } from './core/loop.js';
import { StateManager, GAME_STATES } from './core/stateManager.js';
import { InputManager } from './core/inputManager.js';
import { CollisionSystem } from './systems/collisionSystem.js';
import { createGameMap, LIGHTHOUSE_INTERIOR_MAP } from './world/map.js';
import { Player } from './entities/player.js';
import { LighthouseScene } from './render/lighthouseScene.js';
import { renderPlayer } from './render/playerRenderer.js';
import { UIManager } from './ui/uiManager.js';

class FresnelPeriscopeGame {
  constructor() {
    this.container = document.getElementById('game-container');
    this.canvas = document.getElementById('game-canvas');

    this.ctx = null;
    this.viewport = null;
    this.input = null;
    this.loop = null;
    this.gameMap = createGameMap(LIGHTHOUSE_INTERIOR_MAP);
    this.scene = new LighthouseScene();
    this.scene.setMap(this.gameMap);

    this.collisionSystem = new CollisionSystem({
      worldBounds: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
    });
    this.player = new Player({
      spawnX: this.gameMap.spawn.x,
      spawnY: this.gameMap.spawn.y,
    });

    this.watchSeconds = 0;
    this.isInitialized = false;

    this.stateManager = new StateManager({
      onStateChange: (nextState) => {
        // Clear held keys on state transition to prevent stuck inputs across menus/pause
        this.input?.clearHeldInputs();
        this.ui?.showState(nextState, { watchSeconds: this.watchSeconds });
      },
    });

    this.ui = new UIManager({
      onStartGame: () => this.stateManager.transition(GAME_STATES.PLAYING, { restart: true }),
      onOpenSettings: () => this.stateManager.transition(GAME_STATES.SETTINGS),
      onOpenCredits: () => this.stateManager.transition(GAME_STATES.CREDITS),
      onPause: () => this.stateManager.transition(GAME_STATES.PAUSED),
      onResume: () => this.stateManager.transition(GAME_STATES.PLAYING, { resume: true }),
      onRestart: () => this.stateManager.transition(GAME_STATES.PLAYING, { restart: true }),
      onReturnToMenu: () => this.stateManager.transition(GAME_STATES.MAIN_MENU),
      onRetry: () => this.stateManager.transition(GAME_STATES.PLAYING, { restart: true }),
      onContinueVictory: () =>
        this.stateManager.transition(GAME_STATES.PLAYING, { restart: true }),
      onDevGameOver: () => this.stateManager.transition(GAME_STATES.GAME_OVER),
      onDevVictory: () => this.stateManager.transition(GAME_STATES.VICTORY),
    });

    this.handleUnload = () => this.destroy();
  }

  /**
   * Initialize canvas viewport, UI, input manager, state machine, and single game loop.
   * @returns {boolean}
   */
  init() {
    if (this.isInitialized) {
      return true;
    }

    if (!this.container || !this.canvas) {
      console.error('[FresnelPeriscope] Required canvas/container elements missing.');
      return false;
    }

    const context = this.canvas.getContext('2d');
    if (!context) {
      console.error('[FresnelPeriscope] 2D canvas context is unavailable.');
      return false;
    }

    this.ctx = context;
    this.viewport = new Viewport(this.canvas, this.container, { maxDpr: 2 });
    this.viewport.init();

    this.input = new InputManager({
      canvas: this.canvas,
      viewport: this.viewport,
      getState: () => this.stateManager.getState(),
      onPauseToggle: () => this.#togglePause(),
      onBackToMenu: () => this.stateManager.transition(GAME_STATES.MAIN_MENU),
      onDevGameOver: () => this.stateManager.transition(GAME_STATES.GAME_OVER),
      onDevVictory: () => this.stateManager.transition(GAME_STATES.VICTORY),
      getFocusableControls: () => this.ui.getFocusableControls(),
    });

    this.#registerStates();
    this.collisionSystem.setSolids(this.scene.getColliders());
    this.ui.init();
    this.input.init();

    this.loop = new GameLoop({
      onUpdate: (dt) => {
        this.stateManager.update(dt);
        this.input.endFrame();
      },
      onRender: () => this.#renderFrame(),
      maxDeltaSeconds: 0.05,
    });

    window.addEventListener('pagehide', this.handleUnload);

    this.isInitialized = true;
    this.stateManager.start(GAME_STATES.MAIN_MENU);
    this.loop.start();

    return true;
  }

  /**
   * Cleanly tear down loop, viewport, input manager, UI, and state manager.
   */
  destroy() {
    if (!this.isInitialized) {
      return;
    }

    this.loop?.stop();
    this.viewport?.destroy();
    this.input?.destroy();
    this.ui.destroy();
    this.stateManager.destroy();

    window.removeEventListener('pagehide', this.handleUnload);
    this.isInitialized = false;
  }

  #registerStates() {
    const renderStandbyBackdrop = (ctx, stateName) => {
      this.scene.render(ctx, stateName);
    };

    // 1. MAIN_MENU: gentle standby lighthouse atmosphere behind menu
    this.stateManager.register(GAME_STATES.MAIN_MENU, {
      enter: () => {
        this.watchSeconds = 0;
        this.scene.reset();
        this.player.reset();
        if (this.input) {
          this.input.mouse.lastClick = null;
        }
      },
      update: (dt) => {
        this.scene.update(dt * 0.65);
      },
      render: (ctx) => renderStandbyBackdrop(ctx, GAME_STATES.MAIN_MENU),
    });

    // 2. PLAYING: active chamber simulation, player movement, and HUD telemetry
    this.stateManager.register(GAME_STATES.PLAYING, {
      enter: (_prevState, payload = {}) => {
        if (payload.restart) {
          this.watchSeconds = 0;
          this.scene.reset();
          this.player.reset();
          if (this.input) {
            this.input.mouse.lastClick = null;
          }
        }
        this.ui.updateWatchTimer(this.watchSeconds);
        this.ui.updateDevInput(this.input?.getSnapshot(), this.player.getSnapshot());
      },
      update: (dt) => {
        this.watchSeconds += dt;
        this.scene.update(dt);
        this.player.update(dt, this.input.getMovementVector(), this.collisionSystem);
        this.ui.updateWatchTimer(this.watchSeconds);
        this.ui.updateDevInput(this.input?.getSnapshot(), this.player.getSnapshot());
      },
      render: (ctx) => {
        this.scene.renderBackground(ctx, GAME_STATES.PLAYING);
        renderPlayer(ctx, this.player);
        this.scene.renderForeground(ctx);
      },
    });

    // 3. PAUSED: simulation completely halted; frozen scene & player behind modal
    this.stateManager.register(GAME_STATES.PAUSED, {
      update: () => {},
      render: (ctx) => {
        this.scene.renderBackground(ctx, GAME_STATES.PAUSED);
        renderPlayer(ctx, this.player);
        this.scene.renderForeground(ctx);
      },
    });

    // 4. GAME_OVER: simulation halted; frozen scene & player behind failure overlay
    this.stateManager.register(GAME_STATES.GAME_OVER, {
      update: () => {},
      render: (ctx) => {
        this.scene.renderBackground(ctx, GAME_STATES.GAME_OVER);
        renderPlayer(ctx, this.player);
        this.scene.renderForeground(ctx);
      },
    });

    // 5. VICTORY: simulation halted; lit chamber & player behind victory overlay
    this.stateManager.register(GAME_STATES.VICTORY, {
      update: () => {},
      render: (ctx) => {
        this.scene.renderBackground(ctx, GAME_STATES.VICTORY);
        renderPlayer(ctx, this.player);
        this.scene.renderForeground(ctx);
      },
    });

    // 6. SETTINGS: ambient backdrop continues gently behind settings panel
    this.stateManager.register(GAME_STATES.SETTINGS, {
      update: (dt) => {
        this.scene.update(dt * 0.4);
      },
      render: (ctx) => renderStandbyBackdrop(ctx, GAME_STATES.SETTINGS),
    });

    // 7. CREDITS: ambient backdrop continues gently behind credits panel
    this.stateManager.register(GAME_STATES.CREDITS, {
      update: (dt) => {
        this.scene.update(dt * 0.4);
      },
      render: (ctx) => renderStandbyBackdrop(ctx, GAME_STATES.CREDITS),
    });
  }

  #togglePause() {
    const current = this.stateManager.getState();
    if (current === GAME_STATES.PLAYING) {
      this.stateManager.transition(GAME_STATES.PAUSED);
    } else if (current === GAME_STATES.PAUSED) {
      this.stateManager.transition(GAME_STATES.PLAYING, { resume: true });
    }
  }

  #renderFrame() {
    if (!this.ctx || !this.viewport) {
      return;
    }

    this.viewport.beginFrame(this.ctx);
    this.stateManager.render(this.ctx);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const game = new FresnelPeriscopeGame();
  game.init();
});
