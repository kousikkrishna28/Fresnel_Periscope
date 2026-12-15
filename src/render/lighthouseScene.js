/**
 * Temporary Phase 04 Lighthouse Environment Renderer
 *
 * Operates exclusively in the 1280x720 logical coordinate space.
 * Update and render are cleanly separated:
 * - update(dt) advances animation clocks and drifting mist particles.
 * - render(ctx, gameState) draws the dark navy backdrop, stone walls,
 *   floor, ceiling, storm window, and Fresnel lantern ambience.
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../core/viewport.js';

const PALETTE = Object.freeze({
  background: '#07111F',
  deepBlue: '#102A43',
  deepBlueDark: '#0B1E31',
  deepBlueMid: '#153452',
  cyan: '#36D6E7',
  gold: '#F5C76A',
  shadow: '#15131D',
  fog: '#A9BAC8',
  warningRed: '#E05252',
});

export const CHAMBER = Object.freeze({
  wallWidth: 84,
  ceilingHeight: 76,
  floorY: 632,
  blockWidth: 64,
  blockHeight: 32,
});

const CHAMBER_OBSTACLES = Object.freeze([
  {
    id: 'obstacle-plinth',
    x: 560,
    y: 544,
    width: 96,
    height: 88,
    label: 'Masonry Ballast Plinth',
  },
  {
    id: 'obstacle-catwalk',
    x: 820,
    y: 472,
    width: 184,
    height: 24,
    label: 'Iron Catwalk Deck',
  },
]);

function seededUnit(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export class LighthouseScene {
  constructor() {
    this.elapsed = 0;
    this.motes = this.#createMotes(34);
  }

  #createMotes(count) {
    const motes = [];
    for (let i = 0; i < count; i += 1) {
      motes.push({
        x: CHAMBER.wallWidth + seededUnit(i + 11) * (LOGICAL_WIDTH - CHAMBER.wallWidth * 2),
        y: CHAMBER.ceilingHeight + seededUnit(i + 71) * (CHAMBER.floorY - CHAMBER.ceilingHeight),
        vx: 8 + seededUnit(i + 131) * 14,
        vy: -3 + seededUnit(i + 191) * 6,
        radius: 1 + seededUnit(i + 251) * 2.2,
        alpha: 0.14 + seededUnit(i + 311) * 0.28,
        phase: seededUnit(i + 371) * Math.PI * 2,
      });
    }
    return motes;
  }

  /**
   * Return solid AABB colliders matching the lighthouse walls, floor, ceiling,
   * and interior obstacles in 1280x720 logical coordinates.
   */
  getColliders() {
    const innerWidth = LOGICAL_WIDTH - CHAMBER.wallWidth * 2;
    return [
      {
        id: 'wall-left',
        x: 0,
        y: 0,
        width: CHAMBER.wallWidth,
        height: LOGICAL_HEIGHT,
        label: 'Left Stone Wall',
      },
      {
        id: 'wall-right',
        x: LOGICAL_WIDTH - CHAMBER.wallWidth,
        y: 0,
        width: CHAMBER.wallWidth,
        height: LOGICAL_HEIGHT,
        label: 'Right Stone Wall',
      },
      {
        id: 'ceiling',
        x: CHAMBER.wallWidth,
        y: 0,
        width: innerWidth,
        height: CHAMBER.ceilingHeight,
        label: 'Stone Ceiling',
      },
      {
        id: 'floor',
        x: CHAMBER.wallWidth,
        y: CHAMBER.floorY,
        width: innerWidth,
        height: LOGICAL_HEIGHT - CHAMBER.floorY,
        label: 'Stone Floor',
      },
      ...CHAMBER_OBSTACLES.map((obstacle) => ({ ...obstacle })),
    ];
  }

  /**
   * Reset chamber animation timers and mist particles for a fresh watch.
   */
  reset() {
    this.elapsed = 0;
    this.motes = this.#createMotes(34);
  }

  /**
   * Advance scene animation timers and particle positions.
   * @param {number} dt - Clamped delta time in seconds.
   */
  update(dt) {
    this.elapsed += dt;

    const minX = CHAMBER.wallWidth + 8;
    const maxX = LOGICAL_WIDTH - CHAMBER.wallWidth - 8;
    const minY = CHAMBER.ceilingHeight + 12;
    const maxY = CHAMBER.floorY - 12;

    for (const mote of this.motes) {
      mote.x += mote.vx * dt;
      mote.y += (mote.vy + Math.sin(this.elapsed * 0.9 + mote.phase) * 3) * dt;

      if (mote.x > maxX) {
        mote.x = minX;
      }
      if (mote.y < minY) {
        mote.y = maxY;
      } else if (mote.y > maxY) {
        mote.y = minY;
      }
    }
  }

  /**
   * Render the temporary lighthouse chamber in 1280x720 logical space.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} gameState
   */
  render(ctx, gameState) {
    this.#drawDarkNavyBackground(ctx);
    this.#drawInteriorBackWall(ctx);
    this.#drawStormWindow(ctx);
    this.#drawArchitecturalColumns(ctx);
    this.#drawSconceAndBeam(ctx, gameState);
    this.#drawStoneSideWalls(ctx);
    this.#drawCeiling(ctx);
    this.#drawFloor(ctx);
    this.#drawSolidObstacles(ctx);
    this.#drawAtmosphericMotes(ctx);
    this.#drawFrameVignette(ctx);
  }

  #drawDarkNavyBackground(ctx) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    bgGrad.addColorStop(0, '#050D18');
    bgGrad.addColorStop(0.5, PALETTE.background);
    bgGrad.addColorStop(1, '#040A14');

    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  #drawInteriorBackWall(ctx) {
    const innerX = CHAMBER.wallWidth;
    const innerW = LOGICAL_WIDTH - CHAMBER.wallWidth * 2;
    const innerY = CHAMBER.ceilingHeight;
    const innerH = CHAMBER.floorY - CHAMBER.ceilingHeight;

    // Subtle background masonry courses
    const rows = Math.ceil(innerH / 40);
    const cols = Math.ceil(innerW / 80);

    for (let row = 0; row < rows; row += 1) {
      const y = innerY + row * 40;
      const offset = (row % 2) * 40;

      for (let col = -1; col <= cols; col += 1) {
        const x = innerX + col * 80 + offset;
        const shade = seededUnit(row * 31 + col * 17);
        ctx.fillStyle =
          shade > 0.65
            ? 'rgba(16, 42, 67, 0.26)'
            : shade > 0.3
              ? 'rgba(16, 42, 67, 0.16)'
              : 'rgba(21, 19, 29, 0.28)';

        ctx.fillRect(x + 2, y + 2, 76, 36);
      }
    }

    // Soft depth shadow along top and bottom of rear masonry
    const topShadow = ctx.createLinearGradient(0, innerY, 0, innerY + 110);
    topShadow.addColorStop(0, 'rgba(7, 17, 31, 0.85)');
    topShadow.addColorStop(1, 'rgba(7, 17, 31, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(innerX, innerY, innerW, 110);

    const floorShadow = ctx.createLinearGradient(0, CHAMBER.floorY - 90, 0, CHAMBER.floorY);
    floorShadow.addColorStop(0, 'rgba(7, 17, 31, 0)');
    floorShadow.addColorStop(1, 'rgba(7, 17, 31, 0.78)');
    ctx.fillStyle = floorShadow;
    ctx.fillRect(innerX, CHAMBER.floorY - 90, innerW, 90);
  }

  #drawStormWindow(ctx) {
    const cx = 860;
    const topY = 178;
    const radius = 84;
    const rectBottom = 420;

    ctx.save();

    // Stone arch frame
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.beginPath();
    ctx.arc(cx, topY + radius, radius + 16, Math.PI, 0);
    ctx.lineTo(cx + radius + 16, rectBottom + 14);
    ctx.lineTo(cx - radius - 16, rectBottom + 14);
    ctx.closePath();
    ctx.fill();

    // Clip to interior window pane
    ctx.beginPath();
    ctx.arc(cx, topY + radius, radius, Math.PI, 0);
    ctx.lineTo(cx + radius, rectBottom);
    ctx.lineTo(cx - radius, rectBottom);
    ctx.closePath();
    ctx.clip();

    // Stormy night sky & distant sea outside
    const winSky = ctx.createLinearGradient(0, topY, 0, rectBottom);
    winSky.addColorStop(0, PALETTE.background);
    winSky.addColorStop(0.65, '#0D2238');
    winSky.addColorStop(1, '#081524');
    ctx.fillStyle = winSky;
    ctx.fillRect(cx - radius, topY, radius * 2, rectBottom - topY);

    // Distant pale moon glow behind storm haze
    const moonGlow = ctx.createRadialGradient(cx + 28, topY + 58, 2, cx + 28, topY + 58, 72);
    moonGlow.addColorStop(0, 'rgba(169, 186, 200, 0.34)');
    moonGlow.addColorStop(1, 'rgba(16, 42, 67, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(cx - radius, topY, radius * 2, rectBottom - topY);

    // Animated distant waves through glass
    const waveY = 362;
    ctx.fillStyle = '#09192B';
    ctx.beginPath();
    ctx.moveTo(cx - radius, rectBottom);
    for (let x = cx - radius; x <= cx + radius; x += 12) {
      const y = waveY + Math.sin(x * 0.06 + this.elapsed * 1.4) * 4;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(cx + radius, rectBottom);
    ctx.closePath();
    ctx.fill();

    // Subtle interior light spill from window
    const spill = ctx.createLinearGradient(cx, topY, cx, rectBottom);
    spill.addColorStop(0, 'rgba(169, 186, 200, 0.14)');
    spill.addColorStop(1, 'rgba(54, 214, 231, 0.05)');
    ctx.fillStyle = spill;
    ctx.fillRect(cx - radius, topY, radius * 2, rectBottom - topY);

    // Iron mullions
    ctx.strokeStyle = PALETTE.shadow;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, rectBottom);
    ctx.moveTo(cx - radius, topY + radius + 34);
    ctx.lineTo(cx + radius, topY + radius + 34);
    ctx.moveTo(cx - radius, topY + radius + 114);
    ctx.lineTo(cx + radius, topY + radius + 114);
    ctx.stroke();

    ctx.restore();

    // Window sill highlight
    ctx.fillStyle = PALETTE.deepBlueMid;
    ctx.fillRect(cx - radius - 22, rectBottom + 10, (radius + 22) * 2, 10);
    ctx.fillStyle = 'rgba(169, 186, 200, 0.25)';
    ctx.fillRect(cx - radius - 22, rectBottom + 10, (radius + 22) * 2, 2);
  }

  #drawArchitecturalColumns(ctx) {
    // Structural iron pillar & faint telemetry conduit on right
    const pillarX = 364;
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(pillarX, CHAMBER.ceilingHeight, 26, CHAMBER.floorY - CHAMBER.ceilingHeight);
    ctx.fillStyle = 'rgba(16, 42, 67, 0.65)';
    ctx.fillRect(pillarX + 4, CHAMBER.ceilingHeight, 6, CHAMBER.floorY - CHAMBER.ceilingHeight);

    // Decorative wall conduit + cold cyan standby gauge on far right wall
    const gaugeX = LOGICAL_WIDTH - CHAMBER.wallWidth - 54;
    const gaugeY = 472;
    ctx.fillStyle = PALETTE.deepBlueDark;
    ctx.fillRect(gaugeX + 12, CHAMBER.ceilingHeight, 6, gaugeY - CHAMBER.ceilingHeight);

    ctx.fillStyle = PALETTE.deepBlue;
    ctx.fillRect(gaugeX, gaugeY, 30, 42);
    ctx.strokeStyle = 'rgba(169, 186, 200, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(gaugeX, gaugeY, 30, 42);

    const pulse = 0.55 + 0.45 * Math.sin(this.elapsed * 2.4);
    ctx.fillStyle = `rgba(54, 214, 231, ${(0.45 + pulse * 0.45).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(gaugeX + 15, gaugeY + 21, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  #drawSconceAndBeam(ctx, gameState) {
    const sconceX = CHAMBER.wallWidth + 14;
    const sconceY = 264;
    const isActive =
      gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'VICTORY';
    const flicker = 0.92 + 0.08 * Math.sin(this.elapsed * 5.2);
    const sweep = Math.sin(this.elapsed * 0.55) * 0.09;
    const beamAngle = 0.26 + (isActive ? sweep : sweep * 0.35);

    // Brass sconce bracket mounted to left stone wall
    ctx.fillStyle = PALETTE.deepBlueMid;
    ctx.fillRect(CHAMBER.wallWidth, sconceY - 14, 16, 28);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(sconceX, sconceY, 7, 0, Math.PI * 2);
    ctx.fill();

    // Volumetric warm Fresnel beam sweeping across the stone chamber
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const beamLength = 980;
    const spread = isActive ? 0.17 : 0.12;
    const beamPeak = (isActive ? 0.22 : 0.13) * flicker;

    const beamGrad = ctx.createRadialGradient(
      sconceX,
      sconceY,
      6,
      sconceX,
      sconceY,
      beamLength
    );
    beamGrad.addColorStop(0, `rgba(245, 199, 106, ${(beamPeak + 0.22).toFixed(3)})`);
    beamGrad.addColorStop(0.28, `rgba(245, 199, 106, ${beamPeak.toFixed(3)})`);
    beamGrad.addColorStop(0.75, 'rgba(245, 199, 106, 0.03)');
    beamGrad.addColorStop(1, 'rgba(7, 17, 31, 0)');

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(sconceX, sconceY);
    ctx.arc(sconceX, sconceY, beamLength, beamAngle - spread, beamAngle + spread);
    ctx.closePath();
    ctx.fill();

    // Warm sconce radial halo
    const halo = ctx.createRadialGradient(sconceX, sconceY, 4, sconceX, sconceY, 150);
    halo.addColorStop(0, `rgba(245, 199, 106, ${(0.34 * flicker).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(7, 17, 31, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sconceX, sconceY, 150, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  #drawStoneSideWalls(ctx) {
    const startY = CHAMBER.ceilingHeight;
    const endY = CHAMBER.floorY;
    const rowHeight = CHAMBER.blockHeight;
    const rows = Math.ceil((endY - startY) / rowHeight);

    // Left & right structural lighthouse stone walls
    for (let row = 0; row < rows; row += 1) {
      const y = startY + row * rowHeight;
      const splitOffset = (row % 2) * 18;

      // Left wall
      this.#drawStoneBlock(ctx, 0, y, 42 + splitOffset, rowHeight - 2, row * 7 + 1);
      this.#drawStoneBlock(
        ctx,
        44 + splitOffset,
        y,
        CHAMBER.wallWidth - (44 + splitOffset),
        rowHeight - 2,
        row * 7 + 2
      );

      // Right wall
      const rightStart = LOGICAL_WIDTH - CHAMBER.wallWidth;
      this.#drawStoneBlock(ctx, rightStart, y, 38 + splitOffset, rowHeight - 2, row * 11 + 3);
      this.#drawStoneBlock(
        ctx,
        rightStart + 40 + splitOffset,
        y,
        CHAMBER.wallWidth - (40 + splitOffset),
        rowHeight - 2,
        row * 11 + 4
      );
    }

    // Inner vertical edge highlights
    ctx.fillStyle = 'rgba(169, 186, 200, 0.16)';
    ctx.fillRect(CHAMBER.wallWidth - 2, startY, 2, endY - startY);
    ctx.fillRect(LOGICAL_WIDTH - CHAMBER.wallWidth, startY, 2, endY - startY);
  }

  #drawCeiling(ctx) {
    // Deep ceiling masonry base
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, CHAMBER.ceilingHeight);

    const cols = Math.ceil(LOGICAL_WIDTH / CHAMBER.blockWidth);
    for (let col = 0; col < cols; col += 1) {
      const x = col * CHAMBER.blockWidth;
      this.#drawStoneBlock(ctx, x, 4, CHAMBER.blockWidth - 2, 34, col + 300);
      this.#drawStoneBlock(ctx, x - 24, 40, CHAMBER.blockWidth - 2, 26, col + 400);
    }

    // Heavy iron ceiling beam along lower edge
    ctx.fillStyle = PALETTE.deepBlueDark;
    ctx.fillRect(0, CHAMBER.ceilingHeight - 10, LOGICAL_WIDTH, 10);
    ctx.fillStyle = 'rgba(169, 186, 200, 0.2)';
    ctx.fillRect(0, CHAMBER.ceilingHeight - 2, LOGICAL_WIDTH, 2);

    // Corner stone corbels
    this.#drawCornerCorbel(ctx, CHAMBER.wallWidth, CHAMBER.ceilingHeight, 1);
    this.#drawCornerCorbel(ctx, LOGICAL_WIDTH - CHAMBER.wallWidth, CHAMBER.ceilingHeight, -1);
  }

  #drawCornerCorbel(ctx, x, y, dir) {
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * 48, y);
    ctx.lineTo(x, y + 48);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(169, 186, 200, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + dir * 48, y);
    ctx.lineTo(x, y + 48);
    ctx.stroke();
  }

  #drawFloor(ctx) {
    const floorH = LOGICAL_HEIGHT - CHAMBER.floorY;

    // Mortar backing
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(0, CHAMBER.floorY, LOGICAL_WIDTH, floorH);

    // Top cut-stone floor slabs
    const cols = Math.ceil(LOGICAL_WIDTH / CHAMBER.blockWidth);
    for (let col = 0; col < cols; col += 1) {
      const x = col * CHAMBER.blockWidth;
      this.#drawStoneBlock(ctx, x, CHAMBER.floorY + 2, CHAMBER.blockWidth - 2, 36, col + 500);
      this.#drawStoneBlock(ctx, x - 32, CHAMBER.floorY + 40, CHAMBER.blockWidth - 2, 46, col + 600);
    }

    // Wet stone top rim highlight + warm sconce floor reflection
    ctx.fillStyle = 'rgba(169, 186, 200, 0.28)';
    ctx.fillRect(CHAMBER.wallWidth, CHAMBER.floorY, LOGICAL_WIDTH - CHAMBER.wallWidth * 2, 2);

    const floorGlow = ctx.createRadialGradient(540, CHAMBER.floorY + 6, 10, 540, CHAMBER.floorY + 6, 310);
    floorGlow.addColorStop(0, 'rgba(245, 199, 106, 0.18)');
    floorGlow.addColorStop(1, 'rgba(245, 199, 106, 0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(CHAMBER.wallWidth, CHAMBER.floorY, LOGICAL_WIDTH - CHAMBER.wallWidth * 2, 24);
  }

  #drawSolidObstacles(ctx) {
    // 1. Masonry Ballast Plinth (sitting flush on floorY = 632)
    const plinth = CHAMBER_OBSTACLES[0];
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(plinth.x, plinth.y, plinth.width, plinth.height);

    // Cut stone courses inside the plinth
    this.#drawStoneBlock(ctx, plinth.x + 2, plinth.y + 4, 45, 40, 801);
    this.#drawStoneBlock(ctx, plinth.x + 49, plinth.y + 4, 45, 40, 802);
    this.#drawStoneBlock(ctx, plinth.x + 2, plinth.y + 46, 60, 40, 803);
    this.#drawStoneBlock(ctx, plinth.x + 64, plinth.y + 46, 30, 40, 804);

    // Top iron cap & brass corner rivets for crisp readability
    ctx.fillStyle = PALETTE.deepBlueMid;
    ctx.fillRect(plinth.x, plinth.y, plinth.width, 8);
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(plinth.x, plinth.y, plinth.width, 2);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(plinth.x + 6, plinth.y + 3, 3, 3);
    ctx.fillRect(plinth.x + plinth.width - 9, plinth.y + 3, 3, 3);

    // 2. Raised Iron Catwalk Deck
    const catwalk = CHAMBER_OBSTACLES[1];

    // Background support struts beneath catwalk (visual only)
    ctx.strokeStyle = PALETTE.shadow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(catwalk.x + 18, catwalk.y + catwalk.height);
    ctx.lineTo(catwalk.x + 18, CHAMBER.floorY);
    ctx.moveTo(catwalk.x + catwalk.width - 18, catwalk.y + catwalk.height);
    ctx.lineTo(catwalk.x + catwalk.width - 18, CHAMBER.floorY);
    ctx.stroke();

    // Solid catwalk beam body
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(catwalk.x, catwalk.y, catwalk.width, catwalk.height);
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.fillRect(catwalk.x + 2, catwalk.y + 3, catwalk.width - 4, catwalk.height - 6);
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(catwalk.x, catwalk.y, catwalk.width, 2);

    // Rivets along iron girder
    ctx.fillStyle = 'rgba(169, 186, 200, 0.45)';
    for (let rx = catwalk.x + 10; rx < catwalk.x + catwalk.width - 8; rx += 22) {
      ctx.fillRect(rx, catwalk.y + 10, 3, 3);
    }
  }

  #drawStoneBlock(ctx, x, y, w, h, seed) {
    if (w <= 2 || h <= 2) {
      return;
    }

    const tone = seededUnit(seed);
    ctx.fillStyle =
      tone > 0.68
        ? PALETTE.deepBlueMid
        : tone > 0.3
          ? PALETTE.deepBlue
          : PALETTE.deepBlueDark;
    ctx.fillRect(x, y, w, h);

    // Subtle top bevel & dark bottom edge
    ctx.fillStyle = 'rgba(169, 186, 200, 0.12)';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = 'rgba(7, 17, 31, 0.55)';
    ctx.fillRect(x, y + h - 2, w, 2);
  }

  #drawAtmosphericMotes(ctx) {
    for (const mote of this.motes) {
      const twinkle = 0.6 + 0.4 * Math.sin(this.elapsed * 1.6 + mote.phase);
      ctx.fillStyle = `rgba(169, 186, 200, ${(mote.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  #drawFrameVignette(ctx) {
    const vignette = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.48,
      LOGICAL_WIDTH * 0.24,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      LOGICAL_WIDTH * 0.65
    );
    vignette.addColorStop(0, 'rgba(7, 17, 31, 0)');
    vignette.addColorStop(1, 'rgba(7, 17, 31, 0.58)');

    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }
}
