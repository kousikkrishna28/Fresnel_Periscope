/**
 * Entity Renderer for Doors and Exit Zones
 *
 * Keeps Canvas 2D drawing strictly decoupled from Door and ExitZone logic.
 * Uses the Visual Asset Guide palette (#07111F, #102A43, #36D6E7, #F5C76A, #15131D, #A9BAC8, #E05252).
 */

import { LOGICAL_WIDTH } from '../core/viewport.js';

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

function drawBulkheadLeaf(ctx, x, y, w, h, highlighted) {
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
