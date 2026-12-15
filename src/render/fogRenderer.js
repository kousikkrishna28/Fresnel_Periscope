/**
 * Sea-Fog Band Renderer
 *
 * Renders moving translucent sea-fog refraction strata using the established
 * fog-gray (#A9BAC8), deep navy (#102A43 / #07111F), and cyan (#36D6E7) palette.
 * Caches tileable mist textures offscreen once to avoid per-frame allocations.
 */

const TILE_W = 256;
const TILE_H = 128;

let cachedMistBase = null;
let cachedMistWisp = null;

function buildMistTile(wispVariant) {
  if (typeof document === 'undefined') {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = TILE_W;
  canvas.height = TILE_H;
  const tctx = canvas.getContext('2d');
  if (!tctx) {
    return null;
  }

  const puffs = wispVariant
    ? [
        { x: 28, y: 36, rx: 52, ry: 20, alpha: 0.24, color: '169, 186, 200' },
        { x: 118, y: 74, rx: 64, ry: 24, alpha: 0.2, color: '169, 186, 200' },
        { x: 196, y: 42, rx: 54, ry: 18, alpha: 0.22, color: '54, 214, 231' },
        { x: 238, y: 92, rx: 46, ry: 20, alpha: 0.18, color: '169, 186, 200' },
      ]
    : [
        { x: 40, y: 64, rx: 74, ry: 32, alpha: 0.3, color: '169, 186, 200' },
        { x: 120, y: 46, rx: 68, ry: 28, alpha: 0.26, color: '16, 42, 67' },
        { x: 175, y: 82, rx: 78, ry: 30, alpha: 0.28, color: '169, 186, 200' },
        { x: 224, y: 54, rx: 62, ry: 26, alpha: 0.22, color: '16, 42, 67' },
      ];

  for (const puff of puffs) {
    for (let wrap = -TILE_W; wrap <= TILE_W; wrap += TILE_W) {
      const cx = puff.x + wrap;
      const grad = tctx.createRadialGradient(cx, puff.y, 4, cx, puff.y, puff.rx);
      grad.addColorStop(0, `rgba(${puff.color}, ${puff.alpha})`);
      grad.addColorStop(0.55, `rgba(${puff.color}, ${(puff.alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${puff.color}, 0)`);

      tctx.save();
      tctx.translate(cx, puff.y);
      tctx.scale(1, puff.ry / puff.rx);
      tctx.translate(-cx, -puff.y);
      tctx.fillStyle = grad;
      tctx.beginPath();
      tctx.arc(cx, puff.y, puff.rx, 0, Math.PI * 2);
      tctx.fill();
      tctx.restore();
    }
  }

  return canvas;
}

function getMistLayers() {
  if (!cachedMistBase) {
    cachedMistBase = buildMistTile(false);
  }
  if (!cachedMistWisp) {
    cachedMistWisp = buildMistTile(true);
  }
  return { base: cachedMistBase, wisp: cachedMistWisp };
}

function drawTiledLayer(ctx, tile, x, y, width, height, scrollOffset) {
  if (!tile) {
    return;
  }
  const offset = ((scrollOffset % TILE_W) + TILE_W) % TILE_W;
  for (let drawX = x - offset; drawX < x + width; drawX += TILE_W) {
    ctx.drawImage(tile, 0, 0, TILE_W, TILE_H, drawX, y, TILE_W, height);
  }
}

/**
 * Render all active sea-fog refraction bands cleanly beneath beams and entities.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../systems/seaFogSystem.js').SeaFogSystem | null} seaFogSystem
 * @param {number} elapsed
 */
export function renderSeaFog(ctx, seaFogSystem, elapsed) {
  if (!seaFogSystem || !seaFogSystem.enabled || !Array.isArray(seaFogSystem.bands)) {
    return;
  }

  const layers = getMistLayers();

  for (let i = 0; i < seaFogSystem.bands.length; i += 1) {
    const band = seaFogSystem.bands[i];
    if (!band || !band.active) {
      continue;
    }

    const { x, y, width, height, opacity } = band;

    ctx.save();

    // Softly rounded clipping volume matching optical fog bounds
    const radius = Math.min(10, width * 0.15, height * 0.25);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.clip();

    // Deep coastal haze tint
    ctx.fillStyle = `rgba(16, 42, 67, ${(opacity * 0.42).toFixed(3)})`;
    ctx.fillRect(x, y, width, height);

    ctx.fillStyle = `rgba(169, 186, 200, ${(opacity * 0.34).toFixed(3)})`;
    ctx.fillRect(x, y, width, height);

    // Dual-layer drifting sea-fog strata
    ctx.globalAlpha = Math.min(0.85, opacity * 1.45);
    drawTiledLayer(ctx, layers.base, x, y, width, height, elapsed * 18 + i * 73);

    ctx.globalAlpha = Math.min(0.75, opacity * 1.15);
    drawTiledLayer(ctx, layers.wisp, x, y, width, height, -elapsed * 13 + i * 41);

    // Horizontal stratified mist ribbons inside the band
    ctx.globalAlpha = Math.min(0.45, opacity * 0.8);
    ctx.fillStyle = '#A9BAC8';
    const bandShift = Math.sin(elapsed * 1.4 + i * 1.7) * 6;
    ctx.fillRect(x, y + height * 0.28 + bandShift * 0.3, width, 2);
    ctx.fillRect(x, y + height * 0.68 - bandShift * 0.3, width, 1.5);

    ctx.restore();

    // Subtle refraction perimeter & directional deflection indicator
    ctx.save();
    ctx.strokeStyle = `rgba(169, 186, 200, ${(opacity * 0.72).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
    ctx.setLineDash([]);

    if (Math.abs(band.refractionStrength) > 0.1) {
      const sign = band.refractionStrength >= 0 ? 1 : -1;
      const badgeX = x + 12;
      const badgeY = y + 12;
      ctx.strokeStyle = 'rgba(54, 214, 231, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(badgeX - 4, badgeY - sign * 3);
      ctx.lineTo(badgeX, badgeY);
      ctx.lineTo(badgeX - 4, badgeY + sign * 3);
      ctx.moveTo(badgeX + 1, badgeY - sign * 3);
      ctx.lineTo(badgeX + 5, badgeY);
      ctx.lineTo(badgeX + 1, badgeY + sign * 3);
      ctx.stroke();
    }

    ctx.restore();
  }
}
