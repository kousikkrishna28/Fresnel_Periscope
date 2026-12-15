/**
 * Moving Sea-Fog Refraction System (Logic & State Only)
 *
 * Manages translucent sea-fog bands that patrol horizontal or vertical corridors
 * within deterministic bounds, applying configurable optical refraction to
 * intersecting light beams without per-frame object allocations.
 *
 * Kept strictly separate from Canvas 2D rendering.
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../core/viewport.js';

export const DEFAULT_FOG_BAND_CONFIG = Object.freeze({
  width: 140,
  height: 70,
  direction: 'right', // 'left' | 'right' | 'up' | 'down' | { x, y } | degrees
  speed: 36, // px/sec
  boundaryMode: 'reverse', // 'reverse' | 'loop'
  opacity: 0.34, // clamped 0..1
  refractionStrength: 6, // signed degrees deviation when a beam crosses this band
  edgeFeather: 10, // px perpendicular ramp across outer mist edge for smooth transitions
  active: true,
  label: 'Sea-Fog Band',
});

const DIRECTION_VECTORS = Object.freeze({
  right: { x: 1, y: 0 },
  left: { x: -1, y: 0 },
  down: { x: 0, y: 1 },
  up: { x: 0, y: -1 },
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function resolveMoveVector(direction) {
  if (typeof direction === 'string') {
    const preset = DIRECTION_VECTORS[direction.toLowerCase()];
    if (preset) {
      return { x: preset.x, y: preset.y };
    }
  } else if (typeof direction === 'number' && Number.isFinite(direction)) {
    const rad = (direction * Math.PI) / 180;
    return { x: Math.cos(rad), y: Math.sin(rad) };
  } else if (direction && typeof direction === 'object') {
    const x = Number(direction.x) || 0;
    const y = Number(direction.y) || 0;
    const len = Math.hypot(x, y);
    if (len > 1e-6) {
      return { x: x / len, y: y / len };
    }
  }
  return { x: 1, y: 0 };
}

export class FogBand {
  /**
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   width?: number,
   *   height?: number,
   *   direction?: string | number | { x: number, y: number },
   *   speed?: number,
   *   boundaryMode?: 'reverse' | 'loop',
   *   bounds?: { minX?: number, minY?: number, maxX?: number, maxY?: number },
   *   opacity?: number,
   *   refractionStrength?: number,
   *   edgeFeather?: number,
   *   active?: boolean,
   *   label?: string,
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.width = Math.max(16, Number(config.width) || DEFAULT_FOG_BAND_CONFIG.width);
    this.height = Math.max(16, Number(config.height) || DEFAULT_FOG_BAND_CONFIG.height);

    const rawX = Number(config.x) || 0;
    const rawY = Number(config.y) || 0;
    const bounds = config.bounds ?? {};
    const minX = Number.isFinite(bounds.minX) ? bounds.minX : 0;
    const minY = Number.isFinite(bounds.minY) ? bounds.minY : 0;
    const maxX = Math.max(minX + this.width, Number.isFinite(bounds.maxX) ? bounds.maxX : LOGICAL_WIDTH);
    const maxY = Math.max(minY + this.height, Number.isFinite(bounds.maxY) ? bounds.maxY : LOGICAL_HEIGHT);

    this.bounds = { minX, minY, maxX, maxY };
    this.maxTopLeftX = Math.max(minX, maxX - this.width);
    this.maxTopLeftY = Math.max(minY, maxY - this.height);

    this.initialX = clamp(rawX, minX, this.maxTopLeftX);
    this.initialY = clamp(rawY, minY, this.maxTopLeftY);
    this.x = this.initialX;
    this.y = this.initialY;

    const move = resolveMoveVector(config.direction ?? DEFAULT_FOG_BAND_CONFIG.direction);
    this.initialMoveX = move.x;
    this.initialMoveY = move.y;
    this.moveX = move.x;
    this.moveY = move.y;

    this.speed = Math.max(0, Number(config.speed ?? DEFAULT_FOG_BAND_CONFIG.speed));
    this.boundaryMode =
      config.boundaryMode === 'loop' ? 'loop' : DEFAULT_FOG_BAND_CONFIG.boundaryMode;
    this.opacity = clamp(
      Number(config.opacity ?? DEFAULT_FOG_BAND_CONFIG.opacity),
      0.05,
      0.85
    );
    this.refractionStrength = Number(
      config.refractionStrength ?? DEFAULT_FOG_BAND_CONFIG.refractionStrength
    );
    this.refractionRadMax = (this.refractionStrength * Math.PI) / 180;
    this.edgeFeather = Math.max(
      0,
      Number(config.edgeFeather ?? DEFAULT_FOG_BAND_CONFIG.edgeFeather)
    );
    this.initialActive = Boolean(config.active ?? DEFAULT_FOG_BAND_CONFIG.active);
    this.active = this.initialActive;
    this.label = config.label ?? DEFAULT_FOG_BAND_CONFIG.label;
  }

  reset() {
    this.x = this.initialX;
    this.y = this.initialY;
    this.moveX = this.initialMoveX;
    this.moveY = this.initialMoveY;
    this.active = this.initialActive;
  }

  setActive(active) {
    this.active = Boolean(active);
  }

  setRefractionStrength(degrees) {
    this.refractionStrength = Number(degrees) || 0;
    this.refractionRadMax = (this.refractionStrength * Math.PI) / 180;
  }

  /**
   * Advance fog band position smoothly inside configured patrol bounds.
   * @param {number} dt
   * @returns {boolean} True if position changed.
   */
  update(dt) {
    if (!this.active || dt <= 0 || this.speed <= 0) {
      return false;
    }

    const prevX = this.x;
    const prevY = this.y;

    if (Math.abs(this.moveX) > 1e-6) {
      this.#stepAxis('x', 'moveX', this.bounds.minX, this.maxTopLeftX, dt);
    }
    if (Math.abs(this.moveY) > 1e-6) {
      this.#stepAxis('y', 'moveY', this.bounds.minY, this.maxTopLeftY, dt);
    }

    return Math.abs(this.x - prevX) > 1e-6 || Math.abs(this.y - prevY) > 1e-6;
  }

  #stepAxis(posKey, dirKey, minVal, maxVal, dt) {
    const span = maxVal - minVal;
    if (span <= 1e-6) {
      this[posKey] = minVal;
      return;
    }

    let next = this[posKey] + this[dirKey] * this.speed * dt;

    if (this.boundaryMode === 'loop') {
      if (next > maxVal) {
        next = minVal + ((next - minVal) % span);
      } else if (next < minVal) {
        next = maxVal - ((minVal - next) % span);
      }
      this[posKey] = clamp(next, minVal, maxVal);
      return;
    }

    // Reverse (ping-pong) without overshoot drift across arbitrary frame rates
    while (next < minVal || next > maxVal) {
      if (next < minVal) {
        next = minVal + (minVal - next);
        this[dirKey] = -this[dirKey];
      } else if (next > maxVal) {
        next = maxVal - (next - maxVal);
        this[dirKey] = -this[dirKey];
      }
    }
    this[posKey] = clamp(next, minVal, maxVal);
  }

  /**
   * Compute deterministic refraction angle in radians for a ray hitting (hx, hy)
   * with incoming unit vector (dx, dy). Smoothly tapers across outer lateral
   * edges (`edgeFeather`) while staying full strength throughout the band body.
   *
   * @param {number} hx
   * @param {number} hy
   * @param {number} dx
   * @param {number} dy
   * @returns {number}
   */
  getRefractionRadians(hx, hy, dx, dy) {
    if (!this.active || Math.abs(this.refractionRadMax) < 1e-6) {
      return 0;
    }

    if (this.edgeFeather <= 0) {
      return this.refractionRadMax;
    }

    const perpX = -dy;
    const perpY = dx;
    const cx = this.x + this.width * 0.5;
    const cy = this.y + this.height * 0.5;
    const halfExtent =
      Math.abs(perpX) * (this.width * 0.5) + Math.abs(perpY) * (this.height * 0.5);
    const offset = (hx - cx) * perpX + (hy - cy) * perpY;
    const lateralClearance = Math.max(0, halfExtent - Math.abs(offset));

    const t = clamp(lateralClearance / this.edgeFeather, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    return this.refractionRadMax * smooth;
  }

  getSnapshot() {
    return {
      id: this.id,
      x: Number(this.x.toFixed(2)),
      y: Number(this.y.toFixed(2)),
      width: this.width,
      height: this.height,
      moveX: this.moveX,
      moveY: this.moveY,
      speed: this.speed,
      boundaryMode: this.boundaryMode,
      opacity: this.opacity,
      refractionStrength: this.refractionStrength,
      active: this.active,
      label: this.label,
    };
  }
}

export class SeaFogSystem {
  /**
   * @param {{
   *   enabled?: boolean,
   *   bands?: Array<FogBand | object>,
   * }} [options]
   */
  constructor(options = {}) {
    this.enabled = Boolean(options.enabled ?? true);
    this.bands = [];
    this.setBands(options.bands ?? []);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  setBands(bands) {
    if (!Array.isArray(bands)) {
      this.bands = [];
      return;
    }
    this.bands = bands.map((item) => (item instanceof FogBand ? item : new FogBand(item)));
  }

  getBands() {
    return this.bands;
  }

  reset() {
    for (const band of this.bands) {
      band.reset();
    }
  }

  /**
   * Advance all active sea-fog bands by active simulation delta time.
   * @param {number} dt
   * @returns {boolean} True if at least one active band moved.
   */
  update(dt) {
    if (!this.enabled || dt <= 0) {
      return false;
    }

    let moved = false;
    for (const band of this.bands) {
      if (band.update(dt)) {
        moved = true;
      }
    }
    return moved;
  }

  getSnapshot() {
    return {
      enabled: this.enabled,
      bands: this.bands.map((band) => band.getSnapshot()),
    };
  }
}
