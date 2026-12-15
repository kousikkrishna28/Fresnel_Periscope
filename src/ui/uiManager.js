/**
 * UI Manager
 *
 * Syncs all seven state overlays (MAIN_MENU, PLAYING, PAUSED, GAME_OVER,
 * VICTORY, SETTINGS, CREDITS) with StateManager transitions and exposes
 * clean focusable controls for keyboard navigation.
 */

import { GAME_STATES } from '../core/stateManager.js';

/**
 * Format elapsed seconds as MM:SS.
 * @param {number} seconds
 * @returns {string}
 */
export function formatWatchTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(whole / 60)).padStart(2, '0');
  const secs = String(whole % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export class UIManager {
  /**
   * @param {{
   *   onStartGame: () => void,
   *   onOpenSettings: () => void,
   *   onOpenCredits: () => void,
   *   onPause: () => void,
   *   onResume: () => void,
   *   onRestart: () => void,
   *   onReturnToMenu: () => void,
   *   onRetry: () => void,
   *   onContinueVictory: () => void,
   *   onDevGameOver: () => void,
   *   onDevVictory: () => void,
   *   onSettingsChange?: (settings: { musicVolume: number, sfxVolume: number }) => void,
   * }} actions
   */
  constructor(actions) {
    this.actions = actions;
    this.activeState = GAME_STATES.MAIN_MENU;

    this.screens = new Map([
      [GAME_STATES.MAIN_MENU, document.getElementById('screen-main-menu')],
      [GAME_STATES.PLAYING, document.getElementById('screen-playing')],
      [GAME_STATES.PAUSED, document.getElementById('screen-paused')],
      [GAME_STATES.GAME_OVER, document.getElementById('screen-game-over')],
      [GAME_STATES.VICTORY, document.getElementById('screen-victory')],
      [GAME_STATES.SETTINGS, document.getElementById('screen-settings')],
      [GAME_STATES.INSTRUCTIONS, document.getElementById('screen-instructions')],
      [GAME_STATES.LEVEL_SELECT, document.getElementById('screen-level-select')],
      [GAME_STATES.CREDITS, document.getElementById('screen-credits')],
    ]);

    this.continueCampaignBtn = document.getElementById('btn-continue-campaign');
    this.menuExitNote = document.getElementById('menu-exit-note');
    this.levelSelectGrid = document.getElementById('level-select-grid');

    this.hudTimer = document.getElementById('hud-timer');
    this.hudPuzzleStatus = document.getElementById('hud-puzzle-status');
    this.hudShadowWarning = document.getElementById('hud-shadow-warning');
    this.pausedTimer = document.getElementById('paused-timer');
    this.victoryTimer = document.getElementById('victory-timer');
    this.victoryTitle = document.getElementById('victory-title');
    this.victoryLevelName = document.getElementById('victory-level-name');
    this.victoryMessage = document.getElementById('victory-message');
    this.victoryContinueBtn = document.getElementById('btn-continue');
    this.devInputReadout = document.getElementById('dev-input-readout');

    this.masterSlider = document.getElementById('slider-master');
    this.masterValue = document.getElementById('value-master');
    this.musicSlider = document.getElementById('slider-music');
    this.musicValue = document.getElementById('value-music');
    this.sfxSlider = document.getElementById('slider-sfx');
    this.sfxValue = document.getElementById('value-sfx');
    this.muteToggleBtn = document.getElementById('btn-mute-toggle');
    this.effectsToggleBtn = document.getElementById('btn-effects-toggle');
    this.fullscreenToggleBtn = document.getElementById('btn-fullscreen-toggle');

    this.settings = {
      masterVolume: 85,
      musicVolume: 70,
      sfxVolume: 85,
      muted: false,
      effectsEnabled: true,
      ...(actions.initialSettings ?? {}),
    };

    this.bindings = [];
    this.handleFullscreenChange = () => this.syncDisplayControls();
  }

  init() {
    this.#bindClick('btn-continue-campaign', () => this.actions.onContinueCampaign?.());
    this.#bindClick('btn-start-game', () => this.actions.onStartGame());
    this.#bindClick('btn-level-select', () => this.actions.onOpenLevelSelect?.());
    this.#bindClick('btn-instructions', () => this.actions.onOpenInstructions?.());
    this.#bindClick('btn-settings', () => this.actions.onOpenSettings());
    this.#bindClick('btn-credits', () => this.actions.onOpenCredits());
    this.#bindClick('btn-exit-game', () => this.#handleExitRequest());

    this.#bindClick('btn-pause', () => this.actions.onPause());
    this.#bindClick('btn-dev-gameover', () => this.actions.onDevGameOver());
    this.#bindClick('btn-dev-victory', () => this.actions.onDevVictory());

    this.#bindClick('btn-resume', () => this.actions.onResume());
    this.#bindClick('btn-restart', () => this.actions.onRestart());
    this.#bindClick('btn-pause-menu', () => this.actions.onReturnToMenu());

    this.#bindClick('btn-retry', () => this.actions.onRetry());
    this.#bindClick('btn-gameover-menu', () => this.actions.onReturnToMenu());

    this.#bindClick('btn-continue', () => this.actions.onContinueVictory());
    this.#bindClick('btn-victory-menu', () => this.actions.onReturnToMenu());

    this.#bindClick('btn-settings-reset', () => {
      const defaults = this.actions.onResetSettings?.();
      if (defaults) {
        this.syncAudioControls(defaults);
      }
    });
    this.#bindClick('btn-settings-back', () => this.actions.onReturnToMenu());
    this.#bindClick('btn-instructions-back', () => this.actions.onReturnToMenu());
    this.#bindClick('btn-level-select-back', () => this.actions.onReturnToMenu());
    this.#bindClick('btn-credits-back', () => this.actions.onReturnToMenu());

    this.syncAudioControls();
    this.syncDisplayControls();

    if (this.masterSlider) {
      const onMasterInput = () => {
        this.settings.masterVolume = Number(this.masterSlider.value);
        this.syncAudioControls();
        this.actions.onSettingsChange?.({ ...this.settings });
      };
      this.masterSlider.addEventListener('input', onMasterInput);
      this.bindings.push([this.masterSlider, 'input', onMasterInput]);
    }

    if (this.musicSlider) {
      const onMusicInput = () => {
        this.settings.musicVolume = Number(this.musicSlider.value);
        this.syncAudioControls();
        this.actions.onSettingsChange?.({ ...this.settings });
      };
      this.musicSlider.addEventListener('input', onMusicInput);
      this.bindings.push([this.musicSlider, 'input', onMusicInput]);
    }

    if (this.sfxSlider) {
      const onSfxInput = () => {
        this.settings.sfxVolume = Number(this.sfxSlider.value);
        this.syncAudioControls();
        this.actions.onSettingsChange?.({ ...this.settings });
      };
      this.sfxSlider.addEventListener('input', onSfxInput);
      this.bindings.push([this.sfxSlider, 'input', onSfxInput]);
    }

    if (this.muteToggleBtn) {
      const onMuteClick = () => {
        this.settings.muted = !this.settings.muted;
        this.syncAudioControls();
        this.actions.onSettingsChange?.({ ...this.settings });
      };
      this.muteToggleBtn.addEventListener('click', onMuteClick);
      this.bindings.push([this.muteToggleBtn, 'click', onMuteClick]);
    }

    if (this.effectsToggleBtn) {
      const onEffectsClick = () => {
        this.settings.effectsEnabled = !this.settings.effectsEnabled;
        this.syncAudioControls();
        this.actions.onSettingsChange?.({ ...this.settings });
      };
      this.effectsToggleBtn.addEventListener('click', onEffectsClick);
      this.bindings.push([this.effectsToggleBtn, 'click', onEffectsClick]);
    }

    if (this.fullscreenToggleBtn) {
      const onFullscreenClick = () => {
        this.#toggleFullscreen();
      };
      this.fullscreenToggleBtn.addEventListener('click', onFullscreenClick);
      this.bindings.push([this.fullscreenToggleBtn, 'click', onFullscreenClick]);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', this.handleFullscreenChange);
      this.bindings.push([document, 'fullscreenchange', this.handleFullscreenChange]);
    }

    if (this.levelSelectGrid) {
      const onLevelGridClick = (event) => {
        const card =
          event.target instanceof Element ? event.target.closest('.level-card') : null;
        if (!card || card.disabled) {
          return;
        }
        const levelNum = Number(card.dataset.levelNumber);
        if (Number.isInteger(levelNum)) {
          this.actions.onMenuInteraction?.('click');
          this.actions.onSelectLevel?.(levelNum);
        }
      };
      this.levelSelectGrid.addEventListener('click', onLevelGridClick);
      this.bindings.push([this.levelSelectGrid, 'click', onLevelGridClick]);
    }
  }

  syncAudioControls(nextSettings) {
    if (nextSettings) {
      this.settings = { ...this.settings, ...nextSettings };
    }
    if (this.masterSlider) {
      this.masterSlider.value = String(this.settings.masterVolume);
    }
    if (this.masterValue) {
      this.masterValue.textContent = `${this.settings.masterVolume}%`;
    }
    if (this.musicSlider) {
      this.musicSlider.value = String(this.settings.musicVolume);
    }
    if (this.musicValue) {
      this.musicValue.textContent = `${this.settings.musicVolume}%`;
    }
    if (this.sfxSlider) {
      this.sfxSlider.value = String(this.settings.sfxVolume);
    }
    if (this.sfxValue) {
      this.sfxValue.textContent = `${this.settings.sfxVolume}%`;
    }
    if (this.muteToggleBtn) {
      const muted = Boolean(this.settings.muted);
      this.muteToggleBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
      this.muteToggleBtn.textContent = muted ? 'SOUND: MUTED' : 'SOUND: ACTIVE';
    }
    if (this.effectsToggleBtn) {
      const enabled = Boolean(this.settings.effectsEnabled ?? true);
      this.effectsToggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      this.effectsToggleBtn.textContent = enabled ? 'EFFECTS: ON' : 'EFFECTS: OFF';
    }
  }

  syncDisplayControls() {
    if (!this.fullscreenToggleBtn || typeof document === 'undefined') {
      return;
    }
    const supported = Boolean(document.fullscreenEnabled);
    this.fullscreenToggleBtn.disabled = !supported;
    if (!supported) {
      this.fullscreenToggleBtn.setAttribute('aria-pressed', 'false');
      this.fullscreenToggleBtn.textContent = 'FULLSCREEN: N/A';
      return;
    }
    const active = Boolean(document.fullscreenElement);
    this.fullscreenToggleBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    this.fullscreenToggleBtn.textContent = active ? 'FULLSCREEN: ON' : 'FULLSCREEN: OFF';
  }

  #toggleFullscreen() {
    if (typeof document === 'undefined' || !document.fullscreenEnabled) {
      this.syncDisplayControls();
      return;
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {
        this.syncDisplayControls();
      });
    } else {
      const target = document.documentElement;
      if (target && typeof target.requestFullscreen === 'function') {
        target.requestFullscreen().catch(() => {
          this.syncDisplayControls();
        });
      }
    }
  }

  #handleExitRequest() {
    if (typeof window !== 'undefined') {
      try {
        window.close();
      } catch {
        // Browsers ignore window.close() on tabs not opened via script
      }
    }
    if (this.menuExitNote) {
      this.menuExitNote.textContent =
        'Browser security prevents closing this window via script. You may close this tab safely.';
      this.menuExitNote.hidden = false;
    }
  }

  /**
   * Update conditional Continue button and Level Select cards from real campaign progress.
   * @param {{
   *   hasSavedProgress: boolean,
   *   continueLevelNumber: number,
   *   highestUnlockedLevel: number,
   *   levels: Array<{ index: number, id: string, levelNumber: number, name: string, description: string }>
   * }} progress
   */
  updateCampaignProgress(progress) {
    if (!progress) {
      return;
    }

    if (this.continueCampaignBtn) {
      const showContinue = Boolean(progress.hasSavedProgress);
      this.continueCampaignBtn.hidden = !showContinue;
      if (showContinue) {
        const padded = String(progress.continueLevelNumber ?? 1).padStart(2, '0');
        this.continueCampaignBtn.textContent = `CONTINUE (LEVEL ${padded})`;
      }
    }

    if (this.levelSelectGrid && Array.isArray(progress.levels)) {
      this.levelSelectGrid.replaceChildren();
      const unlockedMax = Math.max(1, Number(progress.highestUnlockedLevel ?? 1));

      for (const lvl of progress.levels) {
        const unlocked = lvl.levelNumber <= unlockedMax;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card';
        card.disabled = !unlocked;
        card.dataset.levelNumber = String(lvl.levelNumber);

        const header = document.createElement('span');
        header.className = 'level-card-header';

        const num = document.createElement('span');
        num.className = 'level-card-num';
        num.textContent = `LEVEL ${String(lvl.levelNumber).padStart(2, '0')}`;

        const status = document.createElement('span');
        status.className = 'level-card-status';
        status.textContent = unlocked ? 'UNLOCKED' : 'LOCKED';

        header.append(num, status);

        const title = document.createElement('span');
        title.className = 'level-card-title';
        title.textContent = lvl.name;

        const desc = document.createElement('span');
        desc.className = 'level-card-desc';
        desc.textContent = lvl.description;

        card.append(header, title, desc);
        this.levelSelectGrid.append(card);
      }
    }
  }

  /**
   * Show the overlay corresponding to nextState and hide all others.
   * @param {string} nextState
   * @param {{ watchSeconds?: number }} [meta]
   */
  showState(nextState, meta = {}) {
    this.activeState = nextState;

    for (const [stateName, el] of this.screens.entries()) {
      if (!el) {
        continue;
      }

      if (stateName === nextState) {
        el.hidden = false;
        window.requestAnimationFrame(() => {
          if (this.activeState === stateName) {
            el.classList.add('is-visible');
          }
        });
      } else {
        el.classList.remove('is-visible');
        el.hidden = true;
      }
    }

    if (typeof meta.watchSeconds === 'number') {
      this.updateWatchTimer(meta.watchSeconds);
    }

    if (nextState === GAME_STATES.VICTORY) {
      if (this.victoryTitle) {
        this.victoryTitle.textContent = meta.isFinalLevel ? 'FINAL VICTORY' : 'LEVEL COMPLETE';
      }
      if (this.victoryLevelName && meta.levelName) {
        const prefix =
          typeof meta.levelNumber === 'number'
            ? `LEVEL ${String(meta.levelNumber).padStart(2, '0')} // `
            : '';
        this.victoryLevelName.textContent = `${prefix}${meta.levelName}`;
      }
      if (this.victoryMessage && meta.completionMessage) {
        this.victoryMessage.textContent = meta.completionMessage;
      }
      if (this.victoryContinueBtn) {
        this.victoryContinueBtn.textContent = meta.isFinalLevel
          ? 'PLAY AGAIN (LEVEL 01)'
          : `CONTINUE (${meta.nextLevelName ?? 'NEXT LEVEL'})`;
      }
    }

    if (nextState === GAME_STATES.MAIN_MENU && this.menuExitNote) {
      this.menuExitNote.hidden = true;
    }

    if (nextState === GAME_STATES.SETTINGS) {
      this.syncDisplayControls();
    }

    // Focus primary control on modal/menu screens for immediate Enter/Arrow usage
    if (nextState !== GAME_STATES.PLAYING) {
      const controls = this.getFocusableControls();
      if (controls.length > 0) {
        window.requestAnimationFrame(() => {
          controls[0].focus();
        });
      }
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  /**
   * Update optical beacon receiver puzzle progress on the HUD.
   * @param {{ activeCount: number, totalCount: number, isSolved: boolean } | null} groupSummary
   */
  updatePuzzleStatus(groupSummary) {
    if (!this.hudPuzzleStatus || !groupSummary) {
      return;
    }

    const label = groupSummary.isSolved
      ? `BEACONS: ${groupSummary.activeCount}/${groupSummary.totalCount} (UNLOCKED)`
      : `BEACONS: ${groupSummary.activeCount}/${groupSummary.totalCount}`;
    this.hudPuzzleStatus.textContent = label;
    this.hudPuzzleStatus.classList.toggle('is-solved', Boolean(groupSummary.isSolved));
  }

  /**
   * Show or hide the shadow proximity warning pill on the HUD.
   * @param {number} warningLevel - Normalized 0..1 proximity warning intensity.
   */
  updateShadowWarning(warningLevel) {
    if (!this.hudShadowWarning) {
      return;
    }
    const show = warningLevel > 0;
    this.hudShadowWarning.hidden = !show;
    if (show) {
      this.hudShadowWarning.textContent = warningLevel > 0.55 ? 'ECHO DANGER' : 'ECHO NEAR';
    }
  }

  /**
   * Update timer readouts across HUD, Pause, and Victory screens.
   * @param {number} watchSeconds
   */
  updateWatchTimer(watchSeconds) {
    const formatted = formatWatchTime(watchSeconds);
    if (this.hudTimer) {
      this.hudTimer.textContent = formatted;
    }
    if (this.pausedTimer) {
      this.pausedTimer.textContent = formatted;
    }
    if (this.victoryTimer) {
      this.victoryTimer.textContent = formatted;
    }
  }

  /**
   * Update temporary dev-only input, player, and selected prism telemetry in PLAYING HUD.
   * @param {{ heldKeys: string[], mouse: { x: number, y: number, lastClick: { x: number, y: number } | null } }} snapshot
   * @param {{ x: number, y: number, animState: string }} [playerSnapshot]
   * @param {{ id: string, orientation: number } | null} [selectedPrism]
   */
  updateDevInput(snapshot, playerSnapshot, selectedPrism = null) {
    if (!this.devInputReadout || !snapshot) {
      return;
    }

    const keysText = snapshot.heldKeys.length > 0 ? snapshot.heldKeys.join('+') : '—';
    const mx = Math.round(snapshot.mouse.x);
    const my = Math.round(snapshot.mouse.y);
    const clickInfo = snapshot.mouse.lastClick
      ? ` | CLICK: ${Math.round(snapshot.mouse.lastClick.x)}, ${Math.round(snapshot.mouse.lastClick.y)}`
      : '';
    const posInfo = playerSnapshot
      ? ` | POS: ${Math.round(playerSnapshot.x)}, ${Math.round(playerSnapshot.y)} (${playerSnapshot.animState})`
      : '';
    const prismInfo = selectedPrism
      ? ` | PRISM: ${selectedPrism.id} (${selectedPrism.orientation}°)`
      : '';
    this.devInputReadout.textContent = `KEYS: ${keysText}${posInfo}${prismInfo} | MOUSE: ${mx}, ${my}${clickInfo}`;
  }

  /**
   * Return ordered interactive controls inside the currently active state screen.
   * @returns {HTMLElement[]}
   */
  getFocusableControls() {
    const activeScreen = this.screens.get(this.activeState);
    if (!activeScreen || activeScreen.hidden) {
      return [];
    }
    return Array.from(
      activeScreen.querySelectorAll('button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden])')
    );
  }

  destroy() {
    for (const [el, eventName, handler] of this.bindings) {
      el.removeEventListener(eventName, handler);
    }
    this.bindings = [];
  }

  #bindClick(id, handler) {
    const el = document.getElementById(id);
    if (!el) {
      return;
    }
    const wrapped = () => {
      this.actions.onMenuInteraction?.('click');
      handler();
    };
    el.addEventListener('click', wrapped);
    this.bindings.push([el, 'click', wrapped]);
  }
}
