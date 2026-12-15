/**
 * Fresnel Periscope (G0727) — Phase 11 Entry Point
 *
 * Integrates Prism Stalk objects with Doors, ExitZones, LevelCompletionManager,
 * InputManager, CollisionSystem, TileMap, Player, and LighthouseScene.
 */

import { Viewport, LOGICAL_WIDTH, LOGICAL_HEIGHT } from './core/viewport.js';
import { GameLoop } from './core/loop.js';
import { StateManager, GAME_STATES } from './core/stateManager.js';
import { InputManager } from './core/inputManager.js';
import { CollisionSystem } from './systems/collisionSystem.js';
import { LightBeamSystem } from './systems/lightBeamSystem.js';
import { PuzzleSystem } from './systems/puzzleSystem.js';
import { PathRecorder } from './systems/pathRecorder.js';
import { SeaFogSystem } from './systems/seaFogSystem.js';
import { LevelCompletionManager } from './systems/levelCompletion.js';
import { createGameMap, LIGHTHOUSE_INTERIOR_MAP } from './world/map.js';
import { Player } from './entities/player.js';
import { Shadow } from './entities/shadow.js';
import { LighthouseScene } from './render/lighthouseScene.js';
import { renderPlayer } from './render/playerRenderer.js';
import {
  renderDoors,
  renderExits,
  renderPrisms,
  renderReceivers,
  renderSentries,
  renderShadow,
} from './render/entityRenderer.js';
import { renderLightSources, renderLightBeams } from './render/beamRenderer.js';
import { renderSeaFog } from './render/fogRenderer.js';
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
    this.doors = this.gameMap.doors;
    this.exits = this.gameMap.exits;
    this.prisms = this.gameMap.prisms;
    this.receivers = this.gameMap.receivers;
    this.sentries = this.gameMap.sentries;
    this.lightSources = this.gameMap.lightSources;
    this.activeObstacles = [];
    this.nearbyDoor = null;
    this.nearbyPrism = null;
    this.selectedPrism = null;

    this.scene = new LighthouseScene();
    this.scene.setMap(this.gameMap);

    this.collisionSystem = new CollisionSystem({
      worldBounds: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
    });
    this.lightBeamSystem = new LightBeamSystem({
      worldBounds: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
    });
    this.seaFogSystem = new SeaFogSystem(this.gameMap.seaFogConfig);
    this.lightBeamSystem.setSources(this.lightSources);
    this.lightBeamSystem.setPrisms(this.prisms);
    this.lightBeamSystem.setReceivers(this.receivers);
    this.lightBeamSystem.setFogSystem(this.seaFogSystem);

    this.puzzleSystem = new PuzzleSystem();
    this.puzzleSystem.setGroups(this.gameMap.puzzleGroups);
    this.player = new Player({
      spawnX: this.gameMap.spawn.x,
      spawnY: this.gameMap.spawn.y,
    });
    const shadowCfg = this.gameMap.shadowConfig ?? {};
    this.pathRecorder = new PathRecorder({
      historyDuration: Math.max(4.5, (shadowCfg.delaySeconds ?? 3.0) + 1.5),
    });
    this.shadow = new Shadow({
      x: this.gameMap.spawn.x,
      y: this.gameMap.spawn.y,
      ...shadowCfg,
    });

    this.levelCompletion = new LevelCompletionManager({
      onComplete: () => {
        this.stateManager.transition(GAME_STATES.VICTORY);
      },
    });

    this.watchSeconds = 0;
    this.isInitialized = false;

    this.stateManager = new StateManager({
      onStateChange: (nextState) => {
        this.input?.clearHeldInputs();
        this.ui?.showState(nextState, {
          watchSeconds: this.watchSeconds,
          levelName: this.gameMap.name,
          completionMessage: this.gameMap.completionMessage,
        });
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
    this.#resetLevelRun();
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

  #resetLevelRun() {
    this.watchSeconds = 0;
    this.scene.reset();
    this.player.reset();

    for (const door of this.doors) {
      door.reset();
    }
    for (const exit of this.exits) {
      exit.reset();
    }
    for (const prism of this.prisms) {
      prism.reset();
    }
    for (const receiver of this.receivers) {
      receiver.reset();
    }
    for (const source of this.lightSources) {
      source.reset();
    }
    for (const sentry of this.sentries) {
      sentry.reset();
    }

    this.pathRecorder.reset();
    this.pathRecorder.record(0, this.player);
    this.shadow.reset({ x: this.player.x, y: this.player.y });
    this.seaFogSystem.reset();
    this.ui.updateShadowWarning(0);

    this.nearbyDoor = null;
    this.nearbyPrism = null;
    this.selectedPrism = null;

    this.puzzleSystem.reset();
    this.levelCompletion.reset({
      levelId: this.gameMap.id,
      levelName: this.gameMap.name,
      completionMessage: this.gameMap.completionMessage,
    });
    this.#syncColliders();
    for (const sentry of this.sentries) {
      sentry.update(0.001, {
        playerBounds: null,
        collisionSystem: this.collisionSystem,
        obstacles: this.activeObstacles,
      });
    }
    this.lightBeamSystem.recalculate();
    this.#evaluatePuzzles();
  }

  #evaluatePuzzles() {
    this.puzzleSystem.evaluate(this.receivers, {
      exits: this.exits,
      doors: this.doors,
    });
    const primaryGroup = this.puzzleSystem.getSummary()[0] ?? null;
    this.ui.updatePuzzleStatus(primaryGroup);
  }

  #syncColliders() {
    const activeDoorColliders = [];
    for (const door of this.doors) {
      const collider = door.getCollider();
      if (collider) {
        activeDoorColliders.push(collider);
      }
    }
    const solids = [...this.gameMap.colliders, ...activeDoorColliders];
    this.activeObstacles = solids;
    this.collisionSystem.setSolids(solids);
    this.lightBeamSystem.setObstacles(solids);
  }

  /**
   * Resolve the single closest nearby interactable (Door or Prism) so a single E
   * press never triggers multiple overlapping interactions.
   * @param {{ x: number, y: number, width: number, height: number }} playerBounds
   */
  #updateNearbyInteractables(playerBounds) {
    const pcx = playerBounds.x + playerBounds.width / 2;
    const pcy = playerBounds.y + playerBounds.height / 2;

    let closestDoor = null;
    let closestDoorDistSq = Infinity;
    for (const door of this.doors) {
      if (!door.isPlayerNearby(playerBounds)) {
        continue;
      }
      const distSq = (pcx - (door.x + door.width / 2)) ** 2 + (pcy - (door.y + door.height / 2)) ** 2;
      if (distSq < closestDoorDistSq) {
        closestDoorDistSq = distSq;
        closestDoor = door;
      }
    }

    let closestPrism = null;
    let closestPrismDistSq = Infinity;
    for (const prism of this.prisms) {
      if (!prism.isPlayerNearby(playerBounds)) {
        continue;
      }
      const distSq = (pcx - prism.x) ** 2 + (pcy - prism.y) ** 2;
      if (distSq < closestPrismDistSq) {
        closestPrismDistSq = distSq;
        closestPrism = prism;
      }
    }

    if (closestDoor && closestPrism) {
      if (closestDoorDistSq <= closestPrismDistSq) {
        this.nearbyDoor = closestDoor;
        this.nearbyPrism = null;
      } else {
        this.nearbyDoor = null;
        this.nearbyPrism = closestPrism;
      }
    } else {
      this.nearbyDoor = closestDoor;
      this.nearbyPrism = closestPrism;
    }
  }

  #interactWithPrism(prism, playerBounds) {
    if (!prism.active) {
      return;
    }

    if (!prism.selected) {
      for (const item of this.prisms) {
        item.setSelected(item.id === prism.id);
      }
      this.selectedPrism = prism;
      return;
    }

    if (prism.canRotate(playerBounds)) {
      if (prism.rotateClockwise()) {
        this.lightBeamSystem.markDirty();
      }
    }
  }

  #renderWorld(ctx, stateName) {
    this.scene.renderBackground(ctx, stateName);
    renderExits(ctx, this.exits, this.scene.elapsed);
    renderDoors(
      ctx,
      this.doors,
      this.nearbyDoor ? this.nearbyDoor.id : null,
      stateName === GAME_STATES.PLAYING,
      this.nearbyDoor ? this.nearbyDoor.isBlockedByPlayer(this.player.getBounds()) : false
    );
    renderSeaFog(ctx, this.seaFogSystem, this.scene.elapsed);
    renderLightSources(ctx, this.lightSources, this.scene.elapsed);
    renderLightBeams(ctx, this.lightBeamSystem.getSegments(), this.scene.elapsed);
    renderReceivers(ctx, this.receivers);
    renderPrisms(
      ctx,
      this.prisms,
      this.nearbyPrism ? this.nearbyPrism.id : null,
      stateName === GAME_STATES.PLAYING
    );
    renderSentries(ctx, this.sentries);
    renderShadow(ctx, this.shadow);
    renderPlayer(ctx, this.player);
    this.scene.renderForeground(ctx);
  }

  #registerStates() {
    const renderStandbyBackdrop = (ctx, stateName) => {
      this.scene.render(ctx, stateName);
    };

    // 1. MAIN_MENU: gentle standby lighthouse atmosphere behind menu
    this.stateManager.register(GAME_STATES.MAIN_MENU, {
      enter: () => {
        this.#resetLevelRun();
        if (this.input) {
          this.input.mouse.lastClick = null;
        }
      },
      update: (dt) => {
        this.scene.update(dt * 0.65);
      },
      render: (ctx) => renderStandbyBackdrop(ctx, GAME_STATES.MAIN_MENU),
    });

    // 2. PLAYING: active movement, door/prism interactions, and exit evaluation
    this.stateManager.register(GAME_STATES.PLAYING, {
      enter: (_prevState, payload = {}) => {
        if (payload.restart) {
          this.#resetLevelRun();
          if (this.input) {
            this.input.mouse.lastClick = null;
          }
        }
        this.#updateNearbyInteractables(this.player.getBounds());
        this.ui.updateWatchTimer(this.watchSeconds);
        this.ui.updateDevInput(
          this.input?.getSnapshot(),
          this.player.getSnapshot(),
          this.selectedPrism?.getSnapshot() ?? null
        );
      },
      update: (dt) => {
        this.watchSeconds += dt;
        this.scene.update(dt);

        const preBounds = this.player.getBounds();
        this.#updateNearbyInteractables(preBounds);

        // Single interaction per E key press (never fires on repeat or both door & prism)
        if (this.nearbyDoor && this.input.isKeyPressed(this.nearbyDoor.interactKey)) {
          if (this.nearbyDoor.toggle(preBounds)) {
            this.#syncColliders();
          }
        } else if (this.nearbyPrism && this.input.isKeyPressed(this.nearbyPrism.interactKey)) {
          this.#interactWithPrism(this.nearbyPrism, preBounds);
        }

        for (const door of this.doors) {
          door.update(dt);
        }
        for (const prism of this.prisms) {
          prism.update(dt);
        }
        for (const receiver of this.receivers) {
          receiver.update(dt);
        }

        if (this.seaFogSystem.update(dt)) {
          this.lightBeamSystem.markDirty();
        }

        // Recalculate beams only when dirty, then re-evaluate optical puzzle state
        if (this.lightBeamSystem.update()) {
          this.#evaluatePuzzles();
        }

        this.player.update(dt, this.input.getMovementVector(), this.collisionSystem);
        this.pathRecorder.record(dt, this.player);

        const postBounds = this.player.getBounds();
        this.#updateNearbyInteractables(postBounds);

        this.shadow.update(dt, this.pathRecorder, postBounds, {
          onHazardTrigger: () => {
            this.stateManager.transition(GAME_STATES.GAME_OVER);
          },
        });
        this.ui.updateShadowWarning(this.shadow.warningLevel);

        if (this.stateManager.getState() === GAME_STATES.PLAYING) {
          for (const sentry of this.sentries) {
            sentry.update(dt, {
              playerBounds: postBounds,
              collisionSystem: this.collisionSystem,
              obstacles: this.activeObstacles,
              onCapture: () => {
                this.stateManager.transition(GAME_STATES.GAME_OVER);
              },
            });
            if (this.stateManager.getState() !== GAME_STATES.PLAYING) {
              break;
            }
          }
        }

        if (this.stateManager.getState() === GAME_STATES.PLAYING) {
          this.levelCompletion.evaluate(postBounds, this.exits, this.watchSeconds);
        }

        this.ui.updateWatchTimer(this.watchSeconds);
        this.ui.updateDevInput(
          this.input?.getSnapshot(),
          this.player.getSnapshot(),
          this.selectedPrism?.getSnapshot() ?? null
        );
      },
      render: (ctx) => this.#renderWorld(ctx, GAME_STATES.PLAYING),
    });

    // 3. PAUSED: simulation, doors, prisms, and completion evaluation halted
    this.stateManager.register(GAME_STATES.PAUSED, {
      update: () => {},
      render: (ctx) => this.#renderWorld(ctx, GAME_STATES.PAUSED),
    });

    // 4. GAME_OVER: simulation halted; frozen scene behind failure overlay
    this.stateManager.register(GAME_STATES.GAME_OVER, {
      update: () => {},
      render: (ctx) => this.#renderWorld(ctx, GAME_STATES.GAME_OVER),
    });

    // 5. VICTORY: level complete screen over lit chamber
    this.stateManager.register(GAME_STATES.VICTORY, {
      update: () => {},
      render: (ctx) => this.#renderWorld(ctx, GAME_STATES.VICTORY),
    });

    // 6. SETTINGS
    this.stateManager.register(GAME_STATES.SETTINGS, {
      update: (dt) => {
        this.scene.update(dt * 0.4);
      },
      render: (ctx) => renderStandbyBackdrop(ctx, GAME_STATES.SETTINGS),
    });

    // 7. CREDITS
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
