/**
 * players.js — draws all 22 players as kit-coloured circles with shirt
 * numbers, a direction tick, a gold ring + stamina bar for the controlled
 * player, and a distinct trim for goalkeepers. Home defends left.
 * Draw only; never mutates state.
 */

const HOME_FALLBACK = { primary: '#c0392b', trim: '#f5efe0' };
const AWAY_FALLBACK = { primary: '#2471a3', trim: '#f5efe0' };
const GOLD = '#ffd166';

/** Kit colours for a team, falling back to the contract defaults. */
function kitFor(state, team) {
  const club = team === 'home' ? state.home : state.away;
  const fallback = team === 'home' ? HOME_FALLBACK : AWAY_FALLBACK;
  if (club && club.colors) {
    return {
      primary: club.colors.primary || fallback.primary,
      trim: club.colors.trim || fallback.trim,
    };
  }
  return fallback;
}

/**
 * Draw every player in state.players.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.players, state.home,
 *   state.away.
 */
export function drawPlayers(ctx, state) {
  if (!state || !Array.isArray(state.players)) return;

  for (const p of state.players) {
    if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') continue;
    drawOne(ctx, state, p);
  }
}

function drawOne(ctx, state, p) {
  const kit = kitFor(state, p.team);
  const radius = p.role === 'GK' ? 12 : 11;

  // Soft shadow on the grass.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 7, radius * 0.9, radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body: kit-coloured circle with trim outline.
  ctx.fillStyle = kit.primary;
  ctx.strokeStyle = kit.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Goalkeepers get a second white ring so they read at a glance.
  if (p.role === 'GK') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius + 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Direction tick from velocity (the way the player is running).
  const speed = Math.hypot(p.vx || 0, p.vy || 0);
  if (speed > 8) {
    const nx = (p.vx || 0) / speed;
    const ny = (p.vy || 0) / speed;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * (radius + 1), p.y + ny * (radius + 1));
    ctx.lineTo(p.x + nx * (radius + 7), p.y + ny * (radius + 7));
    ctx.stroke();
  }

  // Ball carrier: a small white ring at the feet so the carrier reads
  // clearly even in a crowd of players.
  if (p.hasBall) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shirt number in white.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num ?? ''), p.x, p.y + 0.5);

  // Controlled player: gold ring + stamina bar underneath.
  if (p.controlled) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius + 6, 0, Math.PI * 2);
    ctx.stroke();

    const stamina = Math.max(0, Math.min(100, p.stamina ?? 100));
    const barW = 30;
    const barX = p.x - barW / 2;
    const barY = p.y + radius + 9;
    ctx.fillStyle = 'rgba(20, 38, 77, 0.8)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
    ctx.fillStyle = stamina > 50 ? '#2ecc71' : stamina > 25 ? '#f39c12' : '#e74c3c';
    ctx.fillRect(barX, barY, (barW * stamina) / 100, 4);
  }
}
