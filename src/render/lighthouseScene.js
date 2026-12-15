/**
 * Lighthouse Environment & Tile Map Renderer
 *
 * Operates exclusively in the 1280x720 logical coordinate space.
 * Caches static tile geometry, walls, floors, obstacles, and decorations
 * onto an offscreen canvas on map load to avoid per-frame allocations.
 *
 * Layering order:
 * 1. renderBackground(ctx, gameState) — cached map + animated lights & motes
 * 2. Player renderer (called by Game between background and foreground)
 * 3. renderForeground(ctx) — overhead doorway lintels & frame vignette
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../core/viewport.js';
import { TILE_TYPES } from '../world/tileMap.js';

const PALETTE = Object.freeze({
  background: '#07111F',
  deepBlue: '#102A43',
  deepBlueDark: '#0A1A2B',
  deepBlueMid: '#163859',
  floorBase: '#0C1C2D',
  floorAlt: '#0F2337',
  cyan: '#36D6E7',
  gold: '#F5C76A',
  shadow: '#15131D',
  fog: '#A9BAC8',
  warningRed: '#E05252',
});

function seededUnit(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export class LighthouseScene {
  constructor() {
    this.elapsed = 0;
    this.map = null;
    this.staticCache = null;
    this.vignetteCache = null;
    this.motes = this.#createMotes(30);
  }

  /**
   * Bind a structured GameMap and pre-render its static tiles & props.
   * @param {ReturnType<import('../world/map.js').createGameMap>} gameMap
   */
  setMap(gameMap) {
    this.map = gameMap;
    this.#buildStaticCache();
  }

  /**
   * Return solid AABB colliders synchronized with the active TileMap.
   */
  getColliders() {
    return this.map ? this.map.colliders : [];
  }

  /**
   * Reset animation timers and atmospheric motes on restart.
   */
  reset() {
    this.elapsed = 0;
    this.motes = this.#createMotes(30);
  }

  /**
   * Advance ambient light flicker and drifting dust motes.
   * @param {number} dt
   */
  update(dt) {
    this.elapsed += dt;

    for (const mote of this.motes) {
      mote.x += mote.vx * dt;
      mote.y += (mote.vy + Math.sin(this.elapsed * 0.9 + mote.phase) * 3) * dt;

      if (mote.x > LOGICAL_WIDTH - 48) {
        mote.x = 48;
      }
      if (mote.y < 48) {
        mote.y = LOGICAL_HEIGHT - 48;
      } else if (mote.y > LOGICAL_HEIGHT - 48) {
        mote.y = 48;
      }
    }
  }

  /**
   * Render background map layer and animated ambient lighting (below player).
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} gameState
   */
  renderBackground(ctx, gameState) {
    if (this.staticCache) {
      ctx.drawImage(this.staticCache, 0, 0);
    } else {
      ctx.fillStyle = PALETTE.background;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    this.#drawAnimatedWindowDetails(ctx);
    this.#drawBeaconSweep(ctx, gameState);
    this.#drawAmbientLights(ctx, gameState);
  }

  #drawBeaconSweep(ctx, gameState) {
    const angle = this.elapsed * 0.42;
    const cx = LOGICAL_WIDTH * 0.5;
    const cy = -180;
    const len = 1280;
    const spread = 0.16;
    const alpha = gameState === 'PLAYING' ? 0.045 : 0.032;

    const x1 = cx + Math.cos(angle - spread + Math.PI * 0.5) * len;
    const y1 = cy + Math.sin(angle - spread + Math.PI * 0.5) * len;
    const x2 = cx + Math.cos(angle + spread + Math.PI * 0.5) * len;
    const y2 = cy + Math.sin(angle + spread + Math.PI * 0.5) * len;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const sweepGrad = ctx.createRadialGradient(cx, 0, 20, cx, 0, len * 0.85);
    sweepGrad.addColorStop(0, `rgba(245, 199, 106, ${(alpha * 1.4).toFixed(3)})`);
    sweepGrad.addColorStop(0.65, `rgba(54, 214, 231, ${alpha.toFixed(3)})`);
    sweepGrad.addColorStop(1, 'rgba(7, 17, 31, 0)');

    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * Render foreground elements above the player (doorway lintels, motes, vignette).
   * @param {CanvasRenderingContext2D} ctx
   */
  renderForeground(ctx) {
    this.#drawForegroundLintels(ctx);
    this.#drawAtmosphericMotes(ctx);
    this.#drawFrameVignette(ctx);
  }

  /**
   * Convenience render for menu states without a player entity.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} gameState
   */
  render(ctx, gameState) {
    this.renderBackground(ctx, gameState);
    this.renderForeground(ctx);
  }

  #createMotes(count) {
    const motes = [];
    for (let i = 0; i < count; i += 1) {
      motes.push({
        x: 48 + seededUnit(i + 11) * (LOGICAL_WIDTH - 96),
        y: 48 + seededUnit(i + 71) * (LOGICAL_HEIGHT - 96),
        vx: 7 + seededUnit(i + 131) * 12,
        vy: -2.5 + seededUnit(i + 191) * 5,
        radius: 0.9 + seededUnit(i + 251) * 1.8,
        alpha: 0.12 + seededUnit(i + 311) * 0.22,
        phase: seededUnit(i + 371) * Math.PI * 2,
      });
    }
    return motes;
  }

  #buildStaticCache() {
    if (!this.map) {
      return;
    }

    const cache = document.createElement('canvas');
    cache.width = LOGICAL_WIDTH;
    cache.height = LOGICAL_HEIGHT;
    const cctx = cache.getContext('2d');
    if (!cctx) {
      return;
    }

    cctx.fillStyle = PALETTE.background;
    cctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const { tileMap } = this.map;
    const size = tileMap.tileSize;

    // Pass 1: Floor, Decorative Floor, Doorways, and Staircase base tiles
    for (let row = 0; row < tileMap.rows; row += 1) {
      for (let col = 0; col < tileMap.cols; col += 1) {
        const type = tileMap.getTile(col, row);
        const x = tileMap.originX + col * size;
        const y = tileMap.originY + row * size;

        if (type === TILE_TYPES.WALL) {
          continue;
        }

        this.#drawFloorTile(cctx, x, y, size, col, row);

        if (type === TILE_TYPES.DECORATIVE_FLOOR) {
          this.#drawDecorativeFloorTile(cctx, x, y, size, col, row);
        } else if (type === TILE_TYPES.DOORWAY) {
          this.#drawDoorwayTile(cctx, tileMap, x, y, size, col, row);
        } else if (type === TILE_TYPES.STAIRCASE) {
          this.#drawStaircaseTile(cctx, x, y, size, col, row);
        }
      }
    }

    // Pass 2: Soft wall drop-shadows onto walkable floor tiles
    for (let row = 0; row < tileMap.rows; row += 1) {
      for (let col = 0; col < tileMap.cols; col += 1) {
        if (tileMap.isSolid(col, row)) {
          continue;
        }
        const x = tileMap.originX + col * size;
        const y = tileMap.originY + row * size;

        if (tileMap.getTile(col, row - 1) === TILE_TYPES.WALL) {
          cctx.fillStyle = 'rgba(7, 17, 31, 0.45)';
          cctx.fillRect(x, y, size, 9);
        }
        if (tileMap.getTile(col - 1, row) === TILE_TYPES.WALL) {
          cctx.fillStyle = 'rgba(7, 17, 31, 0.28)';
          cctx.fillRect(x, y, 6, size);
        }
      }
    }

    // Pass 3: Solid Walls and Environmental Obstacles
    for (let row = 0; row < tileMap.rows; row += 1) {
      for (let col = 0; col < tileMap.cols; col += 1) {
        const type = tileMap.getTile(col, row);
        const x = tileMap.originX + col * size;
        const y = tileMap.originY + row * size;

        if (type === TILE_TYPES.WALL) {
          this.#drawWallTile(cctx, tileMap, x, y, size, col, row);
        } else if (type === TILE_TYPES.OBSTACLE) {
          this.#drawObstacleTile(cctx, x, y, size, col, row);
        }
      }
    }

    // Pass 4: Environmental Decorations (furniture, pipes, doors, windows)
    this.#drawStaticDecorations(cctx, tileMap);

    this.staticCache = cache;
  }

  #drawFloorTile(ctx, x, y, size, col, row) {
    const checker = (col + row) % 2 === 0;
    const tone = seededUnit(col * 17 + row * 31);
    ctx.fillStyle = checker ? PALETTE.floorBase : PALETTE.floorAlt;
    ctx.fillRect(x, y, size, size);

    // Subtle stone slab seam
    ctx.strokeStyle = 'rgba(7, 17, 31, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);

    if (tone > 0.72) {
      ctx.fillStyle = 'rgba(169, 186, 200, 0.04)';
      ctx.fillRect(x + 4, y + 4, size - 8, 2);
    }
  }

  #drawDecorativeFloorTile(ctx, x, y, size, col, row) {
    // Walkable inlaid brass/iron grate strip
    ctx.fillStyle = 'rgba(16, 42, 67, 0.55)';
    ctx.fillRect(x + 3, y + 3, size - 6, size - 6);

    ctx.strokeStyle = 'rgba(245, 199, 106, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 3.5, y + 3.5, size - 7, size - 7);

    // Grate slats (clearly flat & walkable)
    ctx.fillStyle = 'rgba(7, 17, 31, 0.52)';
    const horizontal = (col + row) % 2 === 0;
    for (let offset = 8; offset < size - 6; offset += 6) {
      if (horizontal) {
        ctx.fillRect(x + 6, y + offset, size - 12, 2);
      } else {
        ctx.fillRect(x + offset, y + 6, 2, size - 12);
      }
    }
  }

  #drawDoorwayTile(ctx, tileMap, x, y, size, col, row) {
    // Stone threshold plate + subtle brass jamb markers
    ctx.fillStyle = 'rgba(22, 56, 89, 0.55)';
    ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
    ctx.strokeStyle = 'rgba(245, 199, 106, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5);

    const isHorizontalPassage =
      tileMap.getTile(col, row - 1) === TILE_TYPES.WALL ||
      tileMap.getTile(col, row + 1) === TILE_TYPES.WALL;

    ctx.fillStyle = PALETTE.gold;
    if (isHorizontalPassage) {
      ctx.fillRect(x + 4, y + 2, 4, 4);
      ctx.fillRect(x + 4, y + size - 6, 4, 4);
    } else {
      ctx.fillRect(x + 2, y + 4, 4, 4);
      ctx.fillRect(x + size - 6, y + 4, 4, 4);
    }
  }

  #drawStaircaseTile(ctx, x, y, size, _col, row) {
    // Ascending stone & brass-edged steps toward upper lighthouse
    ctx.fillStyle = PALETTE.deepBlueDark;
    ctx.fillRect(x, y, size, size);

    const stepCount = 4;
    const stepH = size / stepCount;
    for (let i = 0; i < stepCount; i += 1) {
      const sy = y + i * stepH;
      ctx.fillStyle = i % 2 === 0 ? PALETTE.deepBlueMid : PALETTE.deepBlue;
      ctx.fillRect(x + 2, sy + 1, size - 4, stepH - 2);
      // Brass stair nosing highlight
      ctx.fillStyle = row === 1 ? 'rgba(245, 199, 106, 0.5)' : 'rgba(169, 186, 200, 0.3)';
      ctx.fillRect(x + 2, sy + 1, size - 4, 2);
    }

    // Side iron stringers
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(x, y, 3, size);
    ctx.fillRect(x + size - 3, y, 3, size);
  }

  #drawWallTile(ctx, tileMap, x, y, size, col, row) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(x, y, size, size);

    const tone = seededUnit(col * 23 + row * 41);
    ctx.fillStyle =
      tone > 0.65
        ? PALETTE.deepBlueMid
        : tone > 0.25
          ? PALETTE.deepBlue
          : PALETTE.deepBlueDark;
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);

    // Brick course split line
    const midY = y + Math.floor(size / 2);
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(x + 1, midY, size - 2, 2);
    ctx.fillRect(x + ((row % 2) * 14 + 12), y + 1, 2, size / 2 - 1);

    // Crisp rim highlight along edges facing walkable space
    ctx.fillStyle = 'rgba(169, 186, 200, 0.26)';
    if (!tileMap.isSolid(col, row - 1)) {
      ctx.fillRect(x, y, size, 2);
    }
    if (!tileMap.isSolid(col, row + 1)) {
      ctx.fillRect(x, y + size - 2, size, 2);
    }
    if (!tileMap.isSolid(col - 1, row)) {
      ctx.fillRect(x, y, 2, size);
    }
    if (!tileMap.isSolid(col + 1, row)) {
      ctx.fillRect(x + size - 2, y, 2, size);
    }
  }

  #drawObstacleTile(ctx, x, y, size, col, row) {
    // Contact shadow
    ctx.fillStyle = 'rgba(7, 17, 31, 0.6)';
    ctx.fillRect(x + 2, y + 4, size - 2, size - 2);

    // Choose prop appearance deterministically by chamber region
    const isCentralPillar = col >= 12 && col <= 19 && row >= 6 && row <= 11;
    const isBlockedRubble = row === 14;

    if (isCentralPillar) {
      // Heavy riveted lighthouse stone/iron pillar
      ctx.fillStyle = PALETTE.shadow;
      ctx.fillRect(x + 3, y + 3, size - 6, size - 6);
      ctx.fillStyle = PALETTE.deepBlueMid;
      ctx.fillRect(x + 5, y + 5, size - 10, size - 10);
      ctx.fillStyle = PALETTE.fog;
      ctx.fillRect(x + 5, y + 5, size - 10, 2);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(x + 8, y + 8, 3, 3);
      ctx.fillRect(x + size - 11, y + 8, 3, 3);
    } else if (isBlockedRubble) {
      // Collapsed masonry rubble sealing South Vault
      ctx.fillStyle = PALETTE.shadow;
      ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
      ctx.fillStyle = PALETTE.deepBlueDark;
      ctx.fillRect(x + 4, y + 6, 16, 14);
      ctx.fillRect(x + 18, y + 14, 18, 20);
      ctx.fillStyle = PALETTE.deepBlue;
      ctx.fillRect(x + 10, y + 18, 16, 14);
      ctx.fillStyle = PALETTE.warningRed;
      ctx.fillRect(x + size / 2 - 2, y + 4, 4, 4);
    } else {
      // Supply crate / iron cabinet
      ctx.fillStyle = PALETTE.shadow;
      ctx.fillRect(x + 4, y + 4, size - 8, size - 8);
      ctx.fillStyle = PALETTE.deepBlue;
      ctx.fillRect(x + 6, y + 6, size - 12, size - 12);

      // Diagonal wooden/iron brace
      ctx.strokeStyle = 'rgba(169, 186, 200, 0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 8);
      ctx.lineTo(x + size - 8, y + size - 8);
      ctx.stroke();

      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(x + 7, y + 7, 2, 2);
      ctx.fillRect(x + size - 9, y + 7, 2, 2);
    }
  }

  #drawStaticDecorations(ctx, tileMap) {
    const size = tileMap.tileSize;
    for (const item of this.map.decorations) {
      const x = tileMap.originX + item.col * size;
      const y = tileMap.originY + item.row * size;
      const w = item.widthTiles * size;
      const h = item.heightTiles * size;

      if (item.kind === 'sea_lock_door') {
        ctx.fillStyle = PALETTE.shadow;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = PALETTE.deepBlueMid;
        ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(x + w - 10, y + h / 2 - 4, 4, 8);
      } else if (item.kind === 'storm_window') {
        ctx.fillStyle = PALETTE.shadow;
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
        ctx.fillStyle = '#091A2E';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = PALETTE.fog;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, h);
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w / 2, y + h);
        ctx.stroke();
      } else if (item.kind === 'study_desk') {
        ctx.fillStyle = PALETTE.shadow;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#18344E';
        ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
        ctx.fillStyle = PALETTE.fog;
        ctx.fillRect(x + 12, y + 6, 16, 10); // Keeper's chart paper
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(x + w - 18, y + 6, 6, 6); // Brass inkwell/lamp
      } else if (item.kind === 'pipe_run') {
        ctx.fillStyle = PALETTE.shadow;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = PALETTE.deepBlueMid;
        ctx.fillRect(x, y + 2, w, h - 4);
        ctx.fillStyle = PALETTE.gold;
        for (let px = x + 16; px < x + w - 10; px += 48) {
          ctx.fillRect(px, y, 5, h);
        }
      } else if (item.kind === 'gauge_panel') {
        ctx.fillStyle = PALETTE.deepBlue;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(169, 186, 200, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
      } else if (item.kind === 'blocked_grate') {
        ctx.strokeStyle = PALETTE.fog;
        ctx.lineWidth = 2;
        for (let gx = x + 8; gx < x + w; gx += 12) {
          ctx.beginPath();
          ctx.moveTo(gx, y);
          ctx.lineTo(gx, y + h);
          ctx.stroke();
        }
      } else if (item.kind === 'stair_sign') {
        ctx.fillStyle = PALETTE.shadow;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = 'bold 10px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('UPPER DECK ^', x + w / 2, y + h / 2);
      }
    }
  }

  #drawAnimatedWindowDetails(ctx) {
    if (!this.map) {
      return;
    }

    const { tileMap } = this.map;
    const size = tileMap.tileSize;
    const shimmer = 0.08 + 0.05 * Math.sin(this.elapsed * 1.4);

    for (const item of this.map.decorations) {
      if (item.kind !== 'storm_window') {
        continue;
      }
      const x = tileMap.originX + item.col * size;
      const y = tileMap.originY + item.row * size;
      const w = item.widthTiles * size;
      const h = item.heightTiles * size;

      ctx.fillStyle = `rgba(169, 186, 200, ${shimmer.toFixed(3)})`;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    }
  }

  #drawAmbientLights(ctx, gameState) {
    if (!this.map) {
      return;
    }

    const { tileMap } = this.map;
    const size = tileMap.tileSize;
    const isPlaying =
      gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'VICTORY';
    const intensity = isPlaying ? 1 : 0.6;
    const flicker = 0.93 + 0.07 * Math.sin(this.elapsed * 4.8);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (const light of this.map.lights) {
      const lx = tileMap.originX + light.col * size;
      const ly = tileMap.originY + light.row * size;
      const radius = light.radius * intensity;

      const rgb =
        light.color === 'cyan'
          ? '54, 214, 231'
          : light.color === 'red'
            ? '224, 82, 82'
            : '245, 199, 106';

      const alpha = (light.color === 'gold' ? 0.22 : 0.16) * intensity * flicker;
      const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, radius);
      grad.addColorStop(0, `rgba(${rgb}, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, radius, 0, Math.PI * 2);
      ctx.fill();

      // Core lamp bulb dot
      ctx.fillStyle = `rgba(${rgb}, 0.85)`;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  #drawForegroundLintels(ctx) {
    if (!this.map) {
      return;
    }

    const { tileMap } = this.map;
    const size = tileMap.tileSize;

    for (const lintel of this.map.foregroundLintels) {
      const x = tileMap.originX + lintel.col * size;
      const y = tileMap.originY + lintel.row * size;
      const w = (lintel.widthTiles ?? 2) * size;

      ctx.fillStyle = 'rgba(16, 42, 67, 0.94)';
      ctx.fillRect(x, y, w, lintel.heightPx);
      ctx.fillStyle = 'rgba(245, 199, 106, 0.24)';
      ctx.fillRect(x, y + lintel.heightPx - 2, w, 2);
    }
  }

  #drawAtmosphericMotes(ctx) {
    for (const mote of this.motes) {
      const twinkle = 0.6 + 0.4 * Math.sin(this.elapsed * 1.5 + mote.phase);
      ctx.fillStyle = `rgba(169, 186, 200, ${(mote.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  #drawFrameVignette(ctx) {
    if (!this.vignetteCache && typeof document !== 'undefined') {
      const offscreen = document.createElement('canvas');
      offscreen.width = LOGICAL_WIDTH;
      offscreen.height = LOGICAL_HEIGHT;
      const octx = offscreen.getContext('2d');
      if (octx) {
        const vignette = octx.createRadialGradient(
          LOGICAL_WIDTH * 0.5,
          LOGICAL_HEIGHT * 0.5,
          LOGICAL_WIDTH * 0.28,
          LOGICAL_WIDTH * 0.5,
          LOGICAL_HEIGHT * 0.5,
          LOGICAL_WIDTH * 0.68
        );
        vignette.addColorStop(0, 'rgba(7, 17, 31, 0)');
        vignette.addColorStop(1, 'rgba(7, 17, 31, 0.52)');
        octx.fillStyle = vignette;
        octx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        this.vignetteCache = offscreen;
      }
    }

    if (this.vignetteCache) {
      ctx.drawImage(this.vignetteCache, 0, 0);
    }
  }
}
