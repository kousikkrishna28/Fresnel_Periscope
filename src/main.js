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
import { CollisionSystem, rectsOverlap } from './systems/collisionSystem.js';
import { LightBeamSystem } from './systems/lightBeamSystem.js';
import { PuzzleSystem } from './systems/puzzleSystem.js';
import { PathRecorder } from './systems/pathRecorder.js';
import { SeaFogSystem } from './systems/seaFogSystem.js';
import { GameTimer } from './systems/gameTimer.js';
import { LevelCompletionManager } from './systems/levelCompletion.js';
import { createGameMap, LIGHTHOUSE_INTERIOR_MAP } from './world/map.js';
import { Player } from './entities/player.js';
import { Shadow } from './entities/shadow.js';
import { SENTRY_STATES } from './entities/sentry.js';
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
import { HUD, resolveInteractionPrompt } from './ui/hud.js';
import {
  NotificationSystem,
  NOTIFICATION_PRIORITIES,
  NOTIFICATION_TYPES,
} from './ui/notificationSystem.js';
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
    this.nearbyExit = null;
    this.selectedPrism = null;
    this.isResetting = false;
    this.prevSentryStates = new Map();
    this.prevShadowWarnLevel = 0;
    this.prevObjectiveText = '';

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

    this.hud = new HUD();
    this.notifications = new NotificationSystem({ maxVisible: 3 });
    this.gameTimer = new GameTimer({
      ...(this.gameMap.timerConfig ?? {}),
      onExpire: () => {
        if (this.stateManager.getState() === GAME_STATES.PLAYING) {
          this.stateManager.transition(GAME_STATES.GAME_OVER);
        }
      },
    });

    this.puzzleSystem = new PuzzleSystem({
      onGroupSolved: (group) => {
        if (this.isResetting) {
          return;
        }
        this.notifications.notify({
          text: `Circuit aligned: ${group.label}`,
          type: NOTIFICATION_TYPES.PUZZLE,
          tone: 'success',
          priority: NOTIFICATION_PRIORITIES.HIGH,
          duration: 3.0,
          dedupeKey: `puzzle-${group.id}`,
        });
        if (group.targetExitIds.length > 0) {
          this.notifications.notify({
            text: 'Exit unsealed: Upper Deck Stairwell active',
            type: NOTIFICATION_TYPES.EXIT,
            tone: 'gold',
            priority: NOTIFICATION_PRIORITIES.CRITICAL,
            duration: 3.4,
            dedupeKey: 'exit-unlocked',
          });
        }
      },
    });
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
        if (nextState === GAME_STATES.PAUSED) {
          this.gameTimer.pause();
        } else if (
          nextState === GAME_STATES.GAME_OVER ||
          nextState === GAME_STATES.VICTORY ||
          nextState === GAME_STATES.MAIN_MENU
        ) {
          this.gameTimer.stop();
        }

        this.watchSeconds = this.gameTimer.getDisplaySeconds();
        this.input?.clearHeldInputs();
        this.hud.setGameState(nextState);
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
    this.isResetting = true;
    this.gameTimer.reset(this.gameMap.timerConfig ?? {});
    this.watchSeconds = this.gameTimer.getDisplaySeconds();
    this.notifications.clear();
    this.hud.clearNotifications();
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
    this.prevSentryStates.clear();
    for (const sentry of this.sentries) {
      sentry.reset();
      this.prevSentryStates.set(sentry.id, sentry.state);
    }

    this.pathRecorder.reset();
    this.pathRecorder.record(0, this.player);
    this.shadow.reset({ x: this.player.x, y: this.player.y });
    this.prevShadowWarnLevel = 0;
    this.seaFogSystem.reset();

    this.nearbyDoor = null;
    this.nearbyPrism = null;
    this.nearbyExit = null;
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
    this.prevObjectiveText = this.#resolveObjectiveText(this.puzzleSystem.getSummary()[0] ?? null);
    this.#syncHUD();
    this.isResetting = false;
  }

  #resolveObjectiveText(primaryGroup) {
    if (primaryGroup?.isSolved) {
      return 'Reach the unsealed Upper Deck Stairwell exit';
    }
    const active = primaryGroup?.activeCount ?? 0;
    const total = primaryGroup?.totalCount ?? 1;
    return `Align optical beacons (${active}/${total}) to unseal stairwell`;
  }

  #resolveGameplayStatus(primaryGroup) {
    let anyAlert = false;
    let anySearch = false;
    for (const sentry of this.sentries) {
      if (sentry.state === SENTRY_STATES.ALERT) {
        anyAlert = true;
        break;
      }
      if (sentry.state === SENTRY_STATES.SEARCH) {
        anySearch = true;
      }
    }

    if (anyAlert) {
      return { text: 'SENTRY ALERT', tone: 'danger' };
    }
    if (anySearch) {
      return { text: 'SENTRY SEARCH', tone: 'warning' };
    }
    if (primaryGroup?.isSolved) {
      return { text: 'EXIT UNSEALED', tone: 'cyan' };
    }
    return { text: 'EXPLORING', tone: 'info' };
  }

  #syncHUD() {
    const primaryGroup = this.puzzleSystem.getSummary()[0] ?? null;
    const objectiveText = this.#resolveObjectiveText(primaryGroup);

    if (!this.isResetting && this.prevObjectiveText && objectiveText !== this.prevObjectiveText) {
      this.notifications.notify({
        text: `Objective: ${objectiveText}`,
        type: NOTIFICATION_TYPES.OBJECTIVE,
        tone: 'gold',
        priority: NOTIFICATION_PRIORITIES.NORMAL,
        duration: 2.8,
        dedupeKey: 'objective-update',
      });
    }
    this.prevObjectiveText = objectiveText;

    const playerBounds = this.player.getBounds();
    const prompt = resolveInteractionPrompt({
      nearbyDoor: this.nearbyDoor,
      nearbyPrism: this.nearbyPrism,
      nearbyExit: this.nearbyExit,
      playerBounds,
    });

    this.hud.render({
      levelNumber: this.gameMap.levelNumber,
      levelName: this.gameMap.name,
      timer: this.gameTimer.getSnapshot(),
      puzzleSummary: primaryGroup,
      objectiveText,
      status: this.#resolveGameplayStatus(primaryGroup),
      shadowWarningLevel: this.shadow.warningLevel,
      prompt,
      notifications: this.notifications.getVisible(),
    });
  }

  #evaluatePuzzles() {
    this.puzzleSystem.evaluate(this.receivers, {
      exits: this.exits,
      doors: this.doors,
    });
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

    let closestActiveExit = null;
    const exitPad = 32;
    for (const exit of this.exits) {
      if (!exit.active) {
        continue;
      }
      const b = exit.getBounds();
      if (
        rectsOverlap(playerBounds, {
          x: b.x - exitPad,
          y: b.y - exitPad,
          width: b.width + exitPad * 2,
          height: b.height + exitPad * 2,
        })
      ) {
        closestActiveExit = exit;
        break;
      }
    }
    this.nearbyExit = closestActiveExit;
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
        } else {
          this.gameTimer.resume();
        }
        this.#updateNearbyInteractables(this.player.getBounds());
        this.watchSeconds = this.gameTimer.getDisplaySeconds();
        this.#syncHUD();
        this.ui.updateDevInput(
          this.input?.getSnapshot(),
          this.player.getSnapshot(),
          this.selectedPrism?.getSnapshot() ?? null
        );
      },
      update: (dt) => {
        const expired = this.gameTimer.update(dt);
        this.watchSeconds = this.gameTimer.getDisplaySeconds();
        if (expired || this.stateManager.getState() !== GAME_STATES.PLAYING) {
          return;
        }

        this.notifications.update(dt);
        this.scene.update(dt);

        const preBounds = this.player.getBounds();
        this.#updateNearbyInteractables(preBounds);

        // Single interaction per E key press (never fires on repeat or both door & prism)
        if (this.nearbyDoor && this.input.isKeyPressed(this.nearbyDoor.interactKey)) {
          if (this.nearbyDoor.toggle(preBounds)) {
            this.#syncColliders();
            this.notifications.notify({
              text: `${this.nearbyDoor.label} ${this.nearbyDoor.isOpen ? 'opened' : 'closed'}`,
              type: NOTIFICATION_TYPES.DOOR,
              tone: 'cyan',
              priority: NOTIFICATION_PRIORITIES.LOW,
              duration: 2.0,
              dedupeKey: `door-${this.nearbyDoor.id}`,
            });
          } else if (this.nearbyDoor.locked) {
            this.notifications.notify({
              text: `${this.nearbyDoor.label} locked — align optical circuit`,
              type: NOTIFICATION_TYPES.DOOR,
              tone: 'warning',
              priority: NOTIFICATION_PRIORITIES.NORMAL,
              duration: 2.2,
              dedupeKey: `door-${this.nearbyDoor.id}`,
            });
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

        const curShadowWarn = this.shadow.warningLevel;
        if ((this.prevShadowWarnLevel <= 0 && curShadowWarn > 0) || (this.prevShadowWarnLevel <= 0.55 && curShadowWarn > 0.55)) {
          this.notifications.notify({
            text:
              curShadowWarn > 0.55
                ? 'Following Shadow dangerously close!'
                : 'Following Shadow approaching — keep moving',
            type: NOTIFICATION_TYPES.SHADOW,
            tone: 'danger',
            priority: NOTIFICATION_PRIORITIES.HIGH,
            duration: 2.2,
            dedupeKey: 'shadow-proximity',
          });
        }
        this.prevShadowWarnLevel = curShadowWarn;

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

            const prevSState = this.prevSentryStates.get(sentry.id);
            if (sentry.state !== prevSState) {
              if (sentry.state === SENTRY_STATES.ALERT) {
                this.notifications.notify({
                  text: `Sentry alert: ${sentry.label} spotted movement`,
                  type: NOTIFICATION_TYPES.SENTRY,
                  tone: 'danger',
                  priority: NOTIFICATION_PRIORITIES.HIGH,
                  duration: 2.8,
                  dedupeKey: `sentry-${sentry.id}`,
                });
              } else if (
                sentry.state === SENTRY_STATES.SEARCH &&
                prevSState === SENTRY_STATES.ALERT
              ) {
                this.notifications.notify({
                  text: `${sentry.label} inspecting last seen position`,
                  type: NOTIFICATION_TYPES.SENTRY,
                  tone: 'warning',
                  priority: NOTIFICATION_PRIORITIES.NORMAL,
                  duration: 2.2,
                  dedupeKey: `sentry-${sentry.id}`,
                });
              }
              this.prevSentryStates.set(sentry.id, sentry.state);
            }

            if (this.stateManager.getState() !== GAME_STATES.PLAYING) {
              break;
            }
          }
        }

        if (this.stateManager.getState() === GAME_STATES.PLAYING) {
          this.levelCompletion.evaluate(postBounds, this.exits, this.watchSeconds);
        }

        this.#syncHUD();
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
