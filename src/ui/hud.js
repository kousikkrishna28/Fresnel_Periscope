/**
 * Reusable Heads-Up Display (HUD) Module
 *
 * Strictly decoupled from gameplay logic: reads pre-computed state snapshots
 * from Level metadata, GameTimer, PuzzleSystem, Sentries, Shadow, Interactables,
 * and NotificationSystem, and updates responsive DOM HUD components cleanly.
 */

import { GAME_STATES } from '../core/stateManager.js';

export function formatInteractKey(keyCode) {
  if (!keyCode || typeof keyCode !== 'string') {
    return 'E';
  }
  if (keyCode.startsWith('Key')) {
    return keyCode.slice(3).toUpperCase();
  }
  return keyCode.toUpperCase();
}

/**
 * Resolve a single non-conflicting contextual interaction prompt from already
 * prioritized nearby entities (never recomputes collision/puzzle logic).
 *
 * @param {{
 *   nearbyDoor?: object | null,
 *   nearbyPrism?: object | null,
 *   nearbyExit?: object | null,
 *   playerBounds?: { x: number, y: number, width: number, height: number } | null,
 * }} context
 * @returns {{ keyLabel: string, actionText: string, tone: string } | null}
 */
export function resolveInteractionPrompt(context = {}) {
  const { nearbyDoor, nearbyPrism, nearbyExit, playerBounds } = context;

  if (nearbyDoor) {
    const keyLabel = formatInteractKey(nearbyDoor.interactKey);
    if (nearbyDoor.locked) {
      return {
        keyLabel: 'LOCKED',
        actionText: `${nearbyDoor.label} — Align optical circuit`,
        tone: 'warning',
      };
    }
    if (playerBounds && typeof nearbyDoor.isBlockedByPlayer === 'function' && nearbyDoor.isBlockedByPlayer(playerBounds)) {
      return {
        keyLabel: 'CLEAR',
        actionText: `Step clear of ${nearbyDoor.label}`,
        tone: 'warning',
      };
    }
    return {
      keyLabel,
      actionText: `${nearbyDoor.isOpen ? 'Close' : 'Open'} ${nearbyDoor.label}`,
      tone: nearbyDoor.isOpen ? 'cyan' : 'gold',
    };
  }

  if (nearbyPrism) {
    const keyLabel = formatInteractKey(nearbyPrism.interactKey);
    return {
      keyLabel,
      actionText: nearbyPrism.selected
        ? `Rotate ${nearbyPrism.label} (${nearbyPrism.orientation}°)`
        : `Select ${nearbyPrism.label} (${nearbyPrism.orientation}°)`,
      tone: nearbyPrism.selected ? 'gold' : 'cyan',
    };
  }

  if (nearbyExit && nearbyExit.active) {
    return {
      keyLabel: 'EXIT',
      actionText: `Enter ${nearbyExit.label}`,
      tone: 'gold',
    };
  }

  return null;
}

export class HUD {
  constructor() {
    this.levelBadge = document.getElementById('hud-level-badge');
    this.timerEl = document.getElementById('hud-timer');
    this.timerLabelEl = document.getElementById('hud-timer-label');
    this.puzzleStatusEl = document.getElementById('hud-puzzle-status');
    this.gameplayStatusEl = document.getElementById('hud-gameplay-status');
    this.shadowWarningEl = document.getElementById('hud-shadow-warning');
    this.objectiveEl = document.getElementById('hud-objective-text');
    this.promptEl = document.getElementById('hud-interaction-prompt');
    this.promptKeyEl = document.getElementById('hud-prompt-key');
    this.promptTextEl = document.getElementById('hud-prompt-text');
    this.notificationsEl = document.getElementById('hud-notifications');

    this.lastState = null;
    this.lastLevelText = '';
    this.lastTimerText = '';
    this.lastTimerLabel = '';
    this.lastPuzzleText = '';
    this.lastPuzzleSolved = null;
    this.lastStatusText = '';
    this.lastStatusTone = '';
    this.lastObjectiveText = '';
    this.lastPromptKey = null;
    this.lastPromptText = null;
    this.lastPromptTone = null;
    this.notificationNodes = new Map();
  }

  /**
   * Adapt HUD visibility/status for the active GameState.
   * (#screen-playing itself is hidden in non-PLAYING states by UIManager.)
   * @param {string} stateName
   */
  setGameState(stateName) {
    this.lastState = stateName;
    if (stateName !== GAME_STATES.PLAYING && this.promptEl) {
      this.promptEl.hidden = true;
      this.lastPromptKey = null;
      this.lastPromptText = null;
    }
    if (stateName === GAME_STATES.MAIN_MENU || stateName === GAME_STATES.SETTINGS || stateName === GAME_STATES.CREDITS) {
      this.clearNotifications();
    }
  }

  clearNotifications() {
    for (const node of this.notificationNodes.values()) {
      node.remove();
    }
    this.notificationNodes.clear();
  }

  /**
   * Render read-only snapshots from existing systems into HUD components.
   *
   * @param {{
   *   levelNumber?: number,
   *   levelName?: string,
   *   timer?: { formatted: string, mode: string, paused: boolean, expired: boolean } | null,
   *   puzzleSummary?: { activeCount: number, totalCount: number, isSolved: boolean } | null,
   *   objectiveText?: string,
   *   status?: { text: string, tone: 'info' | 'cyan' | 'gold' | 'warning' | 'danger' },
   *   shadowWarningLevel?: number,
   *   prompt?: { keyLabel: string, actionText: string, tone: string } | null,
   *   notifications?: Array<{ id: number, text: string, tone: string, opacity: number }>,
   * }} data
   */
  render(data = {}) {
    this.#renderLevel(data.levelNumber, data.levelName);
    this.#renderTimer(data.timer);
    this.#renderPuzzle(data.puzzleSummary);
    this.#renderStatus(data.status);
    this.#renderShadowWarning(data.shadowWarningLevel ?? 0);
    this.#renderObjective(data.objectiveText);
    this.#renderPrompt(data.prompt ?? null);
    this.#renderNotifications(data.notifications ?? []);
  }

  #renderLevel(levelNumber, levelName) {
    if (!this.levelBadge || !levelName) {
      return;
    }
    const numStr = String(Math.max(1, Number(levelNumber) || 1)).padStart(2, '0');
    const text = `LVL ${numStr} // ${levelName}`;
    if (text !== this.lastLevelText) {
      this.levelBadge.textContent = text;
      this.lastLevelText = text;
    }
  }

  #renderTimer(timer) {
    if (!timer) {
      return;
    }
    if (this.timerEl && timer.formatted !== this.lastTimerText) {
      this.timerEl.textContent = timer.formatted;
      this.lastTimerText = timer.formatted;
    }
    if (this.timerLabelEl) {
      const modeLabel = timer.mode === 'countdown' ? 'REMAINING' : 'WATCH';
      if (modeLabel !== this.lastTimerLabel) {
        this.timerLabelEl.textContent = modeLabel;
        this.lastTimerLabel = modeLabel;
      }
    }
  }

  #renderPuzzle(summary) {
    if (!this.puzzleStatusEl) {
      return;
    }

    if (!summary || summary.totalCount === 0) {
      const text = 'RECEIVERS: NONE';
      if (text !== this.lastPuzzleText) {
        this.puzzleStatusEl.textContent = text;
        this.lastPuzzleText = text;
      }
      if (this.lastPuzzleSolved !== false) {
        this.puzzleStatusEl.classList.remove('is-solved');
        this.lastPuzzleSolved = false;
      }
      return;
    }

    const solved = Boolean(summary.isSolved);
    const text = solved
      ? `RECEIVERS: ${summary.activeCount}/${summary.totalCount} (ALIGNED)`
      : `RECEIVERS: ${summary.activeCount}/${summary.totalCount}`;

    if (text !== this.lastPuzzleText) {
      this.puzzleStatusEl.textContent = text;
      this.lastPuzzleText = text;
    }
    if (solved !== this.lastPuzzleSolved) {
      this.puzzleStatusEl.classList.toggle('is-solved', solved);
      this.lastPuzzleSolved = solved;
    }
  }

  #renderStatus(status) {
    if (!this.gameplayStatusEl || !status) {
      return;
    }
    if (status.text !== this.lastStatusText) {
      this.gameplayStatusEl.textContent = status.text;
      this.lastStatusText = status.text;
    }
    const tone = status.tone ?? 'info';
    if (tone !== this.lastStatusTone) {
      this.gameplayStatusEl.dataset.tone = tone;
      this.lastStatusTone = tone;
    }
  }

  #renderShadowWarning(warningLevel) {
    if (!this.shadowWarningEl) {
      return;
    }
    const show = warningLevel > 0;
    this.shadowWarningEl.hidden = !show;
    if (show) {
      const nextText = warningLevel > 0.55 ? 'ECHO DANGER' : 'ECHO NEAR';
      if (this.shadowWarningEl.textContent !== nextText) {
        this.shadowWarningEl.textContent = nextText;
      }
    }
  }

  #renderObjective(objectiveText) {
    if (!this.objectiveEl || !objectiveText) {
      return;
    }
    if (objectiveText !== this.lastObjectiveText) {
      this.objectiveEl.textContent = objectiveText;
      this.lastObjectiveText = objectiveText;
    }
  }

  #renderPrompt(prompt) {
    if (!this.promptEl) {
      return;
    }

    if (!prompt) {
      if (!this.promptEl.hidden) {
        this.promptEl.hidden = true;
      }
      this.lastPromptKey = null;
      this.lastPromptText = null;
      this.lastPromptTone = null;
      return;
    }

    if (this.promptEl.hidden) {
      this.promptEl.hidden = false;
    }

    if (this.promptKeyEl && prompt.keyLabel !== this.lastPromptKey) {
      this.promptKeyEl.textContent = prompt.keyLabel;
      this.lastPromptKey = prompt.keyLabel;
    }
    if (this.promptTextEl && prompt.actionText !== this.lastPromptText) {
      this.promptTextEl.textContent = prompt.actionText;
      this.lastPromptText = prompt.actionText;
    }
    const tone = prompt.tone ?? 'gold';
    if (tone !== this.lastPromptTone) {
      this.promptEl.dataset.tone = tone;
      this.lastPromptTone = tone;
    }
  }

  #renderNotifications(visibleItems) {
    if (!this.notificationsEl) {
      return;
    }

    const activeIds = new Set();
    for (const item of visibleItems) {
      activeIds.add(item.id);
      let node = this.notificationNodes.get(item.id);
      if (!node) {
        node = document.createElement('div');
        node.className = 'hud-notification';
        this.notificationNodes.set(item.id, node);
      }

      if (node.dataset.tone !== item.tone) {
        node.dataset.tone = item.tone;
      }
      if (node.textContent !== item.text) {
        node.textContent = item.text;
      }
      node.style.opacity = String(Number(item.opacity.toFixed(3)));
      this.notificationsEl.appendChild(node);
    }

    for (const [id, node] of this.notificationNodes.entries()) {
      if (!activeIds.has(id)) {
        node.remove();
        this.notificationNodes.delete(id);
      }
    }
  }
}
