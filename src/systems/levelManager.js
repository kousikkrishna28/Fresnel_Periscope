/**
 * Reusable Seven-Level Campaign & Validation Manager
 *
 * Manages registration, validation, loading, restarting, progression, and safe
 * transitions across all lighthouse levels without coupling level data to
 * core gameplay systems.
 */

import { createGameMap } from '../world/map.js';

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function isPointInGrid(col, row, cols, rows) {
  return (
    Number.isFinite(col) &&
    Number.isFinite(row) &&
    col >= 0 &&
    col <= cols &&
    row >= 0 &&
    row <= rows
  );
}

/**
 * Validate a structured level configuration before instantiation.
 * Reports descriptive errors without throwing so bad data never crashes the game.
 *
 * @param {object} config
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateLevelConfig(config) {
  const errors = [];
  const warnings = [];

  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Level config must be a non-null object.'], warnings };
  }

  if (!isNonEmptyString(config.id)) {
    errors.push('Missing or invalid required string field: id.');
  }
  if (!Number.isInteger(config.levelNumber) || config.levelNumber < 1) {
    errors.push(`Invalid levelNumber (${config.levelNumber}); expected integer >= 1.`);
  }
  if (!isNonEmptyString(config.name)) {
    errors.push('Missing or invalid required string field: name.');
  }
  if (!isNonEmptyString(config.description)) {
    warnings.push(`Level "${config.id ?? 'unknown'}" is missing description.`);
  }

  const tileSize = config.tileSize ?? 40;
  if (!Number.isFinite(tileSize) || tileSize < 16 || tileSize > 128) {
    errors.push(`Invalid tileSize (${config.tileSize}); expected finite number in [16, 128].`);
  }

  let rows = 0;
  let cols = 0;
  if (!Array.isArray(config.layout) || config.layout.length < 3) {
    errors.push('Missing or too-small layout array (minimum 3 rows).');
  } else {
    rows = config.layout.length;
    cols = typeof config.layout[0] === 'string' ? config.layout[0].length : 0;
    if (cols < 3) {
      errors.push('Layout row width must be at least 3 columns.');
    } else {
      for (let r = 0; r < rows; r += 1) {
        if (typeof config.layout[r] !== 'string' || config.layout[r].length !== cols) {
          errors.push(`Layout row ${r} length mismatch (expected ${cols}).`);
          break;
        }
      }
    }
  }

  if (
    !config.spawn ||
    !isPointInGrid(config.spawn.col, config.spawn.row, Math.max(1, cols), Math.max(1, rows))
  ) {
    errors.push('Missing or out-of-bounds spawn { col, row }.');
  }

  if (!Array.isArray(config.exits) || config.exits.length === 0) {
    errors.push('Level must define at least one exit in exits[].');
  }

  const seenEntityIds = new Set();
  const checkEntityId = (kind, entity, index) => {
    if (!entity || !isNonEmptyString(entity.id)) {
      errors.push(`${kind}[${index}] is missing a valid string id.`);
      return;
    }
    if (seenEntityIds.has(entity.id)) {
      errors.push(`Duplicate entity id "${entity.id}" found in ${kind}[${index}].`);
      return;
    }
    seenEntityIds.add(entity.id);
  };

  if (cols >= 3 && rows >= 3) {
    const checkPos = (kind, items) => {
      if (!Array.isArray(items)) {
        return;
      }
      items.forEach((item, idx) => {
        checkEntityId(kind, item, idx);
        if (!item || !isPointInGrid(item.col, item.row, cols, rows)) {
          errors.push(`${kind}[${idx}] ("${item?.id ?? idx}") has invalid position (${item?.col}, ${item?.row}).`);
        }
      });
    };

    checkPos('doors', config.doors);
    checkPos('exits', config.exits);
    checkPos('prisms', config.prisms);
    checkPos('lightSources', config.lightSources);
    checkPos('receivers', config.receivers);

    if (Array.isArray(config.sentries)) {
      config.sentries.forEach((sentry, idx) => {
        checkEntityId('sentries', sentry, idx);
        if (!Array.isArray(sentry?.waypoints) || sentry.waypoints.length === 0) {
          errors.push(`sentries[${idx}] ("${sentry?.id ?? idx}") requires a non-empty waypoints array.`);
        } else {
          sentry.waypoints.forEach((wp, wpIdx) => {
            if (!wp || !isPointInGrid(wp.col, wp.row, cols, rows)) {
              errors.push(
                `sentries[${idx}].waypoints[${wpIdx}] ("${sentry.id}") out of bounds (${wp?.col}, ${wp?.row}).`
              );
            }
          });
        }
      });
    }

    if (Array.isArray(config.seaFog?.bands)) {
      config.seaFog.bands.forEach((band, idx) => {
        checkEntityId('seaFog.bands', band, idx);
        if (!band || !isPointInGrid(band.col, band.row, cols, rows)) {
          errors.push(`seaFog.bands[${idx}] ("${band?.id ?? idx}") out of bounds.`);
        }
        if (!(band?.widthTiles > 0) || !(band?.heightTiles > 0)) {
          errors.push(`seaFog.bands[${idx}] ("${band?.id ?? idx}") requires positive widthTiles/heightTiles.`);
        }
      });
    }
  }

  if (Array.isArray(config.puzzleGroups)) {
    const groupIds = new Set();
    const receiverIds = new Set((config.receivers ?? []).map((r) => r?.id).filter(Boolean));
    const exitIds = new Set((config.exits ?? []).map((e) => e?.id).filter(Boolean));
    const doorIds = new Set((config.doors ?? []).map((d) => d?.id).filter(Boolean));

    config.puzzleGroups.forEach((group, idx) => {
      if (!group || !isNonEmptyString(group.id)) {
        errors.push(`puzzleGroups[${idx}] is missing a valid id.`);
        return;
      }
      if (groupIds.has(group.id)) {
        errors.push(`Duplicate puzzleGroup id "${group.id}".`);
      }
      groupIds.add(group.id);

      for (const rid of group.receiverIds ?? []) {
        if (!receiverIds.has(rid)) {
          errors.push(`puzzleGroups["${group.id}"] references unknown receiver "${rid}".`);
        }
      }
      for (const eid of group.targetExitIds ?? []) {
        if (!exitIds.has(eid)) {
          errors.push(`puzzleGroups["${group.id}"] references unknown exit "${eid}".`);
        }
      }
      for (const did of group.targetDoorIds ?? []) {
        if (!doorIds.has(did)) {
          errors.push(`puzzleGroups["${group.id}"] references unknown door "${did}".`);
        }
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export class LevelManager {
  /**
   * @param {{
   *   levels?: object[],
   *   onLevelLoaded?: (payload: {
   *     config: object,
   *     gameMap: ReturnType<typeof createGameMap>,
   *     index: number,
   *     totalLevels: number,
   *     isFinalLevel: boolean,
   *   }) => void,
   *   onError?: (message: string, details?: string[]) => void,
   * }} [options]
   */
  constructor(options = {}) {
    this.levels = [];
    this.validationErrors = [];
    this.currentIndex = -1;
    this.currentGameMap = null;
    this.completionLocked = false;

    this.onLevelLoaded = options.onLevelLoaded ?? null;
    this.onError = options.onError ?? null;

    if (Array.isArray(options.levels)) {
      this.registerLevels(options.levels);
    }
  }

  /**
   * Register and validate an array of level configurations cleanly.
   * Invalid configurations are logged and skipped without crashing.
   * @param {object[]} levelConfigs
   * @returns {number} Number of valid levels registered.
   */
  registerLevels(levelConfigs) {
    this.levels = [];
    this.validationErrors = [];

    if (!Array.isArray(levelConfigs)) {
      this.#reportError('registerLevels expected an array of level configurations.');
      return 0;
    }

    const seenNumbers = new Set();
    const seenIds = new Set();

    for (let i = 0; i < levelConfigs.length; i += 1) {
      const cfg = levelConfigs[i];
      const result = validateLevelConfig(cfg);
      if (!result.valid) {
        const msg = `Invalid level config at index ${i} ("${cfg?.id ?? 'unknown'}")`;
        this.validationErrors.push({ index: i, id: cfg?.id ?? null, errors: result.errors });
        this.#reportError(msg, result.errors);
        continue;
      }

      if (seenIds.has(cfg.id)) {
        this.#reportError(`Duplicate level id "${cfg.id}" skipped.`);
        continue;
      }
      if (seenNumbers.has(cfg.levelNumber)) {
        this.#reportError(`Duplicate levelNumber ${cfg.levelNumber} skipped.`);
        continue;
      }

      seenIds.add(cfg.id);
      seenNumbers.add(cfg.levelNumber);
      this.levels.push(cfg);
    }

    this.levels.sort((a, b) => a.levelNumber - b.levelNumber);
    return this.levels.length;
  }

  getCount() {
    return this.levels.length;
  }

  getLevels() {
    return this.levels.map((lvl, idx) => ({
      index: idx,
      id: lvl.id,
      levelNumber: lvl.levelNumber,
      name: lvl.name,
      description: lvl.description ?? '',
    }));
  }

  getCurrentLevelConfig() {
    return this.currentIndex >= 0 && this.currentIndex < this.levels.length
      ? this.levels[this.currentIndex]
      : null;
  }

  getCurrentLevelInfo() {
    const cfg = this.getCurrentLevelConfig();
    if (!cfg) {
      return null;
    }
    return {
      id: cfg.id,
      levelNumber: cfg.levelNumber,
      name: cfg.name,
      description: cfg.description ?? '',
      index: this.currentIndex,
      totalLevels: this.levels.length,
      isFinalLevel: !this.hasNextLevel(),
      nextLevelName: this.hasNextLevel() ? this.levels[this.currentIndex + 1].name : null,
    };
  }

  hasNextLevel() {
    return this.currentIndex >= 0 && this.currentIndex + 1 < this.levels.length;
  }

  /**
   * Load a level by 0-based index, levelNumber, or string id.
   * @param {number | string} indexOrId
   * @returns {ReturnType<typeof createGameMap> | null}
   */
  loadLevel(indexOrId) {
    let targetIndex = -1;
    if (typeof indexOrId === 'string') {
      targetIndex = this.levels.findIndex((lvl) => lvl.id === indexOrId);
    } else if (typeof indexOrId === 'number' && Number.isInteger(indexOrId)) {
      if (indexOrId >= 0 && indexOrId < this.levels.length) {
        targetIndex = indexOrId;
      }
    }

    if (targetIndex < 0) {
      this.#reportError(`Requested level "${indexOrId}" was not found.`);
      return null;
    }

    return this.#activateIndex(targetIndex);
  }

  loadLevelByNumber(levelNumber) {
    const idx = this.levels.findIndex((lvl) => lvl.levelNumber === levelNumber);
    if (idx < 0) {
      this.#reportError(`Level number ${levelNumber} not found.`);
      return null;
    }
    return this.#activateIndex(idx);
  }

  startCampaign() {
    if (this.levels.length === 0) {
      this.#reportError('Cannot start campaign: zero valid levels registered.');
      return null;
    }
    return this.#activateIndex(0);
  }

  restartCurrentLevel() {
    if (this.currentIndex < 0) {
      return this.startCampaign();
    }
    return this.#activateIndex(this.currentIndex);
  }

  /**
   * Mark current level completed once (prevents duplicate completion triggers).
   * @returns {{
   *   accepted: boolean,
   *   hasNextLevel: boolean,
   *   isFinalVictory: boolean,
   *   nextLevel: object | null,
   * }}
   */
  completeCurrentLevel() {
    if (this.completionLocked || this.currentIndex < 0) {
      return {
        accepted: false,
        hasNextLevel: this.hasNextLevel(),
        isFinalVictory: !this.hasNextLevel(),
        nextLevel: this.hasNextLevel() ? this.levels[this.currentIndex + 1] : null,
      };
    }

    this.completionLocked = true;
    const hasNext = this.hasNextLevel();
    return {
      accepted: true,
      hasNextLevel: hasNext,
      isFinalVictory: !hasNext,
      nextLevel: hasNext ? this.levels[this.currentIndex + 1] : null,
    };
  }

  /**
   * Advance cleanly to the next level if available.
   * @returns {{ advanced: boolean, isFinalVictory: boolean, gameMap: object | null }}
   */
  advanceToNextLevel() {
    if (!this.hasNextLevel()) {
      return { advanced: false, isFinalVictory: true, gameMap: null };
    }
    const gameMap = this.#activateIndex(this.currentIndex + 1);
    return { advanced: Boolean(gameMap), isFinalVictory: false, gameMap };
  }

  #activateIndex(index) {
    const config = this.levels[index];
    const check = validateLevelConfig(config);
    if (!check.valid) {
      this.#reportError(`Refused to load invalid level "${config?.id ?? index}"`, check.errors);
      return null;
    }

    try {
      const gameMap = createGameMap(config);
      this.currentIndex = index;
      this.currentGameMap = gameMap;
      this.completionLocked = false;

      this.onLevelLoaded?.({
        config,
        gameMap,
        index,
        totalLevels: this.levels.length,
        isFinalLevel: index + 1 >= this.levels.length,
      });

      return gameMap;
    } catch (err) {
      this.#reportError(`Failed to instantiate map for level "${config.id}": ${err.message}`);
      return null;
    }
  }

  #reportError(message, details = []) {
    const detailSuffix = details.length > 0 ? ` -> ${details.join(' | ')}` : '';
    console.error(`[LevelManager] ${message}${detailSuffix}`);
    this.onError?.(message, details);
  }
}
