/**
 * Optical Puzzle Validation System
 *
 * Evaluates single-receiver and multi-receiver puzzle groups based on active
 * BeaconReceivers, updates linked ExitZones/Doors cleanly, and emits state-change
 * callbacks without duplicating beam or collision logic.
 */

export class PuzzleSystem {
  /**
   * @param {{
   *   onGroupSolved?: (group: object) => void,
   *   onGroupUnsolved?: (group: object) => void,
   * }} [options]
   */
  constructor(options = {}) {
    this.onGroupSolved = options.onGroupSolved ?? null;
    this.onGroupUnsolved = options.onGroupUnsolved ?? null;
    this.groups = [];
  }

  /**
   * Register puzzle validation group definitions for the active level.
   * @param {Array<{
   *   id: string,
   *   receiverIds?: string[],
   *   mode?: 'ALL' | 'ANY',
   *   latchSolved?: boolean,
   *   targetExitIds?: string[],
   *   targetDoorIds?: string[],
   *   label?: string,
   * }>} groupConfigs
   */
  setGroups(groupConfigs) {
    this.groups = (Array.isArray(groupConfigs) ? groupConfigs : []).map((g) => ({
      id: g.id,
      receiverIds: Array.isArray(g.receiverIds) ? [...g.receiverIds] : null,
      mode: g.mode === 'ANY' ? 'ANY' : 'ALL',
      latchSolved: Boolean(g.latchSolved),
      targetExitIds: Array.isArray(g.targetExitIds) ? [...g.targetExitIds] : [],
      targetDoorIds: Array.isArray(g.targetDoorIds) ? [...g.targetDoorIds] : [],
      label: g.label ?? g.id,
      isSolved: false,
      activeCount: 0,
      totalCount: 0,
    }));
  }

  /**
   * Reset solved status across all puzzle groups.
   */
  reset() {
    for (const group of this.groups) {
      group.isSolved = false;
      group.activeCount = 0;
      group.totalCount = 0;
    }
  }

  /**
   * Evaluate all puzzle groups against current BeaconReceivers and apply
   * linked exit/door activation updates.
   *
   * @param {import('../entities/beaconReceiver.js').BeaconReceiver[]} receivers
   * @param {{
   *   exits?: import('../entities/exit.js').ExitZone[],
   *   doors?: import('../entities/door.js').Door[],
   * }} [targets]
   */
  evaluate(receivers, targets = {}) {
    const safeReceivers = Array.isArray(receivers) ? receivers : [];
    const exits = Array.isArray(targets.exits) ? targets.exits : [];
    const doors = Array.isArray(targets.doors) ? targets.doors : [];

    for (const group of this.groups) {
      const members = group.receiverIds
        ? safeReceivers.filter((r) => group.receiverIds.includes(r.id))
        : safeReceivers.filter((r) => r.puzzleGroupId === group.id);

      const totalCount = members.length;
      let activeCount = 0;
      for (const member of members) {
        if (member.active) {
          activeCount += 1;
        }
      }

      group.totalCount = totalCount;
      group.activeCount = activeCount;

      let nextSolved = false;
      if (totalCount > 0) {
        nextSolved = group.mode === 'ANY' ? activeCount > 0 : activeCount === totalCount;
      }
      if (group.latchSolved && group.isSolved) {
        nextSolved = true;
      }

      const prevSolved = group.isSolved;
      group.isSolved = nextSolved;

      // Sync linked ExitZones
      if (group.targetExitIds.length > 0) {
        for (const exit of exits) {
          if (group.targetExitIds.includes(exit.id)) {
            exit.setActive(nextSolved);
          }
        }
      }

      // Sync linked locked Doors (unlocks when solved)
      if (group.targetDoorIds.length > 0) {
        for (const door of doors) {
          if (group.targetDoorIds.includes(door.id)) {
            door.locked = !nextSolved;
          }
        }
      }

      if (!prevSolved && nextSolved) {
        this.onGroupSolved?.({ ...group });
      } else if (prevSolved && !nextSolved) {
        this.onGroupUnsolved?.({ ...group });
      }
    }
  }

  /**
   * Check whether a specific puzzle group is currently solved.
   * @param {string} groupId
   * @returns {boolean}
   */
  isGroupSolved(groupId) {
    const group = this.groups.find((g) => g.id === groupId);
    return Boolean(group && group.isSolved);
  }

  /**
   * Return true if all registered puzzle groups are solved (or if none exist).
   */
  areAllSolved() {
    if (this.groups.length === 0) {
      return true;
    }
    return this.groups.every((g) => g.isSolved);
  }

  /**
   * Read-only summary for HUD display and diagnostics.
   */
  getSummary() {
    return this.groups.map((g) => ({
      id: g.id,
      label: g.label,
      isSolved: g.isSolved,
      activeCount: g.activeCount,
      totalCount: g.totalCount,
      mode: g.mode,
    }));
  }
}
