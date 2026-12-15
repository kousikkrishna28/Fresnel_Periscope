/**
 * Fresnel Periscope (G0727) — Phase 01 Entry Point
 *
 * Responsibilities:
 * - Configure a responsive, high-DPI HTML5 Canvas 2D viewport.
 * - Render the dark coastal lighthouse atmosphere.
 * - Provide a basic game initialization and state-transition system.
 */

const GAME_STATES = Object.freeze({
  TITLE: 'TITLE',
  INITIALIZING: 'INITIALIZING',
  ACTIVE: 'ACTIVE',
});

const SCENE_CONFIG = Object.freeze({
  maxDpr: 2,
  beamSweepSpeed: 0.42, // Radians per second for the Fresnel lamp sweep
  waveLayerCount: 4,
  mistParticleCount: 28,
  starCount: 42,
});

/**
 * Clamp a numeric value within [min, max].
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Deterministic pseudo-random helper so star/particle layout stays balanced across resizes.
 * @param {number} seed
 * @returns {number}
 */
function seededUnit(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Procedural Canvas 2D renderer for the dark coastal lighthouse atmosphere.
 */
class CoastalAtmosphere {
  constructor() {
    this.elapsed = 0;
    this.stars = this.#createStars(SCENE_CONFIG.starCount);
    this.mist = this.#createMistParticles(SCENE_CONFIG.mistParticleCount);
  }

  /**
   * Generate subtle dim sky stars visible through coastal cloud breaks.
   * @param {number} count
   */
  #createStars(count) {
    const stars = [];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        xRatio: seededUnit(i + 1),
        yRatio: seededUnit(i + 101) * 0.48,
        radius: 0.6 + seededUnit(i + 201) * 1.1,
        alpha: 0.12 + seededUnit(i + 301) * 0.35,
        phase: seededUnit(i + 401) * Math.PI * 2,
      });
    }
    return stars;
  }

  /**
   * Generate drifting sea-fog wisps.
   * @param {number} count
   */
  #createMistParticles(count) {
    const particles = [];
    for (let i = 0; i < count; i += 1) {
      particles.push({
        xRatio: seededUnit(i + 501),
        yRatio: 0.48 + seededUnit(i + 601) * 0.44,
        speed: 0.008 + seededUnit(i + 701) * 0.018,
        radiusRatio: 0.07 + seededUnit(i + 801) * 0.12,
        alpha: 0.025 + seededUnit(i + 901) * 0.045,
      });
    }
    return particles;
  }

  /**
   * Advance atmospheric animation timers.
   * @param {number} dt - Delta time in seconds.
   */
  update(dt) {
    this.elapsed += dt;

    for (const wisp of this.mist) {
      wisp.xRatio += wisp.speed * dt;
      if (wisp.xRatio > 1.2) {
        wisp.xRatio = -0.2;
      }
    }
  }

  /**
   * Render the complete coastal lighthouse scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width - Logical viewport width in CSS pixels.
   * @param {number} height - Logical viewport height in CSS pixels.
   * @param {string} gameState
   */
  render(ctx, width, height, gameState) {
    const horizonY = height * 0.62;
    const isNarrow = width < 640;
    const lighthouseX = isNarrow ? width * 0.22 : width * 0.2;
    const cliffTopY = horizonY - height * 0.04;
    const towerHeight = clamp(height * 0.24, 96, 210);
    const lanternY = cliffTopY - towerHeight;

    this.#drawSky(ctx, width, height, horizonY);
    this.#drawMoonGlow(ctx, width, horizonY);
    this.#drawFresnelBeam(ctx, width, height, lighthouseX, lanternY, horizonY, gameState);
    this.#drawOcean(ctx, width, height, horizonY, lighthouseX);
    this.#drawHeadlandAndLighthouse(ctx, width, height, horizonY, lighthouseX, cliffTopY, towerHeight, lanternY);
    this.#drawSeaMist(ctx, width, height);
  }

  #drawSky(ctx, width, height, horizonY) {
    const skyGradient = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGradient.addColorStop(0, '#03060b');
    skyGradient.addColorStop(0.55, '#08111b');
    skyGradient.addColorStop(1, '#10202e');

    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, width, horizonY + 2);

    // Subtle stars that slowly twinkle
    for (const star of this.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(this.elapsed * 1.1 + star.phase);
      ctx.fillStyle = `rgba(205, 222, 236, ${(star.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.xRatio * width, star.yRatio * height, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  #drawMoonGlow(ctx, width, horizonY) {
    const moonX = width * 0.78;
    const moonY = horizonY * 0.34;
    const glowRadius = Math.max(width, horizonY) * 0.28;

    const halo = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, glowRadius);
    halo.addColorStop(0, 'rgba(182, 206, 224, 0.22)');
    halo.addColorStop(0.35, 'rgba(92, 128, 152, 0.08)');
    halo.addColorStop(1, 'rgba(8, 17, 27, 0)');

    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, horizonY);

    // Pale moon disc partially veiled by cloud
    ctx.fillStyle = 'rgba(214, 228, 238, 0.48)';
    ctx.beginPath();
    ctx.arc(moonX, moonY, clamp(width * 0.015, 8, 16), 0, Math.PI * 2);
    ctx.fill();
  }

  #drawFresnelBeam(ctx, width, height, originX, originY, horizonY, gameState) {
    // Sweeping horizontal projection across the dark sky and water
    const sweepCycle = Math.sin(this.elapsed * SCENE_CONFIG.beamSweepSpeed);
    const beamReach = Math.hypot(width, height) * 0.95;
    const baseAngle = -0.06 + sweepCycle * 0.24;
    const spread = gameState === GAME_STATES.ACTIVE ? 0.14 : 0.11;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const beamGrad = ctx.createRadialGradient(originX, originY, 4, originX, originY, beamReach);
    const peakAlpha = gameState === GAME_STATES.ACTIVE ? 0.28 : 0.21;
    beamGrad.addColorStop(0, `rgba(255, 220, 148, ${peakAlpha + 0.16})`);
    beamGrad.addColorStop(0.25, `rgba(232, 174, 86, ${peakAlpha})`);
    beamGrad.addColorStop(0.7, 'rgba(154, 114, 58, 0.05)');
    beamGrad.addColorStop(1, 'rgba(16, 28, 38, 0)');

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.arc(originX, originY, beamReach, baseAngle - spread, baseAngle + spread);
    ctx.closePath();
    ctx.fill();

    // Faint horizon shimmer when the beam dips toward the sea
    const shimmerAlpha = clamp((sweepCycle + 1) * 0.05, 0.01, 0.1);
    const shimmerGrad = ctx.createLinearGradient(originX, horizonY, width, horizonY);
    shimmerGrad.addColorStop(0, `rgba(232, 174, 86, ${shimmerAlpha.toFixed(3)})`);
    shimmerGrad.addColorStop(1, 'rgba(232, 174, 86, 0)');
    ctx.fillStyle = shimmerGrad;
    ctx.fillRect(originX, horizonY - 2, width - originX, 6);

    ctx.restore();
  }

  #drawOcean(ctx, width, height, horizonY, lighthouseX) {
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    seaGrad.addColorStop(0, '#0a1824');
    seaGrad.addColorStop(0.45, '#061019');
    seaGrad.addColorStop(1, '#020509');

    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Soft moonlight shimmer path across the water
    const reflectX = width * 0.78;
    const reflectRadiusX = clamp(width * 0.04, 24, 52);
    const reflectRadiusY = (height - horizonY) * 0.34;
    const reflectGrad = ctx.createRadialGradient(
      reflectX,
      horizonY + reflectRadiusY * 0.3,
      2,
      reflectX,
      horizonY + reflectRadiusY * 0.4,
      reflectRadiusY
    );
    reflectGrad.addColorStop(0, 'rgba(170, 200, 220, 0.14)');
    reflectGrad.addColorStop(0.5, 'rgba(120, 155, 180, 0.05)');
    reflectGrad.addColorStop(1, 'rgba(10, 24, 36, 0)');

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, width, height - horizonY);
    ctx.clip();
    ctx.fillStyle = reflectGrad;
    ctx.beginPath();
    ctx.ellipse(reflectX, horizonY + reflectRadiusY * 0.35, reflectRadiusX, reflectRadiusY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Animated layered swells
    const seaDepth = height - horizonY;
    for (let layer = 0; layer < SCENE_CONFIG.waveLayerCount; layer += 1) {
      const progress = (layer + 1) / (SCENE_CONFIG.waveLayerCount + 1);
      const baseY = horizonY + seaDepth * progress;
      const amplitude = 2.5 + layer * 2.2;
      const frequency = 0.012 - layer * 0.0018;
      const speed = 0.7 + layer * 0.35;

      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + 24; x += 24) {
        const y =
          baseY +
          Math.sin(x * frequency + this.elapsed * speed + layer) * amplitude +
          Math.cos(x * frequency * 0.5 - this.elapsed * 0.4) * (amplitude * 0.4);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();

      const shade = 8 - layer * 2;
      ctx.fillStyle = `rgba(${shade}, ${18 - layer * 3}, ${28 - layer * 4}, 0.72)`;
      ctx.fill();

      // Faint crest highlight near the lighthouse reflection
      ctx.strokeStyle =
        layer < 2
          ? 'rgba(130, 165, 185, 0.12)'
          : 'rgba(218, 164, 86, 0.06)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Subtle lighthouse reflection column on water
    const beamReflect = ctx.createLinearGradient(lighthouseX, horizonY, lighthouseX, height * 0.9);
    beamReflect.addColorStop(0, 'rgba(226, 167, 79, 0.12)');
    beamReflect.addColorStop(1, 'rgba(226, 167, 79, 0)');
    ctx.fillStyle = beamReflect;
    ctx.fillRect(lighthouseX - 18, horizonY, 36, seaDepth * 0.45);
  }

  #drawHeadlandAndLighthouse(
    ctx,
    width,
    height,
    horizonY,
    lighthouseX,
    cliffTopY,
    towerHeight,
    lanternY
  ) {
    // Silhouetted rocky headland
    ctx.fillStyle = '#04070c';
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, cliffTopY + height * 0.03);
    ctx.lineTo(lighthouseX - width * 0.09, cliffTopY + height * 0.015);
    ctx.lineTo(lighthouseX - width * 0.03, cliffTopY);
    ctx.lineTo(lighthouseX + width * 0.04, cliffTopY + 3);
    ctx.lineTo(lighthouseX + width * 0.12, horizonY + height * 0.05);
    ctx.lineTo(lighthouseX + width * 0.2, height);
    ctx.closePath();
    ctx.fill();

    // Lighthouse tower silhouette
    const baseHalfWidth = clamp(width * 0.018, 10, 18);
    const topHalfWidth = baseHalfWidth * 0.62;

    ctx.fillStyle = '#070c12';
    ctx.beginPath();
    ctx.moveTo(lighthouseX - baseHalfWidth, cliffTopY + 4);
    ctx.lineTo(lighthouseX - topHalfWidth, lanternY + 14);
    ctx.lineTo(lighthouseX + topHalfWidth, lanternY + 14);
    ctx.lineTo(lighthouseX + baseHalfWidth, cliffTopY + 4);
    ctx.closePath();
    ctx.fill();

    // Gallery deck rim
    ctx.fillStyle = '#0c151f';
    ctx.fillRect(
      lighthouseX - topHalfWidth - 4,
      lanternY + 11,
      (topHalfWidth + 4) * 2,
      4
    );

    // Lantern glass housing & warm Fresnel core
    const lanternRadius = topHalfWidth * 0.85;
    const coreGlow = ctx.createRadialGradient(
      lighthouseX,
      lanternY + 4,
      1,
      lighthouseX,
      lanternY + 4,
      lanternRadius * 4
    );
    coreGlow.addColorStop(0, 'rgba(255, 232, 178, 0.95)');
    coreGlow.addColorStop(0.3, 'rgba(232, 174, 86, 0.55)');
    coreGlow.addColorStop(1, 'rgba(232, 174, 86, 0)');

    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(lighthouseX, lanternY + 4, lanternRadius * 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffdf9e';
    ctx.beginPath();
    ctx.arc(lighthouseX, lanternY + 4, clamp(lanternRadius * 0.55, 3, 6), 0, Math.PI * 2);
    ctx.fill();

    // Cupola roof
    ctx.fillStyle = '#04070c';
    ctx.beginPath();
    ctx.moveTo(lighthouseX - topHalfWidth - 2, lanternY - 3);
    ctx.lineTo(lighthouseX, lanternY - 14);
    ctx.lineTo(lighthouseX + topHalfWidth + 2, lanternY - 3);
    ctx.closePath();
    ctx.fill();
  }

  #drawSeaMist(ctx, width, height) {
    for (const wisp of this.mist) {
      const cx = wisp.xRatio * width;
      const cy = wisp.yRatio * height;
      const radius = wisp.radiusRatio * Math.max(width, height);

      const mistGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      mistGrad.addColorStop(0, `rgba(128, 156, 174, ${wisp.alpha})`);
      mistGrad.addColorStop(1, 'rgba(10, 20, 30, 0)');

      ctx.fillStyle = mistGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Core Phase 01 game controller: manages canvas sizing, animation loop, and start state.
 */
class FresnelPeriscopeGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.titleScreen = document.getElementById('title-screen');
    this.startButton = document.getElementById('start-button');
    this.statusReadout = document.getElementById('status-readout');
    this.sessionOverlay = document.getElementById('session-overlay');
    this.sessionStatus = document.getElementById('session-status');
    this.returnButton = document.getElementById('return-button');

    this.ctx = null;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.state = GAME_STATES.TITLE;
    this.isInitialized = false;
    this.rafId = null;
    this.lastTimestamp = 0;

    this.atmosphere = new CoastalAtmosphere();

    this.handleResize = () => this.#onResize();
    this.handleFrame = (timestamp) => this.#onFrame(timestamp);
    this.handleStartClick = () => this.startGame();
    this.handleReturnClick = () => this.returnToTitle();
  }

  /**
   * Initialize DOM bindings, canvas dimensions, and render loop.
   * @returns {boolean}
   */
  init() {
    if (!this.canvas || !this.startButton || !this.titleScreen) {
      console.error('[FresnelPeriscope] Required DOM elements are missing.');
      return false;
    }

    const context = this.canvas.getContext('2d');
    if (!context) {
      console.error('[FresnelPeriscope] 2D canvas context is unavailable.');
      if (this.statusReadout) {
        this.statusReadout.textContent = 'CANVAS 2D UNAVAILABLE';
      }
      return false;
    }

    this.ctx = context;
    this.#onResize();

    window.addEventListener('resize', this.handleResize);
    this.startButton.addEventListener('click', this.handleStartClick);

    if (this.returnButton) {
      this.returnButton.addEventListener('click', this.handleReturnClick);
    }

    this.isInitialized = true;
    this.#setState(GAME_STATES.TITLE);
    this.lastTimestamp = performance.now();
    this.rafId = window.requestAnimationFrame(this.handleFrame);

    return true;
  }

  /**
   * Begin basic game initialization when START GAME is activated.
   */
  startGame() {
    if (!this.isInitialized || this.state !== GAME_STATES.TITLE) {
      return;
    }

    this.#setState(GAME_STATES.INITIALIZING);
    this.startButton.disabled = true;

    if (this.statusReadout) {
      this.statusReadout.textContent = 'INITIALIZING WATCH...';
    }

    // Complete basic Phase 01 initialization cleanly on the next animation tick
    window.requestAnimationFrame(() => {
      this.#setState(GAME_STATES.ACTIVE);
      this.titleScreen.classList.remove('is-visible');
      this.titleScreen.hidden = true;

      if (this.sessionOverlay) {
        this.sessionOverlay.hidden = false;
      }

      if (this.sessionStatus) {
        this.sessionStatus.textContent = 'SYSTEM INITIALIZED — WATCH STANDING BY';
      }

      this.startButton.disabled = false;
    });
  }

  /**
   * Return to the title screen cleanly without adding gameplay state.
   */
  returnToTitle() {
    if (!this.isInitialized) {
      return;
    }

    if (this.sessionOverlay) {
      this.sessionOverlay.hidden = true;
    }

    this.titleScreen.hidden = false;
    // Allow layout pass before applying transition class
    window.requestAnimationFrame(() => {
      this.titleScreen.classList.add('is-visible');
    });

    this.#setState(GAME_STATES.TITLE);
  }

  #setState(nextState) {
    this.state = nextState;

    if (this.statusReadout && nextState === GAME_STATES.TITLE) {
      this.statusReadout.textContent = 'SYSTEM STANDBY';
    }
  }

  #onResize() {
    if (!this.canvas || !this.ctx) {
      return;
    }

    const rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };

    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));
    this.dpr = clamp(window.devicePixelRatio || 1, 1, SCENE_CONFIG.maxDpr);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  #onFrame(timestamp) {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = clamp(rawDt, 0, 0.1);

    this.atmosphere.update(dt);
    this.atmosphere.render(this.ctx, this.width, this.height, this.state);

    this.rafId = window.requestAnimationFrame(this.handleFrame);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const game = new FresnelPeriscopeGame();
  game.init();
});
