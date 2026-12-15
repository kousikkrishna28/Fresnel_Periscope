/**
 * Temporary Canvas 2D Player Renderer
 *
 * Draws the marine surveyor silhouette strictly from Player state,
 * using the Visual Asset Guide palette (#07111F, #102A43, #15131D, #A9BAC8, #F5C76A).
 */

import { PLAYER_ANIM_STATES } from '../entities/player.js';

const PLAYER_PALETTE = Object.freeze({
  outline: '#07111F',
  coat: '#102A43',
  coatLight: '#193D5E',
  shadow: '#15131D',
  rim: '#A9BAC8',
  brass: '#F5C76A',
});

/**
 * Render the player character centered at (player.x, player.y).
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../entities/player.js').Player} player
 */
export function renderPlayer(ctx, player) {
  const isWalking = player.animState === PLAYER_ANIM_STATES.WALK;
  const phase = player.walkPhase;

  const breathOffset = isWalking ? 0 : Math.sin(player.animTime * 2.8) * 1.1;
  const strideBob = isWalking ? Math.abs(Math.sin(phase)) * -2.2 : 0;
  const bodyYOffset = breathOffset + strideBob;

  const legSwing = isWalking ? Math.sin(phase) * 6.5 : 0;
  const backLegLift = isWalking ? Math.max(0, Math.cos(phase)) * 2.5 : 0;
  const frontLegLift = isWalking ? Math.max(0, -Math.cos(phase)) * 2.5 : 0;
  const armSwing = isWalking ? -Math.sin(phase) * 5.5 : 0;
  const forwardLean = isWalking && player.moveDirX !== 0 ? 0.06 : 0;

  ctx.save();
  ctx.translate(Math.round(player.x), Math.round(player.y));

  // Subtle ground contact shadow beneath boots (y = +23)
  ctx.fillStyle = 'rgba(7, 17, 31, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 23, isWalking ? 11 : 10, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flip sprite horizontally to face movement direction
  ctx.scale(player.facing, 1);
  ctx.rotate(forwardLean);

  // --- Back Arm ---
  ctx.save();
  ctx.translate(-1, -4 + bodyYOffset);
  ctx.fillStyle = PLAYER_PALETTE.shadow;
  ctx.fillRect(-3 - armSwing * 0.55, 0, 5, 14);
  ctx.restore();

  // --- Back Leg & Boot ---
  ctx.fillStyle = PLAYER_PALETTE.shadow;
  ctx.fillRect(-5 - legSwing, 8 - backLegLift, 5, 13);
  ctx.fillRect(-5 - legSwing, 19 - backLegLift, 7, 4);

  // --- Front Leg & Boot ---
  ctx.fillStyle = PLAYER_PALETTE.coat;
  ctx.fillRect(0 + legSwing, 8 - frontLegLift, 5, 13);
  ctx.fillStyle = PLAYER_PALETTE.shadow;
  ctx.fillRect(0 + legSwing, 19 - frontLegLift, 7, 4);
  ctx.fillStyle = PLAYER_PALETTE.rim;
  ctx.fillRect(1 + legSwing, 19 - frontLegLift, 5, 1);

  // --- Oilskin Coat Torso ---
  ctx.save();
  ctx.translate(0, bodyYOffset);

  // Outer silhouette backing for strong separation from dark stone walls
  ctx.fillStyle = PLAYER_PALETTE.outline;
  ctx.beginPath();
  ctx.moveTo(-8, -9);
  ctx.lineTo(7, -9);
  ctx.lineTo(10, 12);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();

  // Main coat body
  ctx.fillStyle = PLAYER_PALETTE.coat;
  ctx.beginPath();
  ctx.moveTo(-7, -8);
  ctx.lineTo(6, -8);
  ctx.lineTo(8.5, 11);
  ctx.lineTo(-8.5, 11);
  ctx.closePath();
  ctx.fill();

  // Highlighted front coat lapel & fog-grey shoulder rim
  ctx.fillStyle = PLAYER_PALETTE.coatLight;
  ctx.fillRect(1, -8, 5, 18);
  ctx.fillStyle = PLAYER_PALETTE.rim;
  ctx.fillRect(-7, -9, 13, 1.5);

  // Brass surveyor buckle / shoulder clasp (subtle lantern glint while moving)
  ctx.fillStyle = isWalking ? '#FFF2C6' : PLAYER_PALETTE.brass;
  ctx.fillRect(3, -3, 3, 4);
  ctx.fillStyle = PLAYER_PALETTE.brass;
  ctx.fillRect(-7, 3, 15, 1.5);

  // Subtle scarf tail fluttering softly on walk/idle
  const scarfWave = isWalking ? Math.sin(phase * 1.5) * 2.2 : Math.sin(player.animTime * 2.1) * 0.9;
  ctx.fillStyle = PLAYER_PALETTE.coatLight;
  ctx.fillRect(-10, -8 + scarfWave * 0.4, 3, 5);

  // --- Front Arm ---
  ctx.fillStyle = PLAYER_PALETTE.coatLight;
  ctx.fillRect(-2 + armSwing * 0.7, -5, 5, 13);
  ctx.fillStyle = PLAYER_PALETTE.rim;
  ctx.fillRect(-1 + armSwing * 0.7, 6, 4, 2);

  // --- Head & Coastal Sou'wester Cap ---
  // Collar & face silhouette
  ctx.fillStyle = PLAYER_PALETTE.shadow;
  ctx.fillRect(-5, -18, 10, 10);
  ctx.fillStyle = PLAYER_PALETTE.rim;
  ctx.fillRect(1, -16, 4, 5); // Readable forward face profile

  // Sou'wester brimmed cap
  ctx.fillStyle = PLAYER_PALETTE.coatLight;
  ctx.beginPath();
  ctx.moveTo(-7, -17);
  ctx.lineTo(6, -17);
  ctx.lineTo(4, -23);
  ctx.lineTo(-5, -23);
  ctx.closePath();
  ctx.fill();

  // Cap rim & distinctive rear brim
  ctx.fillStyle = PLAYER_PALETTE.rim;
  ctx.fillRect(-9, -18, 17, 2);
  ctx.fillStyle = PLAYER_PALETTE.coat;
  ctx.fillRect(-9, -16, 4, 3);

  ctx.restore();
  ctx.restore();
}
