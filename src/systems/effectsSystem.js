/**
 * Pooled Visual Effects & Particle System
 *
 * Manages subtle, non-obtrusive Canvas 2D feedback particles and expanding
 * optical rings using fixed-size pre-allocated pools to prevent per-frame GC.
 */

const DEFAULT_PARTICLE_POOL_SIZE = 140;
const DEFAULT_RING_POOL_SIZE = 28;

export class EffectsSystem {
  /**
   * @param {{ maxParticles?: number, maxRings?: number }} [options]
   */
  constructor(options = {}) {
    const pCount = Math.max(24, options.maxParticles ?? DEFAULT_PARTICLE_POOL_SIZE);
    const rCount = Math.max(8, options.maxRings ?? DEFAULT_RING_POOL_SIZE);
    this.enabled = options.enabled ?? true;

    this.particles = Array.from({ length: pCount }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      life: 0,
      maxLife: 0.5,
      color: '#F5C76A',
      alpha: 0.7,
      drag: 0.94,
      additive: true,
    }));

    this.rings = Array.from({ length: rCount }, () => ({
      active: false,
      x: 0,
      y: 0,
      startRadius: 6,
      maxRadius: 32,
      life: 0,
      maxLife: 0.45,
      color: '#36D6E7',
      lineWidth: 1.8,
      alpha: 0.7,
    }));

    this.nextParticleCursor = 0;
    this.nextRingCursor = 0;
    this.fogEmitCooldown = 0;
  }

  clear() {
    for (const p of this.particles) {
      p.active = false;
    }
    for (const r of this.rings) {
      r.active = false;
    }
    this.fogEmitCooldown = 0;
  }

  #allocParticle() {
    const len = this.particles.length;
    for (let i = 0; i < len; i += 1) {
      const idx = (this.nextParticleCursor + i) % len;
      if (!this.particles[idx].active) {
        this.nextParticleCursor = (idx + 1) % len;
        return this.particles[idx];
      }
    }
    const slot = this.particles[this.nextParticleCursor];
    this.nextParticleCursor = (this.nextParticleCursor + 1) % len;
    return slot;
  }

  #allocRing() {
    const len = this.rings.length;
    for (let i = 0; i < len; i += 1) {
      const idx = (this.nextRingCursor + i) % len;
      if (!this.rings[idx].active) {
        this.nextRingCursor = (idx + 1) % len;
        return this.rings[idx];
      }
    }
    const slot = this.rings[this.nextRingCursor];
    this.nextRingCursor = (this.nextRingCursor + 1) % len;
    return slot;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.clear();
    }
  }

  #spawnParticle({ x, y, vx, vy, size, maxLife, color, alpha, drag = 0.94, additive = true }) {
    if (!this.enabled) {
      return;
    }
    const p = this.#allocParticle();
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = 0;
    p.maxLife = maxLife;
    p.color = color;
    p.alpha = alpha;
    p.drag = drag;
    p.additive = additive;
  }

  #spawnRing({ x, y, startRadius, maxRadius, maxLife, color, lineWidth = 1.8, alpha = 0.7 }) {
    if (!this.enabled) {
      return;
    }
    const r = this.#allocRing();
    r.active = true;
    r.x = x;
    r.y = y;
    r.startRadius = startRadius;
    r.maxRadius = maxRadius;
    r.life = 0;
    r.maxLife = maxLife;
    r.color = color;
    r.lineWidth = lineWidth;
    r.alpha = alpha;
  }

  emitPrismRotate(x, y) {
    this.#spawnRing({
      x,
      y,
      startRadius: 10,
      maxRadius: 30,
      maxLife: 0.34,
      color: '#36D6E7',
      lineWidth: 1.8,
      alpha: 0.72,
    });

    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.25;
      const spd = 28 + (i % 3) * 14;
      this.#spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 1.8,
        maxLife: 0.38,
        color: i % 2 === 0 ? '#36D6E7' : '#F5C76A',
        alpha: 0.78,
        drag: 0.92,
      });
    }
  }

  emitBeamActivate(x, y, beamColor = 'gold') {
    const hex = beamColor === 'cyan' ? '#36D6E7' : '#F5C76A';
    this.#spawnRing({
      x,
      y,
      startRadius: 8,
      maxRadius: 24,
      maxLife: 0.36,
      color: hex,
      lineWidth: 1.5,
      alpha: 0.65,
    });

    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      this.#spawnParticle({
        x,
        y,
        vx: Math.cos(a) * 24,
        vy: Math.sin(a) * 24 - 6,
        size: 1.7,
        maxLife: 0.42,
        color: hex,
        alpha: 0.72,
      });
    }
  }

  emitReceiverActivated(x, y) {
    this.#spawnRing({
      x,
      y,
      startRadius: 12,
      maxRadius: 42,
      maxLife: 0.48,
      color: '#36D6E7',
      lineWidth: 2.0,
      alpha: 0.8,
    });

    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const spd = 30 + (i % 2) * 16;
      this.#spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 8,
        size: 2.0,
        maxLife: 0.52,
        color: i % 3 === 0 ? '#F5C76A' : '#36D6E7',
        alpha: 0.82,
        drag: 0.93,
      });
    }
  }

  emitPuzzleComplete(x, y) {
    this.#spawnRing({
      x,
      y,
      startRadius: 14,
      maxRadius: 58,
      maxLife: 0.62,
      color: '#F5C76A',
      lineWidth: 2.2,
      alpha: 0.85,
    });

    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      const spd = 38 + (i % 3) * 18;
      this.#spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.2,
        maxLife: 0.6,
        color: i % 2 === 0 ? '#F5C76A' : '#36D6E7',
        alpha: 0.85,
        drag: 0.94,
      });
    }
  }

  emitDoorInteract(x, y) {
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      this.#spawnParticle({
        x,
        y,
        vx: Math.cos(a) * 20,
        vy: Math.sin(a) * 20,
        size: 2.1,
        maxLife: 0.36,
        color: '#A9BAC8',
        alpha: 0.48,
        drag: 0.9,
        additive: false,
      });
    }
  }

  /**
   * Spawn subtle drifting coastal mist wisps inside active sea-fog bands.
   * @param {number} dt
   * @param {import('./seaFogSystem.js').SeaFogSystem | null} seaFogSystem
   */
  emitFogAmbient(dt, seaFogSystem) {
    if (!seaFogSystem || !seaFogSystem.enabled || !Array.isArray(seaFogSystem.bands)) {
      return;
    }
    this.fogEmitCooldown -= dt;
    if (this.fogEmitCooldown > 0) {
      return;
    }
    this.fogEmitCooldown = 0.22;

    for (const band of seaFogSystem.bands) {
      if (!band || !band.active) {
        continue;
      }
      const px = band.x + Math.random() * band.width;
      const py = band.y + Math.random() * band.height;
      this.#spawnParticle({
        x: px,
        y: py,
        vx: band.moveX * band.speed * 0.45 + 10,
        vy: band.moveY * band.speed * 0.45 - 2,
        size: 1.8,
        maxLife: 0.9,
        color: '#A9BAC8',
        alpha: 0.28,
        drag: 0.99,
        additive: false,
      });
    }
  }

  /**
   * Advance all active pooled effects by active simulation delta time.
   * @param {number} dt
   */
  update(dt) {
    if (!this.enabled || dt <= 0) {
      return;
    }

    const dragScale = Math.min(1, dt * 60);
    for (const p of this.particles) {
      if (!p.active) {
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const factor = p.drag ** dragScale;
      p.vx *= factor;
      p.vy *= factor;
    }

    for (const r of this.rings) {
      if (!r.active) {
        continue;
      }
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
      }
    }
  }

  /**
   * Render all active subtle effects without altering gameplay clarity.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.enabled) {
      return;
    }
    ctx.save();

    // Non-additive atmospheric dust/mist motes
    for (const p of this.particles) {
      if (!p.active || p.additive) {
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      ctx.globalAlpha = p.alpha * t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.55 + 0.45 * t), 0, Math.PI * 2);
      ctx.fill();
    }

    // Screen-blended optical sparks & expanding rings
    ctx.globalCompositeOperation = 'screen';

    for (const r of this.rings) {
      if (!r.active) {
        continue;
      }
      const progress = r.life / r.maxLife;
      const easeOut = 1 - (1 - progress) ** 2;
      const radius = r.startRadius + (r.maxRadius - r.startRadius) * easeOut;

      ctx.globalAlpha = r.alpha * (1 - progress);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of this.particles) {
      if (!p.active || !p.additive) {
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      ctx.globalAlpha = p.alpha * t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  getActiveCount() {
    let count = 0;
    for (const p of this.particles) {
      if (p.active) count += 1;
    }
    for (const r of this.rings) {
      if (r.active) count += 1;
    }
    return count;
  }
}
