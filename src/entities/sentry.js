/**
 * Patrolling Sentry Entity (Logic, Patrol, Line-of-Sight & Behavior State Machine)
 *
 * Supports horizontal, vertical, and multi-point patrol routes, collision-safe
 * movement via CollisionSystem, raycasted line-of-sight blocked by solid walls,
 * and deterministic state transitions:
 * PATROL -> ALERT -> SEARCH -> RETURN_TO_PATROL -> PATROL.
 */

import { intersectRayAABB } from '../systems/lightBeamSystem.js';

export const SENTRY_STATES = Object.freeze({
  PATROL: 'PATROL',
  ALERT: 'ALERT',
  SEARCH: 'SEARCH',
  RETURN_TO_PATROL: 'RETURN_TO_PATROL',
});

export const DEFAULT_SENTRY_CONFIG = Object.freeze({
  width: 36,
  height: 52,
  colliderWidth: 26,
  colliderHeight: 40,
  speed: 78,
  searchSpeed: 96,
  returnSpeed: 84,
  detectionRange: 185,
  fovHalfAngleDeg: 45,
  closeAwarenessRadius: 34,
  captureRadius: 24,
  waypointPauseDuration: 0.35,
  alertDuration: 0.65,
  searchDuration: 1.6,
  routeMode: 'pingpong', // 'pingpong' | 'loop'
  label: 'Lighthouse Sentry',
});

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class Sentry {
  /**
   * @param {{
   *   id: string,
   *   waypoints: Array<{ x: number, y: number }>,
   *   x?: number,
   *   y?: number,
   *   width?: number,
   *   height?: number,
   *   colliderWidth?: number,
   *   colliderHeight?: number,
   *   speed?: number,
   *   searchSpeed?: number,
   *   returnSpeed?: number,
   *   detectionRange?: number,
   *   fovHalfAngleDeg?: number,
   *   closeAwarenessRadius?: number,
   *   captureRadius?: number,
   *   waypointPauseDuration?: number,
   *   alertDuration?: number,
   *   searchDuration?: number,
   *   routeMode?: 'pingpong' | 'loop',
   *   facingAngle?: number,
   *   label?: string,
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.waypoints =
      Array.isArray(config.waypoints) && config.waypoints.length > 0
        ? config.waypoints.map((wp) => ({ x: Number(wp.x) || 0, y: Number(wp.y) || 0 }))
        : [{ x: Number(config.x) || 0, y: Number(config.y) || 0 }];

    this.width = config.width ?? DEFAULT_SENTRY_CONFIG.width;
    this.height = config.height ?? DEFAULT_SENTRY_CONFIG.height;
    this.colliderWidth = config.colliderWidth ?? DEFAULT_SENTRY_CONFIG.colliderWidth;
    this.colliderHeight = config.colliderHeight ?? DEFAULT_SENTRY_CONFIG.colliderHeight;

    this.speed = config.speed ?? DEFAULT_SENTRY_CONFIG.speed;
    this.searchSpeed = config.searchSpeed ?? DEFAULT_SENTRY_CONFIG.searchSpeed;
    this.returnSpeed = config.returnSpeed ?? DEFAULT_SENTRY_CONFIG.returnSpeed;

    this.detectionRange = Math.max(
      20,
      config.detectionRange ?? DEFAULT_SENTRY_CONFIG.detectionRange
    );
    this.fovHalfAngle =
      ((config.fovHalfAngleDeg ?? DEFAULT_SENTRY_CONFIG.fovHalfAngleDeg) * Math.PI) / 180;
    this.closeAwarenessRadius =
      config.closeAwarenessRadius ?? DEFAULT_SENTRY_CONFIG.closeAwarenessRadius;
    this.captureRadius = config.captureRadius ?? DEFAULT_SENTRY_CONFIG.captureRadius;

    this.waypointPauseDuration =
      config.waypointPauseDuration ?? DEFAULT_SENTRY_CONFIG.waypointPauseDuration;
    this.alertDuration = config.alertDuration ?? DEFAULT_SENTRY_CONFIG.alertDuration;
    this.searchDuration = config.searchDuration ?? DEFAULT_SENTRY_CONFIG.searchDuration;
    this.routeMode = config.routeMode ?? DEFAULT_SENTRY_CONFIG.routeMode;
    this.label = config.label ?? DEFAULT_SENTRY_CONFIG.label;

    this.initialX = config.x ?? this.waypoints[0].x;
    this.initialY = config.y ?? this.waypoints[0].y;
    this.initialFacingAngle = config.facingAngle ?? this.#computeInitialFacing();

    this.reset();
  }

  #computeInitialFacing() {
    if (this.waypoints.length < 2) {
      return 0;
    }
    return Math.atan2(
      this.waypoints[1].y - this.waypoints[0].y,
      this.waypoints[1].x - this.waypoints[0].x
    );
  }

  /**
   * Reset sentry position, route progress, behavior state, and timers.
   */
  reset() {
    this.x = this.initialX;
    this.y = this.initialY;
    this.vx = 0;
    this.vy = 0;
    this.facingAngle = this.initialFacingAngle;
    this.facingSign = Math.cos(this.facingAngle) >= 0 ? 1 : -1;

    this.currentWaypointIndex = this.waypoints.length > 1 ? 1 : 0;
    this.routeDirection = 1;
    this.state = SENTRY_STATES.PATROL;
    this.stateTimer = 0;
    this.pauseTimer = 0;
    this.stuckTimer = 0;
    this.walkPhase = 0;
    this.animTime = 0;

    this.lastKnownPlayerPos = null;
    this.playerDetected = false;
    this.coneRays = [];
  }

  /**
   * Return world-space AABB collision bounds centered at (x, y).
   */
  getBounds() {
    return {
      x: this.x - this.colliderWidth / 2,
      y: this.y - this.colliderHeight / 2,
      width: this.colliderWidth,
      height: this.colliderHeight,
    };
  }

  /**
   * Return current patrol target waypoint.
   */
  getCurrentTarget() {
    return this.waypoints[this.currentWaypointIndex] ?? this.waypoints[0];
  }

  /**
   * Check whether a target point (px, py) is inside detection range, cone,
   * and unobstructed by solid map obstacles.
   *
   * @param {number} px
   * @param {number} py
   * @param {Array<{ x: number, y: number, width: number, height: number }>} obstacles
   * @returns {boolean}
   */
  canDetectPoint(px, py, obstacles = []) {
    const dx = px - this.x;
    const dy = py - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist > this.detectionRange) {
      return false;
    }

    if (dist <= 1e-4) {
      return true;
    }

    // Check facing cone (unless within close awareness radius)
    if (dist > this.closeAwarenessRadius && this.fovHalfAngle < Math.PI - 0.01) {
      const angleToTarget = Math.atan2(dy, dx);
      const angleDiff = Math.abs(normalizeAngle(angleToTarget - this.facingAngle));
      if (angleDiff > this.fovHalfAngle) {
        return false;
      }
    }

    // Line-of-sight obstruction check against walls, obstacles, and closed doors
    const dirX = dx / dist;
    const dirY = dy / dist;
    for (const rect of obstacles) {
      const hitT = intersectRayAABB(this.x, this.y, dirX, dirY, rect, dist);
      if (hitT !== null && hitT < dist - 2) {
        return false;
      }
    }

    return true;
  }

  /**
   * Advance sentry AI, movement, detection, and vision cone geometry.
   * @param {number} dt
   * @param {{
   *   playerBounds?: { x: number, y: number, width: number, height: number } | null,
   *   collisionSystem?: import('../systems/collisionSystem.js').CollisionSystem | null,
   *   obstacles?: Array<{ x: number, y: number, width: number, height: number }>,
   *   onCapture?: (sentry: Sentry) => void,
   * }} [context]
   */
  update(dt, context = {}) {
    if (dt <= 0) {
      return;
    }

    this.animTime += dt;
    this.stateTimer += dt;

    const obstacles = context.obstacles ?? [];
    const collisionSystem = context.collisionSystem ?? null;
    const playerBounds = context.playerBounds ?? null;

    let seesPlayer = false;
    let playerCenter = null;

    if (playerBounds) {
      playerCenter = {
        x: playerBounds.x + playerBounds.width / 2,
        y: playerBounds.y + playerBounds.height / 2,
      };
      seesPlayer = this.canDetectPoint(playerCenter.x, playerCenter.y, obstacles);

      // Physical capture on direct collision contact
      const playerDist = Math.hypot(playerCenter.x - this.x, playerCenter.y - this.y);
      if (playerDist <= this.captureRadius && seesPlayer) {
        this.playerDetected = true;
        this.lastKnownPlayerPos = { ...playerCenter };
        this.#setState(SENTRY_STATES.ALERT);
        this.#updateVisionCone(obstacles);
        context.onCapture?.(this);
        return;
      }
    }

    this.playerDetected = seesPlayer;

    if (seesPlayer && playerCenter) {
      this.lastKnownPlayerPos = { ...playerCenter };
      this.#facePoint(playerCenter.x, playerCenter.y);

      if (this.state !== SENTRY_STATES.ALERT) {
        this.#setState(SENTRY_STATES.ALERT);
      }
    }

    switch (this.state) {
      case SENTRY_STATES.PATROL:
        this.#updatePatrol(dt, collisionSystem);
        break;
      case SENTRY_STATES.ALERT:
        this.vx = 0;
        this.vy = 0;
        if (this.stateTimer >= this.alertDuration) {
          this.#setState(SENTRY_STATES.SEARCH);
        }
        break;
      case SENTRY_STATES.SEARCH:
        this.#updateSearch(dt, collisionSystem);
        break;
      case SENTRY_STATES.RETURN_TO_PATROL:
        this.#updateReturnToPatrol(dt, collisionSystem);
        break;
      default:
        this.#setState(SENTRY_STATES.PATROL);
        break;
    }

    this.#updateVisionCone(obstacles);
  }

  #setState(nextState) {
    if (this.state === nextState) {
      return;
    }
    this.state = nextState;
    this.stateTimer = 0;
    this.pauseTimer = 0;
    this.stuckTimer = 0;
  }

  #facePoint(tx, ty) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    if (Math.hypot(dx, dy) > 1e-3) {
      this.facingAngle = Math.atan2(dy, dx);
      if (Math.abs(dx) > 1e-2) {
        this.facingSign = dx >= 0 ? 1 : -1;
      }
    }
  }

  #updatePatrol(dt, collisionSystem) {
    if (this.pauseTimer > 0) {
      this.pauseTimer = Math.max(0, this.pauseTimer - dt);
      this.vx = 0;
      this.vy = 0;
      return;
    }

    const target = this.getCurrentTarget();
    const result = this.#moveToward(target.x, target.y, this.speed, dt, collisionSystem);

    if (result.arrived) {
      this.pauseTimer = this.waypointPauseDuration;
      this.#advanceWaypoint();
      return;
    }

    if (result.blocked) {
      this.stuckTimer += dt;
      if (this.stuckTimer >= 0.4) {
        this.stuckTimer = 0;
        this.#advanceWaypoint();
      }
    } else {
      this.stuckTimer = 0;
    }
  }

  #updateSearch(dt, collisionSystem) {
    if (this.lastKnownPlayerPos) {
      const move = this.#moveToward(
        this.lastKnownPlayerPos.x,
        this.lastKnownPlayerPos.y,
        this.searchSpeed,
        dt,
        collisionSystem
      );

      if (move.arrived || move.blocked) {
        this.vx = 0;
        this.vy = 0;
        // Scan slowly side-to-side around last known spot
        this.facingAngle += Math.sin(this.stateTimer * 4.5) * 1.3 * dt;
        this.facingSign = Math.cos(this.facingAngle) >= 0 ? 1 : -1;
      }
    } else {
      this.vx = 0;
      this.vy = 0;
    }

    if (this.stateTimer >= this.searchDuration) {
      this.#setState(SENTRY_STATES.RETURN_TO_PATROL);
    }
  }

  #updateReturnToPatrol(dt, collisionSystem) {
    const target = this.getCurrentTarget();
    const move = this.#moveToward(target.x, target.y, this.returnSpeed, dt, collisionSystem);

    if (move.arrived) {
      this.#setState(SENTRY_STATES.PATROL);
      return;
    }

    if (move.blocked) {
      this.stuckTimer += dt;
      if (this.stuckTimer >= 0.5) {
        this.#advanceWaypoint();
        this.#setState(SENTRY_STATES.PATROL);
      }
    }
  }

  #moveToward(targetX, targetY, speed, dt, collisionSystem) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= 3) {
      this.vx = 0;
      this.vy = 0;
      return { arrived: true, blocked: false };
    }

    const stepDist = Math.min(dist, speed * dt);
    const dirX = dx / dist;
    const dirY = dy / dist;

    this.vx = dirX * speed;
    this.vy = dirY * speed;
    this.#facePoint(targetX, targetY);

    const moveX = dirX * stepDist;
    const moveY = dirY * stepDist;
    const prevX = this.x;
    const prevY = this.y;

    if (collisionSystem) {
      const resolved = collisionSystem.resolveMovement(this.getBounds(), moveX, moveY);
      this.x = resolved.x + this.colliderWidth / 2;
      this.y = resolved.y + this.colliderHeight / 2;
    } else {
      this.x += moveX;
      this.y += moveY;
    }

    const actualMoved = Math.hypot(this.x - prevX, this.y - prevY);
    if (actualMoved > 0.2) {
      this.walkPhase += dt * 9;
    }

    const remaining = Math.hypot(targetX - this.x, targetY - this.y);
    const arrived = remaining <= 3;
    const blocked = !arrived && actualMoved < stepDist * 0.2;

    return { arrived, blocked };
  }

  #advanceWaypoint() {
    if (this.waypoints.length <= 1) {
      return;
    }

    if (this.routeMode === 'loop') {
      this.currentWaypointIndex = (this.currentWaypointIndex + 1) % this.waypoints.length;
      return;
    }

    // Ping-pong along route
    let next = this.currentWaypointIndex + this.routeDirection;
    if (next >= this.waypoints.length) {
      this.routeDirection = -1;
      next = this.waypoints.length - 2;
    } else if (next < 0) {
      this.routeDirection = 1;
      next = 1;
    }
    this.currentWaypointIndex = next;
  }

  /**
   * Compute wall-clipped vision cone endpoints for crisp, honest visual feedback.
   */
  #updateVisionCone(obstacles) {
    const rayCount = 15;
    const startAngle = this.facingAngle - this.fovHalfAngle;
    const angleSpan = this.fovHalfAngle * 2;
    const points = [];

    for (let i = 0; i <= rayCount; i += 1) {
      const angle = startAngle + (angleSpan * i) / rayCount;
      const rx = Math.cos(angle);
      const ry = Math.sin(angle);
      let closest = this.detectionRange;

      for (const rect of obstacles) {
        const hitT = intersectRayAABB(this.x, this.y, rx, ry, rect, closest);
        if (hitT !== null && hitT < closest) {
          closest = hitT;
        }
      }

      points.push({
        x: this.x + rx * closest,
        y: this.y + ry * closest,
      });
    }

    this.coneRays = points;
  }

  /**
   * Read-only diagnostic snapshot.
   */
  getSnapshot() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      state: this.state,
      facingAngle: this.facingAngle,
      currentWaypointIndex: this.currentWaypointIndex,
      detectionRange: this.detectionRange,
      playerDetected: this.playerDetected,
      lastKnownPlayerPos: this.lastKnownPlayerPos ? { ...this.lastKnownPlayerPos } : null,
      label: this.label,
    };
  }
}
