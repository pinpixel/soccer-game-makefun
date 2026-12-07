/**
 * crowd.js — draws the stands around the pitch as coloured dot crowds.
 * Dots bounce when the Roar Meter is high or ROAR TIME is active, and a
 * few flags and banners wave in the stands. Deterministic: every dot's
 * colour, phase and skip comes from a hash, never Math.random.
 * Draw only; never mutates state.
 *
 * Layout note: the bottom-centre rect (x 324..636, y 554..590) is left clear
 * for the stadium name board drawn by stadium.js, which draws before us.
 */

const SHIRTS = [
  // Muted, mostly dark crowd colours — the stands read as a crowd, not
  // confetti: bright saturated dots at 7px spacing looked like TV static
  // in the screenshots.
  '#7a4a3a', '#5d6d7e', '#6e7b8a', '#8d6e63',
  '#5d4037', '#455a64', '#78909c', '#a1887f',
];
const NAME_BOARD = { x0: 324, x1: 636, y0: 554, y1: 590 };

/** Deterministic 0..1 hash from an integer (no Math.random in render code). */
function hash(n) {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = (h * 2246822519) >>> 0;
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}

/** Game-clock seconds, used as the animation clock so replays stay in sync. */
function clockSeconds(state) {
  const c = state && state.clock ? state.clock : null;
  if (!c) return 0;
  return (c.minute || 0) * 60 + (c.second || 0);
}

/**
 * Draw the crowd in the stands around the pitch.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.roar, state.clock.
 */
export function drawCrowd(ctx, state) {
  const roar = state && state.roar ? state.roar : { meter: 0, active: false };
  const t = clockSeconds(state);
  // The crowd stirs from a half-full meter and erupts at full / ROAR TIME.
  const meter = roar.meter || 0;
  const bounce = roar.active ? 5 : meter > 30 ? (meter / 100) * 4 : 0;

  let n = 0;
  // Top stand band (below the roof line, above the ad boards).
  n = drawBand(ctx, 8, 952, 16, 44, 10, 10, t, bounce, n, false);
  // Bottom stand band, skipping the stadium name board rect.
  n = drawBand(ctx, 8, 952, 556, 596, 10, 10, t, bounce, n, true);
  // Left and right stand bands beside the pitch.
  n = drawBand(ctx, 4, 34, 64, 536, 10, 10, t, bounce, n, false);
  n = drawBand(ctx, 926, 956, 64, 536, 10, 10, t, bounce, n, false);

  drawFlags(ctx, t);
  drawBanners(ctx, t, state);
}

/** One rectangular band of crowd dots; returns the running dot counter. */
function drawBand(ctx, x0, x1, y0, y1, stepX, stepY, t, bounce, startN, skipBoard) {
  let n = startN;
  for (let y = y0; y <= y1; y += stepY) {
    for (let x = x0; x <= x1; x += stepX) {
      n++;
      if (hash(n * 7 + 11) < 0.38) continue; // gaps in the crowd
      if (
        skipBoard &&
        x >= NAME_BOARD.x0 && x <= NAME_BOARD.x1 &&
        y >= NAME_BOARD.y0 && y <= NAME_BOARD.y1
      ) {
        continue;
      }
      const phase = hash(n * 13 + 5) * Math.PI * 2;
      const lift = bounce > 0 ? Math.abs(Math.sin(phase + t * 6)) * bounce : 0;
      ctx.fillStyle = SHIRTS[Math.floor(hash(n * 17 + 3) * SHIRTS.length)];
      ctx.beginPath();
      ctx.arc(x, y - lift, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return n;
}

/** A few waving flags dotted through the top stand. */
function drawFlags(ctx, t) {
  const spots = [
    [120, 40, '#c0392b'],
    [300, 42, '#f1c40f'],
    [660, 40, '#2471a3'],
    [840, 42, '#e67e22'],
  ];
  for (let i = 0; i < spots.length; i++) {
    const [x, y, color] = spots[i];
    const wave = Math.sin(t * 5 + i * 1.7) * 2;
    ctx.strokeStyle = '#f5efe0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 12);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x + 11 + wave, y - 9);
    ctx.lineTo(x, y - 6);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Two short banners pinned to the top stand. They celebrate something
 * real: ROAR! only once the meter is past half, GOAL! only after a
 * goal has actually been scored — at kick-off (0-0, meter 0) a static
 * GOAL! banner would confuse anyone reading the screenshot.
 */
function drawBanners(ctx, t, state) {
  const score = state && state.score ? state.score : { home: 0, away: 0 };
  const meter = state && state.roar ? state.roar.meter || 0 : 0;
  const banners = [];
  if (meter > 50 || (state && state.roar && state.roar.active)) {
    banners.push({ x: 180, text: 'ROAR!', bg: '#ffd166', fg: '#14264d' });
  }
  if ((score.home || 0) + (score.away || 0) > 0) {
    banners.push({ x: 700, text: 'GOAL!', bg: '#c0392b', fg: '#f5efe0' });
  }
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < banners.length; i++) {
    const b = banners[i];
    const sway = Math.sin(t * 3 + i * 2.4) * 1.5;
    ctx.fillStyle = b.bg;
    ctx.fillRect(b.x - 26, 22 + sway, 52, 14);
    ctx.strokeStyle = 'rgba(245, 239, 224, 0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x - 26, 22 + sway, 52, 14);
    ctx.fillStyle = b.fg;
    ctx.fillText(b.text, b.x, 29.5 + sway);
  }
}
