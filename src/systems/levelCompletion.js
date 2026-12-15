/**
 * Reusable Level Completion Manager
 *
 * Tracks level completion state, evaluates active ExitZones against player
 * bounds, invokes the completion callback once per run, and prevents repeated triggers.
 */

export class LevelCompletionManager {
  /**
   * @param {{
   *   onComplete?: (summary: {
   *     levelId: string,
   *     levelName: string,
   *     completionMessage: string,
   *     completionTime: number,
   *     exitId: string,
   *   }) => void
   * }} [options]
   */
  constructor(options = {}) {
    this.onComplete = options.onComplete ?? null;
    this.levelId = '';
    this.levelName = '';
    this.completionMessage = '';
    this.isCompleted = false;
    this.completionTime = 0;
  }

  /**
   * Reset completion tracking for a new level run or restart.
   * @param {{ levelId?: string, levelName?: string, completionMessage?: string }} [meta]
   */
  reset(meta = {}) {
    this.levelId = meta.levelId ?? this.levelId;
    this.levelName = meta.levelName ?? this.levelName;
    this.completionMessage =
      meta.completionMessage ?? 'Upper stairwell reached. Ascent to the next deck awaits.';
    this.isCompleted = false;
    this.completionTime = 0;
  }

  /**
   * Evaluate all exit zones against player bounds; triggers at most once per run.
   * @param {{ x: number, y: number, width: number, height: number }} playerBounds
   * @param {import('../entities/exit.js').ExitZone[]} exits
   * @param {number} elapsedSeconds
   * @returns {boolean} True if completion triggered on this call.
   */
  evaluate(playerBounds, exits, elapsedSeconds) {
    if (this.isCompleted || !playerBounds || !Array.isArray(exits)) {
      return false;
    }

    for (const exit of exits) {
      if (!exit.checkTrigger(playerBounds)) {
        continue;
      }

      this.isCompleted = true;
      this.completionTime = elapsedSeconds;
      this.onComplete?.({
        levelId: this.levelId,
        levelName: this.levelName,
        completionMessage: this.completionMessage,
        completionTime: elapsedSeconds,
        exitId: exit.id,
      });
      return true;
    }

    return false;
  }
}
