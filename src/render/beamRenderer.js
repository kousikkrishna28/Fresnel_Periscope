/**
 * Optical Light-Beam & Emitter Renderer
 *
 * Renders lighthouse Fresnel emitters and cached beam segments using the
 * established gold (#F5C76A) and cyan (#36D6E7) coastal palette, with subtle
 * directional pulse indicators and reflection/impact flares.
 * Kept strictly separate from beam raycasting logic.
 */

const BEAM_COLORS = Object.freeze({
  gold: {
    outer: 'rgba(245, 199, 106, 0.22)',
    mid: 'rgba(245, 199, 106, 0.72)',
    core: 'rgba(255, 246, 214, 0.94)',
    flare: 'rgba(245, 199, 106, 0.85)',
  },
  cyan: {
    outer: 'rgba(54, 214, 231, 0.22)',
    mid: 'rgba(54, 214, 231, 0.72)',
    core: 'rgba(220, 252, 255, 0.94)',
    flare: 'rgba(54, 214, 231, 0.85)',
  },
});

/**
 * Render lighthouse beam emitter housings.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../systems/lightBeamSystem.js').LightSource[]} sources
 * @param {number} elapsed
 */
export function renderLightSources(ctx, sources, elapsed) {
  const pulse = 0.75 + 0.25 * Math.sin(elapsed * 3.8);

  for (const source of sources) {
    const dir = source.getDirectionVector();
    const angle = Math.atan2(dir.y, dir.x);
    const palette = BEAM_COLORS[source.color] ?? BEAM_COLORS.gold;

    ctx.save();
    ctx.translate(source.x, source.y);
    ctx.rotate(angle);

    // Heavy iron & brass Fresnel emitter housing
    ctx.fillStyle = '#15131D';
    ctx.fillRect(-10, -12, 18, 24);
    ctx.fillStyle = '#102A43';
    ctx.fillRect(-8, -10, 14, 20);
    ctx.strokeStyle = source.active ? '#F5C76A' : '#A9BAC8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-8, -10, 14, 20);

    // Emitter aperture lens
    ctx.fillStyle = source.active ? palette.core : '#102A43';
    ctx.fillRect(5, -6, 4, 12);

    if (source.active) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const glow = ctx.createRadialGradient(7, 0, 1, 7, 0, 20);
      glow.addColorStop(0, `rgba(245, 199, 106, ${(0.55 * pulse).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(7, 17, 31, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(7, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}

/**
 * Render calculated beam segments, directional flow pulses, and endpoint flares.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<object>} segments
 * @param {number} elapsed
 */
export function renderLightBeams(ctx, segments, elapsed) {
  if (!Array.isArray(segments) || segments.length === 0) {
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  const beamBreath = 0.88 + 0.12 * Math.sin(elapsed * 4.6);

  for (const seg of segments) {
    const palette = BEAM_COLORS[seg.color] ?? BEAM_COLORS.gold;
    const width = seg.width ?? 6;

    // 1. Subtle wide atmospheric glow (with cyan-mist dispersion shimmer when refracted)
    if (seg.refracted) {
      ctx.strokeStyle = 'rgba(54, 214, 231, 0.28)';
      ctx.lineWidth = width * (3.2 + 0.4 * beamBreath);
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }

    ctx.strokeStyle = palette.outer;
    ctx.lineWidth = width * (2.6 + 0.35 * beamBreath);
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    // 2. Main optical beam body
    ctx.strokeStyle = palette.mid;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    // 3. Hot inner filament core
    ctx.strokeStyle = palette.core;
    ctx.lineWidth = Math.max(1.8, width * 0.36);
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    // 4. Directional photon chevrons traveling along (dx, dy)
    const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
    if (len > 36) {
      const spacing = 56;
      const offset = (elapsed * 95) % spacing;
      const angle = Math.atan2(seg.dy, seg.dx);

      ctx.strokeStyle = 'rgba(255, 250, 232, 0.72)';
      ctx.lineWidth = 1.4;
      for (let d = offset + 18; d < len - 14; d += spacing) {
        const px = seg.x1 + seg.dx * d;
        const py = seg.y1 + seg.dy * d;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(-4, -3.5);
        ctx.lineTo(2, 0);
        ctx.lineTo(-4, 3.5);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Endpoint flare (soft diffraction node at fog interface; brighter flare on wall/prism)
    if (seg.endType === 'fog') {
      const fogRadius = 7;
      const fogGrad = ctx.createRadialGradient(seg.x2, seg.y2, 1, seg.x2, seg.y2, fogRadius);
      fogGrad.addColorStop(0, 'rgba(169, 186, 200, 0.65)');
      fogGrad.addColorStop(0.55, 'rgba(54, 214, 231, 0.35)');
      fogGrad.addColorStop(1, 'rgba(7, 17, 31, 0)');

      ctx.fillStyle = fogGrad;
      ctx.beginPath();
      ctx.arc(seg.x2, seg.y2, fogRadius, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    const flareRadius = seg.endType === 'prism' ? 14 : 11;
    const flareGrad = ctx.createRadialGradient(seg.x2, seg.y2, 1, seg.x2, seg.y2, flareRadius);
    flareGrad.addColorStop(0, palette.core);
    flareGrad.addColorStop(0.45, palette.flare);
    flareGrad.addColorStop(1, 'rgba(7, 17, 31, 0)');

    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.arc(seg.x2, seg.y2, flareRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
