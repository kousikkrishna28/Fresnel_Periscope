/**
 * Three-Second Delayed Shadow Hazard Entity
 *
 * Replays the player's recorded path after a configurable delay (3.0s default)
 * using interpolated samples from PathRecorder. Detects proximity warning and
 * triggers failure when the player enters the hazard capture radius.
 */

export const DEFAULT_SHADOW_CONFIG = Object.freeze({
  delaySeconds: 3.0,
  width: 30,
  height: 48,
  proximityWarningRange: 120,
  hazardRadius: 24,
  enabled: true,
  label: 'Following Shadow',
});

export class Shadow {
  /**
   * @param {{
   *   id?: string,
   *   x?: number,
   *   y?: number,
   *   delaySeconds?: number,
   *   width?: number,
   *   height?: number,
   *   proximityWarningRange?: number,
   *   hazardRadius?: number,
   *   enabled?: boolean,
   *   label?: string,
   * }} [config]
   */
  constructor(config = {}) {
    this.id = config.id ?? 'shadow-echo';
    this.initialX = Number(config.x) || 0;
    this.initialY = Number(config.y) || 0;
    this.delaySeconds = Math.max(0, config.delaySeconds ?? DEFAULT_SHADOW_CONFIG.delaySeconds);
    this.width = config.width ?? DEFAULT_SHADOW_CONFIG.width;
    this.height = config.height ?? DEFAULT_SHADOW_CONFIG.height;
    this.proximityWarningRange = Math.max(
      1,
      config.proximityWarningRange ?? DEFAULT_SHADOW_CONFIG.proximityWarningRange
    );
    this.hazardRadius = Math.max(4, config.hazardRadius ?? DEFAULT_SHADOW_CONFIG.hazardRadius);
    this.initialEnabled = Boolean(config.enabled ?? DEFAULT_SHADOW_CONFIG.enabled);
    this.label = config.label ?? DEFAULT_SHADOW_CONFIG.label;

    // Pre-allocated sample buffers to avoid per-frame allocations
    this._sample = { t: 0, x: this.initialX, y: this.initialY, facing: 1, animState: 'idle' };
    this._trailSample = { t: 0, x: this.initialX, y: this.initialY, facing: 1, animState: 'idle' };
    this.trailPoints = Array.from({ length: 5 }, () => ({ x: this.initialX, y: this.initialY }));

    this.reset();
  }

  /**
   * Reset replay state, warmup timer, and proximity warnings.
   * @param {{ x?: number, y?: number }} [spawn]
   */
  reset(spawn = {}) {
    this.x = spawn.x ?? this.initialX;
    this.y = spawn.y ?? this.initialY;
    this.facing = 1;
    this.animState = 'idle';
    this.enabled = this.initialEnabled;
    this.isActive = false;
    this.warmupProgress = 0;
    this.playerDistance = Infinity;
    this.warningLevel = 0;
    this.hazardTriggered = false;
    this.animTime = 0;

    for (const pt of this.trailPoints) {
      pt.x = this.x;
      pt.y = this.y;
    }
  }

  setEnabled(enabled, updateInitial = true) {
    this.enabled = Boolean(enabled);
    if (updateInitial) {
      this.initialEnabled = this.enabled;
    }
    if (!this.enabled) {
      this.isActive = false;
      this.warningLevel = 0;
      this.hazardTriggered = false;
    }
  }

  setDelay(seconds) {
    if (Number.isFinite(seconds) && seconds >= 0) {
      this.delaySeconds = seconds;
    }
  }

  /**
   * Update shadow position along the delayed path and evaluate proximity hazard.
   *
   * @param {number} dt
   * @param {import('../systems/pathRecorder.js').PathRecorder} recorder
   * @param {{ x: number, y: number, width: number, height: number } | null} playerBounds
   * @param {{ onHazardTrigger?: (shadow: Shadow) => void }} [callbacks]
   */
  update(dt, recorder, playerBounds, callbacks = {}) {
    if (dt <= 0 || !this.enabled || !recorder) {
      return;
    }

    this.animTime += dt;
    const elapsed = recorder.getElapsedTime();

    if (this.delaySeconds > 0) {
      this.warmupProgress = Math.min(1, elapsed / this.delaySeconds);
    } else {
      this.warmupProgress = 1;
    }

    if (recorder.getCount() === 0) {
      this.isActive = false;
      this.warningLevel = 0;
      return;
    }

    const replayTime = elapsed - this.delaySeconds;
    const hasSample = recorder.sampleAt(replayTime, this._sample);
    if (!hasSample) {
      this.isActive = false;
      return;
    }

    // Hold smoothly at start of path until the full delay has elapsed
    this.x = this._sample.x;
    this.y = this._sample.y;
    this.facing = this._sample.facing;
    this.animState = this._sample.animState;
    this.isActive = elapsed >= this.delaySeconds;

    // Update trailing echo breadcrumb points without allocations
    for (let i = 0; i < this.trailPoints.length; i += 1) {
      const trailT = replayTime - (i + 1) * 0.14;
      if (recorder.sampleAt(trailT, this._trailSample)) {
        this.trailPoints[i].x = this._trailSample.x;
        this.trailPoints[i].y = this._trailSample.y;
      } else {
        this.trailPoints[i].x = this.x;
        this.trailPoints[i].y = this.y;
      }
    }

    // Proximity warning and hazard check only when shadow is active
    if (!this.isActive || !playerBounds) {
      this.playerDistance = Infinity;
      this.warningLevel = 0;
      return;
    }

    const pcx = playerBounds.x + playerBounds.width / 2;
    const pcy = playerBounds.y + playerBounds.height / 2;
    this.playerDistance = Math.hypot(pcx - this.x, pcy - this.y);

    if (this.playerDistance <= this.proximityWarningRange) {
      const span = Math.max(1, this.proximityWarningRange - this.hazardRadius);
      this.warningLevel = Math.min(
        1,
        Math.max(0, 1 - (this.playerDistance - this.hazardRadius) / span)
      );
    } else {
      this.warningLevel = 0;
    }

    if (!this.hazardTriggered && this.playerDistance <= this.hazardRadius) {
      this.hazardTriggered = true;
      callbacks.onHazardTrigger?.(this);
    }
  }

  getSnapshot() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      facing: this.facing,
      animState: this.animState,
      delaySeconds: this.delaySeconds,
      isActive: this.isActive,
      warmupProgress: this.warmupProgress,
      playerDistance: this.playerDistance,
      warningLevel: this.warningLevel,
      hazardTriggered: this.hazardTriggered,
      enabled: this.enabled,
    };
  }
}
