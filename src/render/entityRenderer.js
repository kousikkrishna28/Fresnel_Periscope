/**
 * Entity Renderer for Doors and Exit Zones
 *
 * Keeps Canvas 2D drawing strictly decoupled from Door and ExitZone logic.
 * Uses the Visual Asset Guide palette (#07111F, #102A43, #36D6E7, #F5C76A, #15131D, #A9BAC8, #E05252).
 */

import { LOGICAL_WIDTH } from '../core/viewport.js';
import { SENTRY_STATES } from '../entities/sentry.js';

const PALETTE = Object.freeze({
  bg: '#07111F',
  deepBlue: '#102A43',
  deepBlueLight: '#183C5E',
  cyan: '#36D6E7',
  gold: '#F5C76A',
  shadow: '#15131D',
  fog: '#A9BAC8',
  red: '#E05252',
});

/**
 * Render all ExitZones with clear active vs. locked visual indicators.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../entities/exit.js').ExitZone[]} exits
 * @param {number} elapsed
 */
export function renderExits(ctx, exits, elapsed) {
  const pulse = 0.65 + 0.35 * Math.sin(elapsed * 3.4);

  for (const exit of exits) {
    const { x, y, width, height, active } = exit;
    const accent = active ? PALETTE.gold : PALETTE.red;
    const glowRgb = active ? '245, 199, 106' : '224, 82, 82';

    ctx.save();

    // Subtle zone fill
    ctx.fillStyle = active
      ? `rgba(${glowRgb}, ${(0.12 + pulse * 0.08).toFixed(3)})`
      : 'rgba(21, 19, 29, 0.55)';
    ctx.fillRect(x, y, width, height);

    // Dashed perimeter & bright corner brackets
    ctx.strokeStyle = active
      ? `rgba(54, 214, 231, ${(0.45 + pulse * 0.35).toFixed(3)})`
      : 'rgba(224, 82, 82, 0.48)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x + 2, y + 2, width - 4, height - 4);
    ctx.setLineDash([]);

    // Corner brackets
    const b = 10;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(x, y + b);
    ctx.lineTo(x, y);
    ctx.lineTo(x + b, y);
    // Top-right
    ctx.moveTo(x + width - b, y);
    ctx.lineTo(x + width, y);
    ctx.lineTo(x + width, y + b);
    // Bottom-left
    ctx.moveTo(x, y + height - b);
    ctx.lineTo(x, y + height);
    ctx.lineTo(x + b, y + height);
    // Bottom-right
    ctx.moveTo(x + width - b, y + height);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x + width, y + height - b);
    ctx.stroke();

    // Exit status badge pill
    const badgeText = active ? 'EXIT ACTIVE' : 'EXIT LOCKED';
    const badgeW = 92;
    const badgeH = 18;
    const bx = Math.min(Math.max(x + width / 2 - badgeW / 2, 12), LOGICAL_WIDTH - badgeW - 12);
    const by = y + height + 6;

    ctx.fillStyle = 'rgba(7, 17, 31, 0.88)';
    ctx.fillRect(bx, by, badgeW, badgeH);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, badgeW - 1, badgeH - 1);

    ctx.fillStyle = accent;
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + badgeW / 2, by + badgeH / 2 + 0.5);

    ctx.restore();
  }
}

/**
 * Render all interactive Doors and an optional nearby interaction prompt.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../entities/door.js').Door[]} doors
 * @param {string | null} nearbyDoorId
 * @param {boolean} showPrompts
 * @param {boolean} [blockedByPlayer]
 */
export function renderDoors(ctx, doors, nearbyDoorId, showPrompts, blockedByPlayer = false) {
  for (const door of doors) {
    const { x, y, width, height, openProgress, orientation, isOpen, locked } = door;
    const isNearby = door.id === nearbyDoorId;

    ctx.save();

    // Doorway recess shadow & frame track
    ctx.fillStyle = 'rgba(7, 17, 31, 0.45)';
    ctx.fillRect(x, y, width, height);

    const statusColor = locked
      ? PALETTE.red
      : isOpen
        ? PALETTE.cyan
        : PALETTE.gold;

    // Retractable armored bulkhead panels (split-slide from center)
    const closedFactor = 1 - openProgress;
    if (closedFactor > 0.02) {
      if (orientation === 'vertical') {
        const panelH = (height / 2) * closedFactor;
        const insetX = x + 5;
        const panelW = width - 10;

        // Top & bottom sliding bulkhead leaves
        drawBulkheadLeaf(ctx, insetX, y, panelW, panelH, isNearby);
        drawBulkheadLeaf(ctx, insetX, y + height - panelH, panelW, panelH, isNearby);
      } else {
        const panelW = (width / 2) * closedFactor;
        const insetY = y + 5;
        const panelH = height - 10;

        // Left & right sliding bulkhead leaves
        drawBulkheadLeaf(ctx, x, insetY, panelW, panelH, isNearby);
        drawBulkheadLeaf(ctx, x + width - panelW, insetY, panelW, panelH, isNearby);
      }
    } else {
      // Clear open doorway frame glow
      ctx.strokeStyle = 'rgba(54, 214, 231, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 3, y + 3, width - 6, height - 6);
    }

    // Jamb status indicator lamp
    const lampX = orientation === 'vertical' ? x + width / 2 : x + 7;
    const lampY = orientation === 'vertical' ? y + 7 : y + height / 2;
    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(lampX, lampY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Nearby interaction prompt
    if (isNearby && showPrompts) {
      let promptText = isOpen ? '[E] CLOSE' : '[E] OPEN';
      if (locked) {
        promptText = 'LOCKED';
      } else if (isOpen && blockedByPlayer) {
        promptText = 'STEP CLEAR';
      }

      const pillW = Math.max(84, promptText.length * 8 + 18);
      const pillH = 22;
      const px = Math.min(Math.max(x + width / 2 - pillW / 2, 12), LOGICAL_WIDTH - pillW - 12);
      const py = Math.max(12, y - pillH - 8);

      ctx.fillStyle = 'rgba(7, 17, 31, 0.92)';
      ctx.fillRect(px, py, pillW, pillH);
      ctx.strokeStyle = locked ? PALETTE.red : PALETTE.gold;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 0.5, py + 0.5, pillW - 1, pillH - 1);

      ctx.fillStyle = locked ? PALETTE.red : PALETTE.gold;
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(promptText, px + pillW / 2, py + pillH / 2 + 0.5);
    }

    ctx.restore();
  }
}

/**
 * Render all Beacon Receivers with directional intake apertures and active glow states.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../entities/beaconReceiver.js').BeaconReceiver[]} receivers
 */
export function renderReceivers(ctx, receivers) {
  for (const receiver of receivers) {
    const { x, y, width, height, requiredDirection, permanent, active, pulseTime } = receiver;
    const pulse = 0.72 + 0.28 * Math.sin(pulseTime * 4.5);
    const halfW = width / 2;
    const halfH = height / 2;
    const activeColor = permanent ? PALETTE.cyan : PALETTE.gold;
    const activeRgb = permanent ? '54, 214, 231' : '245, 199, 106';

    ctx.save();
    ctx.translate(x, y);

    if (active) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, width * 0.95);
      glow.addColorStop(0, `rgba(${activeRgb}, ${(0.55 * pulse).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(7, 17, 31, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, width * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(-halfW, -halfH, width, height);
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.fillRect(-halfW + 2, -halfH + 2, width - 4, height - 4);
    ctx.strokeStyle = active ? activeColor : PALETTE.fog;
    ctx.lineWidth = active ? 1.8 : 1.2;
    ctx.strokeRect(-halfW + 1.5, -halfH + 1.5, width - 3, height - 3);

    if (requiredDirection !== null) {
      const intakeAngle = ((requiredDirection + 180) * Math.PI) / 180;
      ctx.save();
      ctx.rotate(intakeAngle);

      ctx.fillStyle = active ? activeColor : PALETTE.fog;
      ctx.beginPath();
      ctx.moveTo(halfW - 2, -8);
      ctx.lineTo(halfW + 3, -11);
      ctx.lineTo(halfW + 3, 11);
      ctx.lineTo(halfW - 2, 8);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = active ? '#FFFFFF' : PALETTE.gold;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(halfW + 7, -4);
      ctx.lineTo(halfW + 2, 0);
      ctx.lineTo(halfW + 7, 4);
      ctx.stroke();

      ctx.restore();
    }

    ctx.fillStyle = active ? activeColor : '#07111F';
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(halfW, halfH) * 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = active ? '#FFF5D6' : 'rgba(169, 186, 200, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (active) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();

      // Rotating harmonic aperture reticle while active
      ctx.strokeStyle = `rgba(${activeRgb}, 0.72)`;
      ctx.lineWidth = 1.3;
      const rot = pulseTime * 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(halfW, halfH) * 0.68, rot, rot + Math.PI * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(halfW, halfH) * 0.68, rot + Math.PI, rot + Math.PI * 1.65);
      ctx.stroke();
    }

    // Compact receiver state label below housing
    const tagText = active ? 'ACTIVE' : 'UNLIT';
    ctx.fillStyle = 'rgba(7, 17, 31, 0.84)';
    ctx.fillRect(-21, halfH + 4, 42, 13);
    ctx.strokeStyle = active ? activeColor : 'rgba(169, 186, 200, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-20.5, halfH + 4.5, 41, 12);
    ctx.fillStyle = active ? activeColor : PALETTE.fog;
    ctx.font = 'bold 8.5px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, 0, halfH + 11);

    ctx.restore();
  }
}

/**
 * Render patrolling Sentries, wall-clipped detection cones, facing lanterns,
 * and subtle overhead behavior state indicators.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../entities/sentry.js').Sentry[]} sentries
 */
export function renderSentries(ctx, sentries) {
  for (const sentry of sentries) {
    const {
      x,
      y,
      state,
      facingAngle,
      facingSign,
      walkPhase,
      animTime,
      detectionRange,
      coneRays,
      vx,
      vy,
    } = sentry;

    const isMoving = Math.hypot(vx, vy) > 1;
    const pulse = 0.65 + 0.35 * Math.sin(animTime * 6.5);

    let stateColor = PALETTE.cyan;
    let coneRgb = '54, 214, 231';
    let coneAlpha = 0.14;
    if (state === SENTRY_STATES.ALERT) {
      stateColor = PALETTE.red;
      coneRgb = '224, 82, 82';
      coneAlpha = 0.22 + pulse * 0.08;
    } else if (state === SENTRY_STATES.SEARCH) {
      stateColor = PALETTE.gold;
      coneRgb = '245, 199, 106';
      coneAlpha = 0.18;
    } else if (state === SENTRY_STATES.RETURN_TO_PATROL) {
      stateColor = PALETTE.fog;
      coneRgb = '169, 186, 200';
      coneAlpha = 0.11;
    }

    ctx.save();

    // 1. Wall-clipped Detection Cone
    if (Array.isArray(coneRays) && coneRays.length >= 2) {
      ctx.save();
      const coneGrad = ctx.createRadialGradient(x, y, 8, x, y, detectionRange);
      coneGrad.addColorStop(0, `rgba(${coneRgb}, ${(coneAlpha + 0.1).toFixed(3)})`);
      coneGrad.addColorStop(0.75, `rgba(${coneRgb}, ${coneAlpha.toFixed(3)})`);
      coneGrad.addColorStop(1, `rgba(${coneRgb}, 0.03)`);

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (const pt of coneRays) {
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(${coneRgb}, ${(coneAlpha + 0.22).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Sentry Body Silhouette (36x52 clockwork lighthouse watchman)
    const stride = isMoving ? Math.sin(walkPhase) * 4.5 : 0;
    const bob = isMoving ? Math.abs(Math.sin(walkPhase)) * -1.8 : Math.sin(animTime * 2) * 0.7;

    ctx.translate(Math.round(x), Math.round(y));

    // Ground contact shadow
    ctx.fillStyle = 'rgba(7, 17, 31, 0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 24, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(facingSign, 1);

    // Heavy iron boots
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(-7 - stride, 9, 6, 13);
    ctx.fillRect(1 + stride, 9, 6, 13);
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(-7 - stride, 20, 7, 2);
    ctx.fillRect(1 + stride, 20, 7, 2);

    // Armored torso & hunched diving-bell mantle
    ctx.save();
    ctx.translate(0, bob);

    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.moveTo(-12, -11);
    ctx.lineTo(11, -11);
    ctx.lineTo(13, 12);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.deepBlue;
    ctx.fillRect(-10, -9, 20, 19);
    ctx.fillStyle = PALETTE.fog;
    ctx.fillRect(-10, -10, 20, 2);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-7, -3, 3, 3);
    ctx.fillRect(4, -3, 3, 3);

    // Helmet dome
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.arc(0, -16, 9, Math.PI, 0);
    ctx.lineTo(9, -10);
    ctx.lineTo(-9, -10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.deepBlueLight;
    ctx.fillRect(-7, -19, 14, 8);
    ctx.restore();
    ctx.restore();

    // 3. Directional Headlight Eye pointing along exact facingAngle
    const eyeX = Math.cos(facingAngle) * 7;
    const eyeY = -14 + bob + Math.sin(facingAngle) * 4;
    ctx.fillStyle = stateColor;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // 4. Overhead Warning / State Badge
    if (state !== SENTRY_STATES.PATROL) {
      let badgeText = '!';
      if (state === SENTRY_STATES.SEARCH) {
        badgeText = '?';
      } else if (state === SENTRY_STATES.RETURN_TO_PATROL) {
        badgeText = 'RETURN';
      }

      const bw = badgeText.length > 2 ? 52 : 22;
      const bh = 18;
      const bx = -bw / 2;
      const by = -48;

      ctx.fillStyle = 'rgba(7, 17, 31, 0.92)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

      ctx.fillStyle = stateColor;
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, 0, by + bh / 2 + 0.5);
    }

    ctx.restore();
  }
}

/**
 * Render the 3-second delayed Shadow entity with a distinct spectral cloak
 * silhouette (navy, shadow, cyan palette), trail echoes, and proximity warning.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../entities/shadow.js').Shadow} shadow
 */
export function renderShadow(ctx, shadow) {
  if (!shadow || !shadow.enabled) {
    return;
  }

  const {
    x,
    y,
    facing,
    animState,
    isActive,
    warmupProgress,
    warningLevel,
    animTime,
    trailPoints,
  } = shadow;

  const pulse = 0.65 + 0.35 * Math.sin(animTime * 5.2);
  const bob = Math.sin(animTime * (animState === 'walk' ? 9 : 3.2)) * 1.8;

  ctx.save();

  // 1. Trailing path echo breadcrumbs (when active)
  if (isActive && Array.isArray(trailPoints)) {
    for (let i = trailPoints.length - 1; i >= 0; i -= 1) {
      const pt = trailPoints[i];
      const fade = (trailPoints.length - i) / (trailPoints.length + 1);
      ctx.fillStyle = `rgba(21, 19, 29, ${(fade * 0.42).toFixed(3)})`;
      ctx.strokeStyle = `rgba(54, 214, 231, ${(fade * 0.3).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + 18, 7 * fade + 3, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 2. Warmup materialization ring (0 -> 3.0s) or active proximity warning ring
  if (!isActive) {
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + Math.PI * 2 * warmupProgress;
    ctx.strokeStyle = 'rgba(54, 214, 231, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + 18, 16, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y + 18, 16, startAngle, endAngle);
    ctx.stroke();
  } else if (warningLevel > 0) {
    const ringRgb = warningLevel > 0.45 ? '224, 82, 82' : '54, 214, 231';
    ctx.strokeStyle = `rgba(${ringRgb}, ${(0.35 + warningLevel * 0.55 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 20, 18 + warningLevel * 6, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Distinct Spectral Cloak Silhouette (navy/shadow/cyan, no hat or coat lapels)
  const opacity = isActive ? 0.92 : 0.2 + warmupProgress * 0.45;
  ctx.globalAlpha = opacity;
  ctx.translate(Math.round(x), Math.round(y + bob));

  // Subtle navy spectral aura behind shadow
  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
  aura.addColorStop(0, 'rgba(16, 42, 67, 0.55)');
  aura.addColorStop(0.6, 'rgba(54, 214, 231, 0.14)');
  aura.addColorStop(1, 'rgba(7, 17, 31, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(facing, 1);

  // Tapered spectral shroud with jagged hem (visually distinct from player)
  const sway = animState === 'walk' ? Math.sin(animTime * 10) * 2.2 : Math.sin(animTime * 2.5) * 1;
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(9, -14);
  ctx.lineTo(12, 14);
  ctx.lineTo(6 + sway, 22);
  ctx.lineTo(0, 17);
  ctx.lineTo(-6 + sway, 22);
  ctx.lineTo(-11, 14);
  ctx.lineTo(-9, -14);
  ctx.closePath();
  ctx.fill();

  // Inner deep-navy core layer
  ctx.fillStyle = PALETTE.deepBlue;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(6, -11);
  ctx.lineTo(8, 11);
  ctx.lineTo(-7, 11);
  ctx.lineTo(-6, -11);
  ctx.closePath();
  ctx.fill();

  // Crisp cyan rim outline
  ctx.strokeStyle = warningLevel > 0.55 ? PALETTE.red : PALETTE.cyan;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(9, -14);
  ctx.lineTo(12, 14);
  ctx.moveTo(-11, 14);
  ctx.lineTo(-9, -14);
  ctx.lineTo(0, -23);
  ctx.stroke();

  // Twin pinpoint cyan eyes (non-graphic)
  ctx.fillStyle = warningLevel > 0.55 ? PALETTE.red : PALETTE.cyan;
  ctx.fillRect(1, -15, 2.5, 2.5);
  ctx.fillRect(5, -15, 2.5, 2.5);

  ctx.restore();
  ctx.restore();
}

export function drawBulkheadLeaf(ctx, x, y, w, h, highlighted) {
  if (w <= 1 || h <= 1) {
    return;
  }

  ctx.fillStyle = PALETTE.shadow;
  ctx.fillRect(x, y, w, h);

  if (w > 4 && h > 4) {
    ctx.fillStyle = highlighted ? PALETTE.deepBlueLight : PALETTE.deepBlue;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  }

  ctx.strokeStyle = highlighted ? PALETTE.gold : PALETTE.fog;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

/**
 * Render all Prism Stalk objects, orientation heads, selection highlights,
 * and nearby interaction prompts.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../entities/prism.js').Prism[]} prisms
 * @param {string | null} nearbyPrismId
 * @param {boolean} showPrompts
 * @param {Set<string> | null} [litPrismIds]
 */
export function renderPrisms(ctx, prisms, nearbyPrismId, showPrompts, litPrismIds = null) {
  for (const prism of prisms) {
    const {
      x,
      y,
      width,
      height,
      orientation,
      visualAngle,
      active,
      selected,
      isRotating,
      completionFlash,
      pulseTime,
    } = prism;
    const isNearby = prism.id === nearbyPrismId;
    const isLit = Boolean(active && litPrismIds && litPrismIds.has(prism.id));
    const pulse = 0.65 + 0.35 * Math.sin(pulseTime * 4.2);
    const renderAngle = Number.isFinite(visualAngle) ? visualAngle : orientation;

    const baseHalfW = Math.max(10, Math.round(width * 0.44));
    const headY = y;
    const baseY = y + Math.round(height * 0.4);

    ctx.save();

    // Ground contact shadow
    ctx.fillStyle = 'rgba(7, 17, 31, 0.6)';
    ctx.beginPath();
    ctx.ellipse(x, baseY + 5, baseHalfW + 3, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Selected orbital ring at pedestal base
    if (selected) {
      ctx.strokeStyle = `rgba(54, 214, 231, ${(0.55 + pulse * 0.4).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, baseY + 4, baseHalfW + 8, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(245, 199, 106, ${(0.45 + pulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, baseY + 4, baseHalfW + 12, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isNearby && active) {
      // Subtle proximity indicator ring
      ctx.strokeStyle = 'rgba(245, 199, 106, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, baseY + 4, baseHalfW + 6, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Stepped iron & brass pedestal base
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(x - baseHalfW, baseY - 4, baseHalfW * 2, 10);
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.fillRect(x - baseHalfW + 2, baseY - 3, baseHalfW * 2 - 4, 7);
    ctx.fillStyle = selected ? PALETTE.cyan : PALETTE.fog;
    ctx.fillRect(x - baseHalfW + 1, baseY - 4, baseHalfW * 2 - 2, 1.5);

    // Pedestal brass rivets
    ctx.fillStyle = active ? PALETTE.gold : PALETTE.fog;
    ctx.fillRect(x - baseHalfW + 3, baseY, 2, 2);
    ctx.fillRect(x + baseHalfW - 5, baseY, 2, 2);

    // Supporting optical stalk column
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(x - 4, headY + 4, 8, baseY - headY - 7);
    ctx.fillStyle = PALETTE.deepBlueLight;
    ctx.fillRect(x - 2, headY + 4, 4, baseY - headY - 7);

    // Brass stalk mounting collar
    ctx.fillStyle = active ? PALETTE.gold : PALETTE.fog;
    ctx.fillRect(x - 6, headY + 6, 12, 3);

    // Subtle radial glow behind active, illuminated, or selected prism head
    if (active) {
      const glowRadius = selected ? 26 : isLit ? 23 : 18;
      const glowAlpha = selected ? 0.32 * pulse + 0.14 : isLit ? 0.28 * pulse + 0.12 : 0.16;
      const headGlow = ctx.createRadialGradient(x, headY, 2, x, headY, glowRadius);
      headGlow.addColorStop(
        0,
        selected
          ? `rgba(54, 214, 231, ${glowAlpha.toFixed(3)})`
          : `rgba(245, 199, 106, ${glowAlpha.toFixed(3)})`
      );
      headGlow.addColorStop(1, 'rgba(7, 17, 31, 0)');
      ctx.fillStyle = headGlow;
      ctx.beginPath();
      ctx.arc(x, headY, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isLit && !selected) {
      ctx.strokeStyle = `rgba(245, 199, 106, ${(0.45 + pulse * 0.3).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, baseY + 4, baseHalfW + 5, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Expanding visual confirmation ring when a 90° rotation completes
    if (completionFlash > 0) {
      const expand = (1 - completionFlash) * 16;
      ctx.strokeStyle = `rgba(245, 199, 106, ${(completionFlash * 0.85).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, headY, 14 + expand, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rotated Prism Head & Orientation Indicator (smoothly animated via visualAngle)
    ctx.save();
    ctx.translate(x, headY);
    ctx.rotate((renderAngle * Math.PI) / 180);

    // Outer optical housing diamond/wedge pointing along orientation (+X in local frame)
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(13, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();

    // Inner prism glass facet
    ctx.fillStyle = !active
      ? PALETTE.deepBlue
      : selected
        ? PALETTE.cyan
        : '#236B8E';
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.lineTo(10, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();

    // Facet outline highlight
    ctx.strokeStyle = !active ? PALETTE.fog : selected ? '#BFF6FF' : PALETTE.cyan;
    ctx.lineWidth = selected ? 1.8 : 1.2;
    ctx.stroke();

    // Gold brass spine & directional pointer tip indicating orientation clearly
    ctx.fillStyle = active ? PALETTE.gold : PALETTE.fog;
    ctx.fillRect(-9, -7, 3, 14);
    ctx.beginPath();
    ctx.moveTo(8, -3.5);
    ctx.lineTo(15, 0);
    ctx.lineTo(8, 3.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Floating nearby interaction prompt & rotation completion feedback
    if (isNearby && showPrompts) {
      let promptText = selected
        ? `[E] ROTATE (${orientation}°)`
        : `[E] SELECT (${orientation}°)`;
      let borderColor = selected ? PALETTE.cyan : PALETTE.gold;

      if (!active) {
        promptText = `INACTIVE (${orientation}°)`;
        borderColor = PALETTE.fog;
      } else if (isRotating) {
        promptText = `ROTATING → ${orientation}°`;
      } else if (completionFlash > 0.35) {
        promptText = `SET ${orientation}°`;
        borderColor = PALETTE.gold;
      }

      const pillW = Math.max(108, promptText.length * 7.4 + 16);
      const pillH = 21;
      const px = Math.min(Math.max(x - pillW / 2, 12), LOGICAL_WIDTH - pillW - 12);
      const py = Math.max(12, headY - 34);

      ctx.fillStyle = 'rgba(7, 17, 31, 0.92)';
      ctx.fillRect(px, py, pillW, pillH);
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(px + 0.5, py + 0.5, pillW - 1, pillH - 1);

      ctx.fillStyle = borderColor;
      ctx.font = 'bold 10.5px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(promptText, px + pillW / 2, py + pillH / 2 + 0.5);
    }

    ctx.restore();
  }
}
