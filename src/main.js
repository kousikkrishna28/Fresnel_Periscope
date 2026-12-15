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
import { LevelManager } from './systems/levelManager.js';
import { LevelCompletionManager } from './systems/levelCompletion.js';
import { AudioManager } from './systems/audioManager.js';
import { EffectsSystem } from './systems/effectsSystem.js';
import { CAMPAIGN_LEVELS } from './levels/index.js';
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

    this.gameMap = null;
    this.doors = [];
    this.exits = [];
    this.prisms = [];
    this.receivers = [];
    this.sentries = [];
    this.lightSources = [];
    this.activeObstacles = [];
    this.nearbyDoor = null;
    this.nearbyPrism = null;
    this.nearbyExit = null;
    this.selectedPrism = null;
    this.isResetting = false;
    this.prevSentryStates = new Map();
    this.prevHitPrismIds = new Set();
    this.prevActiveReceiverIds = new Set();
    this.prevFogRefracting = false;
    this.triggeredHintIndices = new Set();
    this.prevShadowWarnLevel = 0;
    this.lastFootstepHalfCycle = 0;
    this.prevObjectiveText = '';

    this.levelManager = new LevelManager({
      levels: CAMPAIGN_LEVELS,
    });

    this.scene = new LighthouseScene();

    this.collisionSystem = new CollisionSystem({
      worldBounds: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
    });
    this.lightBeamSystem = new LightBeamSystem({
      worldBounds: { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
    });
    this.seaFogSystem = new SeaFogSystem({ enabled: false, bands: [] });
    this.lightBeamSystem.setFogSystem(this.seaFogSystem);

    this.hud = new HUD();
    this.notifications = new NotificationSystem({ maxVisible: 3 });
    this.audio = new AudioManager();
    this.effects = new EffectsSystem({
      enabled: this.audio.getSettings().effectsEnabled,
    });
    this.sound = this.audio;
    this.progressStorageKey = 'fresnel_periscope_progress_v1';
    this.campaignProgress = this.#loadSavedProgress();
    this.gameTimer = new GameTimer({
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
        this.audio.playPuzzleComplete();
        this.notifications.notify({
          text: `Circuit aligned: ${group.label}`,
          type: NOTIFICATION_TYPES.PUZZLE,
          tone: 'success',
          priority: NOTIFICATION_PRIORITIES.HIGH,
          duration: 3.0,
          dedupeKey: `puzzle-${group.id}`,
        });
        if (group.targetExitIds.length > 0) {
          const unlockedExit = this.exits.find((e) => group.targetExitIds.includes(e.id));
          const exitLabel = unlockedExit ? unlockedExit.label : 'Exit Hatch';
          if (unlockedExit) {
            this.effects.emitPuzzleComplete(
              unlockedExit.x + unlockedExit.width / 2,
              unlockedExit.y + unlockedExit.height / 2
            );
          }
          this.notifications.notify({
            text: `Exit unsealed: ${exitLabel}`,
            type: NOTIFICATION_TYPES.EXIT,
            tone: 'gold',
            priority: NOTIFICATION_PRIORITIES.CRITICAL,
            duration: 3.4,
            dedupeKey: 'exit-unlocked',
          });
        }
      },
    });

    this.player = new Player();
    this.pathRecorder = new PathRecorder({ historyDuration: 4.5 });
    this.shadow = new Shadow();

    const initialMap = this.levelManager.startCampaign();
    if (initialMap) {
      this.#applyLoadedMap(initialMap);
    }

    this.levelCompletion = new LevelCompletionManager({
      onComplete: () => {
        this.sound.playLevelComplete();
        const result = this.levelManager.completeCurrentLevel();
        const info = this.levelManager.getCurrentLevelInfo();
        if (info) {
          const total = this.levelManager.getCount();
          const nextNum = result.hasNextLevel
            ? Math.min(total, info.levelNumber + 1)
            : info.levelNumber;
          this.#saveProgress({
            highestUnlockedLevel: Math.max(this.campaignProgress.highestUnlockedLevel, nextNum),
            continueLevelNumber: nextNum,
          });
        }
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

        this.audio.setPlaybackState({
          playing: nextState === GAME_STATES.PLAYING,
          paused: nextState === GAME_STATES.PAUSED,
        });

        const levelInfo = this.levelManager.getCurrentLevelInfo();
        this.watchSeconds = this.gameTimer.getDisplaySeconds();
        this.input?.clearHeldInputs();
        this.hud.setGameState(nextState);
        this.ui?.showState(nextState, {
          watchSeconds: this.watchSeconds,
          levelNumber: levelInfo?.levelNumber ?? this.gameMap?.levelNumber,
          levelName: levelInfo?.name ?? this.gameMap?.name,
          completionMessage: this.gameMap?.completionMessage ?? '',
          isFinalLevel: levelInfo?.isFinalLevel ?? false,
          nextLevelName: levelInfo?.nextLevelName ?? null,
        });
      },
    });

    this.ui = new UIManager({
      initialSettings: this.audio.getSettings(),
      onStartGame: () =>
        this.stateManager.transition(GAME_STATES.PLAYING, { startCampaign: true }),
      onContinueCampaign: () => {
        if (!this.campaignProgress.hasSavedProgress) {
          return;
        }
        this.stateManager.transition(GAME_STATES.PLAYING, {
          loadLevelNumber: this.campaignProgress.continueLevelNumber,
        });
      },
      onOpenLevelSelect: () => this.stateManager.transition(GAME_STATES.LEVEL_SELECT),
      onOpenInstructions: () => this.stateManager.transition(GAME_STATES.INSTRUCTIONS),
      onSelectLevel: (levelNumber) => {
        if (levelNumber <= this.campaignProgress.highestUnlockedLevel) {
          this.stateManager.transition(GAME_STATES.PLAYING, {
            loadLevelNumber: levelNumber,
          });
        }
      },
      onOpenSettings: () => this.stateManager.transition(GAME_STATES.SETTINGS),
      onOpenCredits: () => this.stateManager.transition(GAME_STATES.CREDITS),
      onPause: () => this.stateManager.transition(GAME_STATES.PAUSED),
      onResume: () => this.stateManager.transition(GAME_STATES.PLAYING, { resume: true }),
      onRestart: () => this.stateManager.transition(GAME_STATES.PLAYING, { restart: true }),
      onReturnToMenu: () => this.stateManager.transition(GAME_STATES.MAIN_MENU),
      onRetry: () => this.stateManager.transition(GAME_STATES.PLAYING, { restart: true }),
      onContinueVictory: () => {
        if (this.levelManager.hasNextLevel()) {
          this.stateManager.transition(GAME_STATES.PLAYING, { loadNext: true });
        } else {
          this.stateManager.transition(GAME_STATES.PLAYING, { startCampaign: true });
        }
      },
      onDevGameOver: () => this.stateManager.transition(GAME_STATES.GAME_OVER),
      onDevVictory: () => {
        const result = this.levelManager.completeCurrentLevel();
        const info = this.levelManager.getCurrentLevelInfo();
        if (info) {
          const total = this.levelManager.getCount();
          const nextNum = result.hasNextLevel
            ? Math.min(total, info.levelNumber + 1)
            : info.levelNumber;
          this.#saveProgress({
            highestUnlockedLevel: Math.max(this.campaignProgress.highestUnlockedLevel, nextNum),
            continueLevelNumber: nextNum,
          });
        }
        this.stateManager.transition(GAME_STATES.VICTORY);
      },
      onSettingsChange: (settings) => {
        const updated = this.audio.setSettings(settings);
        this.effects.setEnabled(updated.effectsEnabled);
      },
      onResetSettings: () => {
        const defaults = this.audio.resetSettings();
        this.effects.setEnabled(defaults.effectsEnabled);
        return defaults;
      },
      onMenuInteraction: (kind) => this.audio.playMenuAction(kind),
    });

    this.handleUnload = () => this.destroy();
    this.handleUnlockAudio = () => this.audio.unlock();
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
      onDevVictory: () => {
        this.levelManager.completeCurrentLevel();
        this.stateManager.transition(GAME_STATES.VICTORY);
      },
      getFocusableControls: () => this.ui.getFocusableControls(),
    });

    this.#registerStates();
    this.#resetLevelRun();
    this.ui.init();
    this.#syncCampaignUI();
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
    window.addEventListener('pointerdown', this.handleUnlockAudio, { passive: true });
    window.addEventListener('keydown', this.handleUnlockAudio, { passive: true });

    this.isInitialized = true;
    this.stateManager.start(GAME_STATES.MAIN_MENU);
    this.loop.start();

    return true;
  }

  /**
   * Cleanly tear down loop, viewport, input manager, UI, audio, and state manager.
   */
  destroy() {
    if (!this.isInitialized) {
      return;
    }

    this.loop?.stop();
    this.viewport?.destroy();
    this.input?.destroy();
    this.ui.destroy();
    this.audio.destroy();
    this.stateManager.destroy();

    window.removeEventListener('pagehide', this.handleUnload);
    window.removeEventListener('pointerdown', this.handleUnlockAudio);
    window.removeEventListener('keydown', this.handleUnlockAudio);
    this.isInitialized = false;
  }

  /**
   * Bind a newly loaded GameMap cleanly and clear any references to previous levels.
   * @param {ReturnType<import('./world/map.js').createGameMap>} gameMap
   */
  #applyLoadedMap(gameMap) {
    this.gameMap = gameMap;
    this.doors = gameMap.doors;
    this.exits = gameMap.exits;
    this.prisms = gameMap.prisms;
    this.receivers = gameMap.receivers;
    this.sentries = gameMap.sentries;
    this.lightSources = gameMap.lightSources;

    this.scene.setMap(gameMap);
    this.player.setSpawn(gameMap.spawn.x, gameMap.spawn.y);

    this.lightBeamSystem.setSources(this.lightSources);
    this.lightBeamSystem.setPrisms(this.prisms);
    this.lightBeamSystem.setReceivers(this.receivers);

    const fogCfg = gameMap.seaFogConfig ?? { enabled: false, bands: [] };
    this.seaFogSystem.setEnabled(fogCfg.enabled);
    this.seaFogSystem.setBands(fogCfg.bands);

    this.puzzleSystem.setGroups(gameMap.puzzleGroups);

    const shadowCfg = gameMap.shadowConfig ?? { enabled: false, delaySeconds: 3.0 };
    this.shadow.setEnabled(Boolean(shadowCfg.enabled));
    this.shadow.setDelay(shadowCfg.delaySeconds ?? 3.0);
    this.shadow.proximityWarningRange = Math.max(
      24,
      Number(shadowCfg.proximityWarningRange ?? 120)
    );
    this.shadow.hazardRadius = Math.max(8, Number(shadowCfg.hazardRadius ?? 24));
    this.pathRecorder.historyDuration = Math.max(4.5, this.shadow.delaySeconds + 1.5);
  }

  #resetLevelRun() {
    if (!this.gameMap) {
      return;
    }
    this.isResetting = true;
    this.levelManager.completionLocked = false;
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
    this.lastFootstepHalfCycle = 0;
    this.prevHitPrismIds.clear();
    this.prevActiveReceiverIds.clear();
    this.prevFogRefracting = false;
    this.triggeredHintIndices.clear();
    this.effects.clear();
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
    this.prevHitPrismIds = new Set(this.lightBeamSystem.hitPrismIds);
    this.prevActiveReceiverIds = new Set(
      this.receivers.filter((r) => r.active).map((r) => r.id)
    );
    this.prevFogRefracting = this.lightBeamSystem.hitFogIds.size > 0;
    this.#evaluatePuzzles();
    this.prevObjectiveText = this.#resolveObjectiveText(this.#getAggregatedPuzzleSummary());
    this.#syncHUD();
    this.isResetting = false;
  }

  #getAggregatedPuzzleSummary() {
    const groups = this.puzzleSystem.getSummary();
    if (groups.length === 0) {
      return null;
    }
    let activeCount = 0;
    let totalCount = 0;
    for (const g of groups) {
      activeCount += g.activeCount;
      totalCount += g.totalCount;
    }
    return {
      activeCount,
      totalCount,
      isSolved: this.puzzleSystem.areAllSolved(),
      label: groups[0].label,
    };
  }

  #resolveObjectiveText(summary) {
    const objectives = this.gameMap?.objectives;
    if (!summary || summary.totalCount === 0) {
      return objectives?.default ?? 'Explore the deck and reach the stairwell exit';
    }
    if (summary.isSolved) {
      return objectives?.solved ?? 'Optical circuit active — Reach the unlocked exit';
    }
    return (
      objectives?.default ??
      `Align optical beacons (${summary.activeCount}/${summary.totalCount}) to unlock the exit`
    );
  }

  #resolveGameplayStatus(summary) {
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
    if (summary && summary.totalCount > 0 && summary.isSolved) {
      return { text: 'EXIT UNSEALED', tone: 'cyan' };
    }
    if (this.lightBeamSystem.hitFogIds.size > 0) {
      return { text: 'BEAM REFRACTED', tone: 'cyan' };
    }
    return { text: 'EXPLORING', tone: 'info' };
  }

  #syncHUD() {
    const summary = this.#getAggregatedPuzzleSummary();
    const objectiveText = this.#resolveObjectiveText(summary);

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
      puzzleSummary: summary,
      objectiveText,
      status: this.#resolveGameplayStatus(summary),
      shadowWarningLevel: this.shadow.warningLevel,
      prompt,
      notifications: this.notifications.getVisible(),
    });
  }

  #syncBeamStageFeedback() {
    if (this.isResetting) {
      return;
    }

    for (const prism of this.prisms) {
      const litNow = this.lightBeamSystem.hitPrismIds.has(prism.id);
      if (litNow && !this.prevHitPrismIds.has(prism.id)) {
        this.audio.playBeamActivate();
        this.effects.emitBeamActivate(prism.x, prism.y);
        this.notifications.notify({
          text: `Relay stage lit: ${prism.label}`,
          type: NOTIFICATION_TYPES.PUZZLE,
          tone: 'cyan',
          priority: NOTIFICATION_PRIORITIES.NORMAL,
          duration: 2.2,
          dedupeKey: `stage-${prism.id}`,
        });
      }
    }
    this.prevHitPrismIds = new Set(this.lightBeamSystem.hitPrismIds);

    for (const receiver of this.receivers) {
      if (receiver.active && !this.prevActiveReceiverIds.has(receiver.id)) {
        this.audio.playReceiverActivated();
        this.effects.emitReceiverActivated(receiver.x, receiver.y);
        this.prevActiveReceiverIds.add(receiver.id);
      } else if (!receiver.active) {
        this.prevActiveReceiverIds.delete(receiver.id);
      }
    }

    const fogNow = this.lightBeamSystem.hitFogIds.size > 0;
    if (fogNow && !this.prevFogRefracting) {
      this.notifications.notify({
        text: 'Sea fog refracting optical beam',
        type: NOTIFICATION_TYPES.OBJECTIVE,
        tone: 'cyan',
        priority: NOTIFICATION_PRIORITIES.LOW,
        duration: 2.4,
        dedupeKey: 'fog-refract',
      });
    }
    this.prevFogRefracting = fogNow;
  }

  #updateDelayedHints() {
    const hints = this.gameMap?.delayedHints;
    if (!Array.isArray(hints) || hints.length === 0 || this.levelCompletion.isCompleted) {
      return;
    }
    const summary = this.#getAggregatedPuzzleSummary();
    if (summary && summary.totalCount > 0 && summary.isSolved) {
      return;
    }

    const elapsed = this.gameTimer.elapsedSeconds;
    for (let i = 0; i < hints.length; i += 1) {
      if (this.triggeredHintIndices.has(i)) {
        continue;
      }
      const hint = hints[i];
      if (hint && elapsed >= Number(hint.delaySeconds) && hint.text) {
        this.triggeredHintIndices.add(i);
        this.notifications.notify({
          text: hint.text,
          type: NOTIFICATION_TYPES.OBJECTIVE,
          tone: 'gold',
          priority: NOTIFICATION_PRIORITIES.NORMAL,
          duration: 5.5,
          dedupeKey: 'delayed-hint',
        });
      }
    }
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
      this.sound.playPrismSelect();
      return;
    }

    if (prism.canRotate(playerBounds)) {
      if (prism.rotateClockwise()) {
        this.audio.playPrismRotate();
        this.effects.emitPrismRotate(prism.x, prism.y);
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
      stateName === GAME_STATES.PLAYING,
      this.lightBeamSystem.hitPrismIds
    );
    renderSentries(ctx, this.sentries);
    renderShadow(ctx, this.shadow);
    renderPlayer(ctx, this.player);
    this.effects.render(ctx);
    this.scene.renderForeground(ctx);
  }

  #registerStates() {
    const renderStandbyBackdrop = (ctx, stateName) => {
      this.scene.render(ctx, stateName);
    };

    // 1. MAIN_MENU: reset to Level 01 backdrop behind menu
    this.stateManager.register(GAME_STATES.MAIN_MENU, {
      enter: () => {
        this.#syncCampaignUI();
        if (this.levelManager.currentIndex !== 0) {
          const map = this.levelManager.startCampaign();
          if (map) {
            this.#applyLoadedMap(map);
          }
        }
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
        let switchedLevel = false;
        if (payload.startCampaign) {
          const map = this.levelManager.startCampaign();
          if (map) {
            this.#applyLoadedMap(map);
            switchedLevel = true;
            this.#saveProgress({
              highestUnlockedLevel: Math.max(this.campaignProgress.highestUnlockedLevel, 1),
              continueLevelNumber: 1,
            });
          }
          this.#resetLevelRun();
        } else if (Number.isInteger(payload.loadLevelNumber)) {
          const map = this.levelManager.loadLevelByNumber(payload.loadLevelNumber);
          if (map) {
            this.#applyLoadedMap(map);
            switchedLevel = true;
            this.#saveProgress({
              highestUnlockedLevel: Math.max(
                this.campaignProgress.highestUnlockedLevel,
                map.levelNumber
              ),
              continueLevelNumber: map.levelNumber,
            });
          }
          this.#resetLevelRun();
        } else if (payload.loadNext) {
          const res = this.levelManager.advanceToNextLevel();
          if (res.advanced && res.gameMap) {
            this.#applyLoadedMap(res.gameMap);
            switchedLevel = true;
            this.#saveProgress({
              highestUnlockedLevel: Math.max(
                this.campaignProgress.highestUnlockedLevel,
                res.gameMap.levelNumber
              ),
              continueLevelNumber: res.gameMap.levelNumber,
            });
          }
          this.#resetLevelRun();
        } else if (payload.restart) {
          const map = this.levelManager.restartCurrentLevel();
          if (map) {
            this.#applyLoadedMap(map);
          }
          this.#resetLevelRun();
        } else {
          this.gameTimer.resume();
        }

        if ((switchedLevel || payload.restart) && this.input) {
          this.input.mouse.lastClick = null;
        }
        if (switchedLevel && this.gameMap) {
          const num = String(this.gameMap.levelNumber).padStart(2, '0');
          this.notifications.notify({
            text: `Level ${num}: ${this.gameMap.name}`,
            type: NOTIFICATION_TYPES.OBJECTIVE,
            tone: 'cyan',
            priority: NOTIFICATION_PRIORITIES.HIGH,
            duration: 2.8,
            dedupeKey: 'level-banner',
          });
          if (this.gameMap.tutorialHint) {
            this.notifications.notify({
              text: this.gameMap.tutorialHint,
              type: NOTIFICATION_TYPES.OBJECTIVE,
              tone: 'gold',
              priority: NOTIFICATION_PRIORITIES.NORMAL,
              duration: 5.5,
              dedupeKey: 'tutorial-hint',
            });
          }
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
            this.audio.playDoorToggle(this.nearbyDoor.isOpen);
            this.effects.emitDoorInteract(
              this.nearbyDoor.x + this.nearbyDoor.width / 2,
              this.nearbyDoor.y + this.nearbyDoor.height / 2
            );
            this.notifications.notify({
              text: `${this.nearbyDoor.label} ${this.nearbyDoor.isOpen ? 'opened' : 'closed'}`,
              type: NOTIFICATION_TYPES.DOOR,
              tone: 'cyan',
              priority: NOTIFICATION_PRIORITIES.LOW,
              duration: 2.0,
              dedupeKey: `door-${this.nearbyDoor.id}`,
            });
          } else if (this.nearbyDoor.locked) {
            this.sound.playDoorLocked();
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
        this.effects.emitFogAmbient(dt, this.seaFogSystem);
        this.effects.update(dt);

        // Recalculate beams only when dirty, then re-evaluate optical puzzle state
        if (this.lightBeamSystem.update()) {
          this.#syncBeamStageFeedback();
          this.#evaluatePuzzles();
        }

        this.#updateDelayedHints();

        this.player.update(dt, this.input.getMovementVector(), this.collisionSystem);
        if (this.player.animState === 'walk') {
          const halfCycle = Math.floor(this.player.walkPhase / Math.PI);
          if (halfCycle !== this.lastFootstepHalfCycle) {
            this.lastFootstepHalfCycle = halfCycle;
            this.audio.playFootstep();
          }
        } else {
          this.lastFootstepHalfCycle = Math.floor(this.player.walkPhase / Math.PI);
        }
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
      this.audio.playShadowWarning(curShadowWarn > 0.55);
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
                this.sound.playSentryAlert();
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

    // 7. INSTRUCTIONS
    this.stateManager.register(GAME_STATES.INSTRUCTIONS, {
      update: (dt) => {
        this.scene.update(dt * 0.4);
      },
      render: (ctx) => renderStandbyBackdrop(ctx, GAME_STATES.INSTRUCTIONS),
    });

    // 8. LEVEL_SELECT
    this.stateManager.register(GAME_STATES.LEVEL_SELECT, {
      enter: () => {
        this.#syncCampaignUI();
      },
      update: (dt) => {
        this.scene.update(dt * 0.4);
      },
      render: (ctx) => renderStandbyBackdrop(ctx, GAME_STATES.LEVEL_SELECT),
    });

    // 9. CREDITS
    this.stateManager.register(GAME_STATES.CREDITS, {
      update: (dt) => {
        this.scene.update(dt * 0.4);
      },
      render: (ctx) => renderStandbyBackdrop(ctx, GAME_STATES.CREDITS),
    });
  }

  #loadSavedProgress() {
    const total = Math.max(1, this.levelManager.getCount());
    const fallback = {
      hasSavedProgress: false,
      highestUnlockedLevel: 1,
      continueLevelNumber: 1,
    };
    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }
    try {
      const raw = window.localStorage.getItem(this.progressStorageKey);
      if (!raw) {
        return fallback;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return fallback;
      }
      const unlocked = Math.max(
        1,
        Math.min(total, Math.floor(Number(parsed.highestUnlockedLevel) || 1))
      );
      const cont = Math.max(
        1,
        Math.min(unlocked, Math.floor(Number(parsed.continueLevelNumber) || 1))
      );
      return {
        hasSavedProgress: true,
        highestUnlockedLevel: unlocked,
        continueLevelNumber: cont,
      };
    } catch {
      return fallback;
    }
  }

  #saveProgress({ highestUnlockedLevel, continueLevelNumber }) {
    const total = Math.max(1, this.levelManager.getCount());
    const unlocked = Math.max(1, Math.min(total, Math.floor(Number(highestUnlockedLevel) || 1)));
    const cont = Math.max(1, Math.min(unlocked, Math.floor(Number(continueLevelNumber) || 1)));

    this.campaignProgress = {
      hasSavedProgress: true,
      highestUnlockedLevel: unlocked,
      continueLevelNumber: cont,
    };

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(this.progressStorageKey, JSON.stringify(this.campaignProgress));
      } catch {
        // Ignore blocked storage cleanly
      }
    }
    this.#syncCampaignUI();
  }

  #syncCampaignUI() {
    this.ui?.updateCampaignProgress({
      ...this.campaignProgress,
      levels: this.levelManager.getLevels(),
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
