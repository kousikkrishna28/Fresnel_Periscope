/**
 * Player Entity (Logic & Animation State Only)
 *
 * Manages configurable spawn coordinates, configurable AABB collision bounds,
 * 4-directional normalized movement with collision resolution, and idle/walk
 * animation timing. Kept strictly separate from input listeners and rendering.
 */

export const PLAYER_ANIM_STATES = Object.freeze({
  IDLE: 'idle',
  WALK: 'walk',
});

export const DEFAULT_PLAYER_CONFIG = Object.freeze({
  spawnX: 240,
  spawnY: 608, // Bottom of 44px collider (+2 offset) lands flush on floorY (632)
  width: 32,
  height: 48,
  colliderWidth: 24,
  colliderHeight: 44,
  colliderOffsetX: 0,
  colliderOffsetY: 2,
  speed: 220, // Logical pixels per second
});

export class Player {
  /**
   * @param {{
   *   spawnX?: number,
   *   spawnY?: number,
   *   width?: number,
   *   height?: number,
   *   colliderWidth?: number,
   *   colliderHeight?: number,
   *   colliderOffsetX?: number,
   *   colliderOffsetY?: number,
   *   speed?: number,
   * }} [config]
   */
  constructor(config = {}) {
    this.config = {
      ...DEFAULT_PLAYER_CONFIG,
      ...config,
    };

    this.width = this.config.width;
    this.height = this.config.height;
    this.colliderWidth = this.config.colliderWidth;
    this.colliderHeight = this.config.colliderHeight;
    this.colliderOffsetX = this.config.colliderOffsetX;
    this.colliderOffsetY = this.config.colliderOffsetY;
    this.speed = this.config.speed;

    this.x = this.config.spawnX;
    this.y = this.config.spawnY;
    this.vx = 0;
    this.vy = 0;

    this.facing = 1; // 1 = facing right, -1 = facing left
    this.moveDirX = 0;
    this.moveDirY = 0;

    this.animState = PLAYER_ANIM_STATES.IDLE;
    this.animTime = 0;
    this.walkPhase = 0;
    this.lastCollision = {
      hitLeft: false,
      hitRight: false,
      hitTop: false,
      hitBottom: false,
      collidedIds: [],
    };
  }

  /**
   * Update the player's configured spawn coordinates when loading a new level.
   * @param {number} x
   * @param {number} y
   */
  setSpawn(x, y) {
    if (Number.isFinite(x)) {
      this.config.spawnX = x;
    }
    if (Number.isFinite(y)) {
      this.config.spawnY = y;
    }
  }

  /**
   * Reset player position, velocity, facing, and animation timers.
   * @param {{ x?: number, y?: number }} [spawn]
   */
  reset(spawn = {}) {
    this.x = spawn.x ?? this.config.spawnX;
    this.y = spawn.y ?? this.config.spawnY;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.moveDirX = 0;
    this.moveDirY = 0;
    this.animState = PLAYER_ANIM_STATES.IDLE;
    this.animTime = 0;
    this.walkPhase = 0;
    this.lastCollision = {
      hitLeft: false,
      hitRight: false,
      hitTop: false,
      hitBottom: false,
      collidedIds: [],
    };
  }

  /**
   * Configure player movement speed dynamically for future level tuning.
   * @param {number} speed
   */
  setSpeed(speed) {
    if (Number.isFinite(speed) && speed >= 0) {
      this.speed = speed;
    }
  }

  /**
   * Configure player collision AABB dimensions and center offset.
   * @param {{ width?: number, height?: number, offsetX?: number, offsetY?: number }} dimensions
   */
  setCollisionDimensions({ width, height, offsetX, offsetY } = {}) {
    if (Number.isFinite(width) && width > 0) {
      this.colliderWidth = width;
    }
    if (Number.isFinite(height) && height > 0) {
      this.colliderHeight = height;
    }
    if (Number.isFinite(offsetX)) {
      this.colliderOffsetX = offsetX;
    }
    if (Number.isFinite(offsetY)) {
      this.colliderOffsetY = offsetY;
    }
  }

  /**
   * Return current world-space AABB collision rectangle (top-left x, y, width, height).
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getBounds() {
    return {
      x: this.x - this.colliderWidth / 2 + this.colliderOffsetX,
      y: this.y - this.colliderHeight / 2 + this.colliderOffsetY,
      width: this.colliderWidth,
      height: this.colliderHeight,
    };
  }

  /**
   * Update player movement, collision resolution, and animation state.
   * @param {number} dt - Delta time in seconds.
   * @param {{ x: number, y: number }} [inputVector]
   * @param {import('../systems/collisionSystem.js').CollisionSystem | null} [collisionSystem]
   */
  update(dt, inputVector = { x: 0, y: 0 }, collisionSystem = null) {
    if (dt <= 0) {
      return;
    }

    const rawX = inputVector.x ?? 0;
    const rawY = inputVector.y ?? 0;
    const magnitude = Math.hypot(rawX, rawY);

    if (magnitude > 0) {
      const normX = rawX / magnitude;
      const normY = rawY / magnitude;

      this.vx = normX * this.speed;
      this.vy = normY * this.speed;

      const dx = this.vx * dt;
      const dy = this.vy * dt;

      if (collisionSystem) {
        const resolved = collisionSystem.resolveMovement(this.getBounds(), dx, dy);
        this.x = resolved.x + this.colliderWidth / 2 - this.colliderOffsetX;
        this.y = resolved.y + this.colliderHeight / 2 - this.colliderOffsetY;

        if (resolved.hitLeft || resolved.hitRight) {
          this.vx = 0;
        }
        if (resolved.hitTop || resolved.hitBottom) {
          this.vy = 0;
        }
        this.lastCollision = {
          hitLeft: resolved.hitLeft,
          hitRight: resolved.hitRight,
          hitTop: resolved.hitTop,
          hitBottom: resolved.hitBottom,
          collidedIds: resolved.collidedIds,
        };
      } else {
        this.x += dx;
        this.y += dy;
      }

      if (rawX !== 0) {
        this.facing = rawX > 0 ? 1 : -1;
      }

      this.moveDirX = normX;
      this.moveDirY = normY;
      this.animState = PLAYER_ANIM_STATES.WALK;
      this.walkPhase += dt * 11;
    } else {
      this.vx = 0;
      this.vy = 0;
      this.moveDirX = 0;
      this.moveDirY = 0;
      this.animState = PLAYER_ANIM_STATES.IDLE;
      this.walkPhase = 0;
      this.lastCollision = {
        hitLeft: false,
        hitRight: false,
        hitTop: false,
        hitBottom: false,
        collidedIds: [],
      };
    }

    this.animTime += dt;
  }

  /**
   * Read-only state snapshot for rendering, HUD telemetry, or tests.
   */
  getSnapshot() {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      bounds: this.getBounds(),
      vx: this.vx,
      vy: this.vy,
      speed: this.speed,
      facing: this.facing,
      moveDirX: this.moveDirX,
      moveDirY: this.moveDirY,
      animState: this.animState,
      animTime: this.animTime,
      walkPhase: this.walkPhase,
      lastCollision: this.lastCollision,
    };
  }
}
