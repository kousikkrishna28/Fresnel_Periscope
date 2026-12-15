/**
 * Reusable AABB Collision Detection & Response System
 *
 * Operates exclusively in 1280x720 logical game coordinates so collision
 * behavior remains identical regardless of browser window size or DPR.
 * Supports:
 * - Configurable rectangular AABB obstacles and world boundaries
 * - Sub-stepped axis-separated resolution (prevents tunneling across FPS)
 * - Smooth wall sliding and corner-snag prevention
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../core/viewport.js';

const DEFAULT_WORLD_BOUNDS = Object.freeze({
  x: 0,
  y: 0,
  width: LOGICAL_WIDTH,
  height: LOGICAL_HEIGHT,
});

/**
 * Strict inequality AABB overlap test (touching edges do not count as overlapping,
 * preventing entities from sticking when sliding along walls or corners).
 *
 * @param {{ x: number, y: number, width: number, height: number }} a
 * @param {{ x: number, y: number, width: number, height: number }} b
 * @returns {boolean}
 */
export function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export class CollisionSystem {
  /**
   * @param {{
   *   worldBounds?: { x: number, y: number, width: number, height: number },
   *   maxStepSize?: number,
   * }} [options]
   */
  constructor(options = {}) {
    this.worldBounds = {
      ...DEFAULT_WORLD_BOUNDS,
      ...(options.worldBounds ?? {}),
    };
    this.maxStepSize = Math.max(1, options.maxStepSize ?? 8);
    this.solids = [];
  }

  /**
   * Update logical world boundary dimensions.
   * @param {{ x?: number, y?: number, width: number, height: number }} bounds
   */
  setWorldBounds(bounds) {
    this.worldBounds = {
      x: bounds.x ?? 0,
      y: bounds.y ?? 0,
      width: bounds.width,
      height: bounds.height,
    };
  }

  /**
   * Replace all registered solid AABB obstacles.
   * @param {Array<{ id?: string, x: number, y: number, width: number, height: number, label?: string }>} solids
   */
  setSolids(solids) {
    this.solids = solids.map((solid, index) => ({
      id: solid.id ?? `solid-${index}`,
      x: solid.x,
      y: solid.y,
      width: solid.width,
      height: solid.height,
      label: solid.label ?? '',
    }));
  }

  /**
   * Add a single solid AABB obstacle.
   * @param {{ id?: string, x: number, y: number, width: number, height: number, label?: string }} solid
   */
  addSolid(solid) {
    this.solids.push({
      id: solid.id ?? `solid-${this.solids.length}`,
      x: solid.x,
      y: solid.y,
      width: solid.width,
      height: solid.height,
      label: solid.label ?? '',
    });
  }

  /**
   * Remove a solid obstacle by id.
   * @param {string} id
   */
  removeSolid(id) {
    this.solids = this.solids.filter((solid) => solid.id !== id);
  }

  /**
   * Clear all solid obstacles.
   */
  clearSolids() {
    this.solids = [];
  }

  /**
   * Return a copy of registered solid AABBs.
   */
  getSolids() {
    return this.solids.map((solid) => ({ ...solid }));
  }

  /**
   * Return all solid obstacles overlapping the given AABB.
   * @param {{ x: number, y: number, width: number, height: number }} rect
   */
  getOverlaps(rect) {
    return this.solids.filter((solid) => rectsOverlap(rect, solid));
  }

  /**
   * Resolve entity movement by (dx, dy) with sub-stepping and axis separation.
   * Allows smooth sliding along walls and prevents corner snagging.
   *
   * @param {{ x: number, y: number, width: number, height: number }} bounds
   * @param {number} dx
   * @param {number} dy
   * @returns {{
   *   x: number,
   *   y: number,
   *   hitLeft: boolean,
   *   hitRight: boolean,
   *   hitTop: boolean,
   *   hitBottom: boolean,
   *   collidedIds: string[],
   * }}
   */
  resolveMovement(bounds, dx, dy) {
    const rect = {
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
    };

    let hitLeft = false;
    let hitRight = false;
    let hitTop = false;
    let hitBottom = false;
    const collidedIds = new Set();

    const maxTravel = Math.max(Math.abs(dx), Math.abs(dy));
    const steps = maxTravel > 0 ? Math.max(1, Math.ceil(maxTravel / this.maxStepSize)) : 1;
    const stepX = dx / steps;
    const stepY = dy / steps;

    for (let step = 0; step < steps; step += 1) {
      // --- X Axis Resolution ---
      if (stepX !== 0) {
        rect.x += stepX;

        for (const solid of this.solids) {
          if (!rectsOverlap(rect, solid)) {
            continue;
          }

          collidedIds.add(solid.id);
          if (stepX > 0) {
            rect.x = solid.x - rect.width;
            hitRight = true;
          } else {
            rect.x = solid.x + solid.width;
            hitLeft = true;
          }
        }

        // Logical world horizontal boundary clamp
        const minX = this.worldBounds.x;
        const maxX = this.worldBounds.x + this.worldBounds.width - rect.width;
        if (rect.x < minX) {
          rect.x = minX;
          hitLeft = true;
        } else if (rect.x > maxX) {
          rect.x = maxX;
          hitRight = true;
        }
      }

      // --- Y Axis Resolution ---
      if (stepY !== 0) {
        rect.y += stepY;

        for (const solid of this.solids) {
          if (!rectsOverlap(rect, solid)) {
            continue;
          }

          collidedIds.add(solid.id);
          if (stepY > 0) {
            rect.y = solid.y - rect.height;
            hitBottom = true;
          } else {
            rect.y = solid.y + solid.height;
            hitTop = true;
          }
        }

        // Logical world vertical boundary clamp
        const minY = this.worldBounds.y;
        const maxY = this.worldBounds.y + this.worldBounds.height - rect.height;
        if (rect.y < minY) {
          rect.y = minY;
          hitTop = true;
        } else if (rect.y > maxY) {
          rect.y = maxY;
          hitBottom = true;
        }
      }
    }

    return {
      x: rect.x,
      y: rect.y,
      hitLeft,
      hitRight,
      hitTop,
      hitBottom,
      collidedIds: Array.from(collidedIds),
    };
  }
}
