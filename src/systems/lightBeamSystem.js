/**
 * Optical Light-Beam Raycasting & Reflection System
 *
 * Emits deterministic light beams from configured lighthouse sources,
 * obstructs them against solid map walls/obstacles/closed doors, and
 * redirects them through active Phase 12 Prism stalks using stored orientations.
 *
 * Kept strictly separate from Canvas rendering and player collision.
 */

import { getOrientationVector } from '../entities/prism.js';
import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../core/viewport.js';

export const DEFAULT_SOURCE_CONFIG = Object.freeze({
  direction: 0, // 0=Right, 90=Down, 180=Left, 270=Up (or { x, y } vector)
  maxLength: 2600,
  width: 6,
  color: 'gold', // 'gold' | 'cyan'
  active: true,
  label: 'Fresnel Emitter',
});

/**
 * Normalize a direction (degrees or { x, y } vector) into a unit vector.
 * @param {number | { x: number, y: number }} direction
 * @returns {{ x: number, y: number }}
 */
export function resolveDirectionVector(direction) {
  if (typeof direction === 'number' && Number.isFinite(direction)) {
    return getOrientationVector(direction);
  }
  if (direction && typeof direction === 'object') {
    const x = Number(direction.x) || 0;
    const y = Number(direction.y) || 0;
    const len = Math.hypot(x, y);
    if (len > 1e-6) {
      return { x: x / len, y: y / len };
    }
  }
  return { x: 1, y: 0 };
}

/**
 * Ray vs. AABB slab intersection in 2D.
 * Returns closest non-negative hit distance t <= maxDistance, or null if missed.
 *
 * @param {number} ox
 * @param {number} oy
 * @param {number} dx
 * @param {number} dy
 * @param {{ x: number, y: number, width: number, height: number }} rect
 * @param {number} maxDistance
 * @returns {number | null}
 */
export function intersectRayAABB(ox, oy, dx, dy, rect, maxDistance) {
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  let tMin = 0;
  let tMax = maxDistance;

  if (Math.abs(dx) < 1e-8) {
    if (ox < rect.x || ox > rect.x + rect.width) {
      return null;
    }
  } else {
    const invDx = 1 / dx;
    let t1 = (rect.x - ox) * invDx;
    let t2 = (rect.x + rect.width - ox) * invDx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return null;
    }
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < rect.y || oy > rect.y + rect.height) {
      return null;
    }
  } else {
    const invDy = 1 / dy;
    let t1 = (rect.y - oy) * invDy;
    let t2 = (rect.y + rect.height - oy) * invDy;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return null;
    }
  }

  if (tMin < 0 || tMin > maxDistance) {
    return null;
  }

  return tMin;
}

export class LightSource {
  /**
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   direction?: number | { x: number, y: number },
   *   maxLength?: number,
   *   width?: number,
   *   color?: 'gold' | 'cyan',
   *   active?: boolean,
   *   label?: string,
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.x = Number(config.x) || 0;
    this.y = Number(config.y) || 0;
    this.initialDirection = config.direction ?? DEFAULT_SOURCE_CONFIG.direction;
    this.direction = this.initialDirection;
    this.maxLength = Math.max(1, config.maxLength ?? DEFAULT_SOURCE_CONFIG.maxLength);
    this.width = Math.max(1, config.width ?? DEFAULT_SOURCE_CONFIG.width);
    this.color = config.color ?? DEFAULT_SOURCE_CONFIG.color;
    this.initialActive = Boolean(config.active ?? DEFAULT_SOURCE_CONFIG.active);
    this.active = this.initialActive;
    this.label = config.label ?? DEFAULT_SOURCE_CONFIG.label;
  }

  reset() {
    this.direction = this.initialDirection;
    this.active = this.initialActive;
  }

  setActive(active) {
    this.active = Boolean(active);
  }

  setDirection(direction) {
    this.direction = direction;
  }

  getDirectionVector() {
    return resolveDirectionVector(this.direction);
  }
}

export class LightBeamSystem {
  /**
   * @param {{
   *   maxBounces?: number,
   *   prismCaptureRadius?: number,
   *   worldBounds?: { x: number, y: number, width: number, height: number },
   * }} [options]
   */
  constructor(options = {}) {
    this.maxBounces = Math.max(1, options.maxBounces ?? 12);
    this.prismCaptureRadius = Math.max(4, options.prismCaptureRadius ?? 14);
    this.worldBounds = options.worldBounds ?? {
      x: 0,
      y: 0,
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
    };

    this.sources = [];
    this.obstacles = [];
    this.prisms = [];
    this.receivers = [];

    this.segments = [];
    this.hitPrismIds = new Set();
    this.hitReceiverIds = new Set();
    this.recalculationCount = 0;
    this.dirty = true;
  }

  setSources(sources) {
    this.sources = Array.isArray(sources) ? sources : [];
    this.dirty = true;
  }

  setObstacles(obstacles) {
    this.obstacles = Array.isArray(obstacles) ? obstacles : [];
    this.dirty = true;
  }

  setPrisms(prisms) {
    this.prisms = Array.isArray(prisms) ? prisms : [];
    this.dirty = true;
  }

  setReceivers(receivers) {
    this.receivers = Array.isArray(receivers) ? receivers : [];
    this.dirty = true;
  }

  markDirty() {
    this.dirty = true;
  }

  /**
   * Recalculate beam paths only when dirty (e.g., prism rotated, door toggled, source changed).
   * @returns {boolean} True if recalculation ran this call.
   */
  update() {
    if (!this.dirty) {
      return false;
    }

    this.recalculate();
    return true;
  }

  /**
   * Deterministically trace all active beam sources across obstacles and prisms.
   */
  recalculate() {
    this.segments = [];
    this.hitPrismIds.clear();
    this.hitReceiverIds.clear();

    for (const source of this.sources) {
      if (!source || !source.active) {
        continue;
      }
      this.#traceSource(source);
    }

    // Update all receivers after tracing every active beam source
    for (const receiver of this.receivers) {
      if (!receiver || typeof receiver.setIlluminated !== 'function') {
        continue;
      }
      receiver.setIlluminated(this.hitReceiverIds.has(receiver.id));
    }

    this.recalculationCount += 1;
    this.dirty = false;
  }

  getSegments() {
    return this.segments;
  }

  isPrismIlluminated(prismId) {
    return this.hitPrismIds.has(prismId);
  }

  #traceSource(source) {
    let ox = Number(source.x) || 0;
    let oy = Number(source.y) || 0;
    let dir = resolveDirectionVector(source.direction);
    let remaining = Math.max(0, Number(source.maxLength) || 0);

    const visitedPrisms = new Set();
    let lastPrismId = null;

    for (let bounce = 0; bounce < this.maxBounces && remaining > 0.5; bounce += 1) {
      const worldLimit = this.#distanceToWorldEdge(ox, oy, dir.x, dir.y, remaining);
      let closestDist = worldLimit;
      let hitKind = 'edge';
      let hitPrism = null;
      let hitReceiver = null;

      // 1. Check solid walls, obstacles, and closed doors
      for (const rect of this.obstacles) {
        const hitT = intersectRayAABB(ox, oy, dir.x, dir.y, rect, closestDist);
        if (hitT !== null && hitT > 0.5 && hitT < closestDist) {
          closestDist = hitT;
          hitKind = 'obstacle';
        }
      }

      // 2. Check Beacon Receivers (validates active AABB intersection; blocks further ray travel)
      for (const receiver of this.receivers) {
        if (!this.#isValidReceiver(receiver)) {
          continue;
        }
        const bounds = receiver.getBounds();
        const hitT = intersectRayAABB(ox, oy, dir.x, dir.y, bounds, closestDist);
        if (hitT === null) {
          continue;
        }
        const centerDist = Math.max(
          hitT,
          (receiver.x - ox) * dir.x + (receiver.y - oy) * dir.y
        );
        if (centerDist > 0.5 && centerDist < closestDist) {
          closestDist = centerDist;
          hitKind = 'receiver';
          hitReceiver = receiver;
        }
      }

      // 3. Check active unvisited prisms (never re-process a prism in the same beam)
      for (const prism of this.prisms) {
        if (!this.#isValidActivePrism(prism)) {
          continue;
        }
        if (prism.id === lastPrismId || visitedPrisms.has(prism.id)) {
          continue;
        }

        const r = this.prismCaptureRadius;
        const captureBox = {
          x: prism.x - r,
          y: prism.y - r,
          width: r * 2,
          height: r * 2,
        };

        const boxHit = intersectRayAABB(ox, oy, dir.x, dir.y, captureBox, closestDist);
        if (boxHit === null) {
          continue;
        }

        // Project onto prism center along ray so the beam hits the crystal center cleanly
        const centerDist = Math.max(
          boxHit,
          (prism.x - ox) * dir.x + (prism.y - oy) * dir.y
        );
        if (centerDist > 0.5 && centerDist < closestDist) {
          closestDist = centerDist;
          hitKind = 'prism';
          hitPrism = prism;
          hitReceiver = null;
        }
      }

      let endX = ox + dir.x * closestDist;
      let endY = oy + dir.y * closestDist;
      if (hitKind === 'prism' && hitPrism) {
        endX = hitPrism.x;
        endY = hitPrism.y;
      } else if (hitKind === 'receiver' && hitReceiver) {
        endX = hitReceiver.x;
        endY = hitReceiver.y;
      }

      this.segments.push({
        sourceId: source.id,
        bounceIndex: bounce,
        x1: ox,
        y1: oy,
        x2: endX,
        y2: endY,
        dx: dir.x,
        dy: dir.y,
        width: source.width,
        color: source.color,
        endType: hitKind,
      });

      if (hitKind === 'receiver' && hitReceiver) {
        if (hitReceiver.matchesIncomingDirection(dir.x, dir.y)) {
          this.hitReceiverIds.add(hitReceiver.id);
        }
        break;
      }

      if (hitKind !== 'prism' || !hitPrism) {
        break;
      }

      visitedPrisms.add(hitPrism.id);
      this.hitPrismIds.add(hitPrism.id);
      lastPrismId = hitPrism.id;

      remaining -= closestDist;
      ox = hitPrism.x;
      oy = hitPrism.y;
      dir =
        typeof hitPrism.getDirectionVector === 'function'
          ? hitPrism.getDirectionVector()
          : getOrientationVector(hitPrism.orientation);
    }
  }

  #isValidReceiver(receiver) {
    return (
      Boolean(receiver) &&
      typeof receiver.id === 'string' &&
      typeof receiver.getBounds === 'function' &&
      typeof receiver.matchesIncomingDirection === 'function' &&
      Number.isFinite(receiver.x) &&
      Number.isFinite(receiver.y)
    );
  }

  #isValidActivePrism(prism) {
    return (
      Boolean(prism) &&
      Boolean(prism.active) &&
      typeof prism.id === 'string' &&
      Number.isFinite(prism.x) &&
      Number.isFinite(prism.y)
    );
  }

  #distanceToWorldEdge(ox, oy, dx, dy, maxDist) {
    let limit = maxDist;
    const { x, y, width, height } = this.worldBounds;

    if (dx > 1e-8) {
      limit = Math.min(limit, Math.max(0, (x + width - ox) / dx));
    } else if (dx < -1e-8) {
      limit = Math.min(limit, Math.max(0, (x - ox) / dx));
    }

    if (dy > 1e-8) {
      limit = Math.min(limit, Math.max(0, (y + height - oy) / dy));
    } else if (dy < -1e-8) {
      limit = Math.min(limit, Math.max(0, (y - oy) / dy));
    }

    return limit;
  }
}
