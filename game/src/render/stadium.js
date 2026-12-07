/**
 * stadium.js — draws the stadium frame around the pitch: the outer stand
 * margins, the roof silhouette with floodlights, the stadium name board,
 * and advertising boards along both touchlines with ORIGINAL slogans.
 * (The scoreboard itself is drawn by hud.js, not here.)
 * Draw only; never mutates state.
 */

const NAVY = '#14264d';
const CREAM = '#f5efe0';
const GOLD = '#ffd166';

// Original advertising slogans — none are real brands.
const ADS = [
  'ROAR COLA',
  'BOOTS & CO',
  'THE DAILY KICK',
  'GOLDEN BOOT CAFE',
  'STRIKER SOCKS',
  'KICKFLIP ENERGY',
  'MEGA SPORTS',
  'TOP CORNER TEA',
];
const AD_COLORS = ['#14264d', '#ffd166', '#f5efe0', '#c0392b'];
const AD_TEXT = ['#f5efe0', '#14264d', '#14264d', '#f5efe0'];

/**
 * Draw the stadium frame.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.stadium.
 */
export function drawStadiumFrame(ctx, state) {
  const stadium = state && state.stadium ? state.stadium : null;
  const stand = stadium && stadium.colors ? stadium.colors.stand : '#1d3a6b';
  const roof = stadium && stadium.colors ? stadium.colors.roof : '#0e1a36';

  // Outer stand margins (never over the pitch itself: x 40..920, y 60..540).
  ctx.fillStyle = stand;
  ctx.fillRect(0, 0, 960, 60); // top
  ctx.fillRect(0, 540, 960, 60); // bottom
  ctx.fillRect(0, 60, 40, 480); // left
  ctx.fillRect(920, 60, 40, 480); // right

  // Roof silhouette: a dark band across the very top with a gold trim line.
  ctx.fillStyle = roof;
  ctx.fillRect(0, 0, 960, 14);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 14, 960, 2);

  // Floodlights: glowing dots in the four top corners of the stands.
  drawFloodlight(ctx, 56, 8);
  drawFloodlight(ctx, 904, 8);
  drawFloodlight(ctx, 56, 592);
  drawFloodlight(ctx, 904, 592);

  drawAdStrip(ctx, 40, 46, 880, 14, 0);
  drawAdStrip(ctx, 40, 540, 880, 14, 3);
  drawNameBoard(ctx, stadium);
}

/** One floodlight: a pale glow ring + bright core. */
function drawFloodlight(ctx, x, y) {
  ctx.fillStyle = 'rgba(255, 241, 166, 0.25)';
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff1a6';
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

/** A row of advertising boards with original slogans. */
function drawAdStrip(ctx, x, y, w, h, offset) {
  const boardW = 110;
  const count = Math.ceil(w / boardW);
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i++) {
    const bx = x + i * boardW;
    const bw = Math.min(boardW, x + w - bx);
    const k = (i + offset) % ADS.length;
    const c = (i + offset) % AD_COLORS.length;
    ctx.fillStyle = AD_COLORS[c];
    ctx.fillRect(bx, y, bw, h);
    ctx.strokeStyle = 'rgba(245, 239, 224, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, y + 0.5, bw - 1, h - 1);
    ctx.fillStyle = AD_TEXT[c];
    ctx.fillText(ADS[k], bx + bw / 2, y + h / 2 + 0.5);
  }
}

/** Capacity as a number, tolerating a pre-formatted string like "12,000". */
function capacityNumber(capacity) {
  const n = Number(String(capacity == null ? 0 : capacity).replace(/[^0-9]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** The stadium name board, bottom centre (crowd.js leaves this rect clear). */
function drawNameBoard(ctx, stadium) {
  const name = stadium && stadium.name ? stadium.name.toUpperCase() : 'ROAR PARK';
  const cap = stadium && stadium.capacity
    ? `  •  ${capacityNumber(stadium.capacity).toLocaleString('en-US')}`
    : '';
  const label = `${name}${cap}`;
  const x = 330;
  const y = 560;
  const w = 300;
  const h = 24;

  ctx.fillStyle = NAVY;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
}
