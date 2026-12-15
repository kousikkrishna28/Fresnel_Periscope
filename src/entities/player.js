/**
 * Player Entity (Logic & Animation State Only)
 *
 * Manages configurable spawn coordinates, 4-directional normalized movement
 * using delta time, and idle/walk animation timing.
 * Kept strictly separate from input listeners and Canvas rendering.
 */

export const PLAYER_ANIM_STATES = Object.freeze({
  IDLE: 'idle',
  WALK: 'walk',
});

export const DEFAULT_PLAYER_CONFIG = Object.freeze({
  spawnX: 240,
  spawnY: 608, // Boots rest naturally near chamber floor (632 - 24)
  width: 32,
  height: 48,
  speed: 220, // Logical pixels per second
});

export class Player {
  /**
   * @param {{
   *   spawnX?: number,
   *   spawnY?: number,
   *   width?: number,
   *   height?: number,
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
   * Update player movement and animation state from a 2D directional vector.
   * @param {number} dt - Delta time in seconds.
   * @param {{ x: number, y: number }} [inputVector]
   */
  update(dt, inputVector = { x: 0, y: 0 }) {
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

      this.x += this.vx * dt;
      this.y += this.vy * dt;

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
      vx: this.vx,
      vy: this.vy,
      speed: this.speed,
      facing: this.facing,
      moveDirX: this.moveDirX,
      moveDirY: this.moveDirY,
      animState: this.animState,
      animTime: this.animTime,
      walkPhase: this.walkPhase,
    };
  }
}
