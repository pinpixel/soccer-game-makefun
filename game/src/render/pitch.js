/**
 * pitch.js — draws the soccer pitch: mowing stripes, chalk lines, boxes,
 * centre circle, corner arcs, goals with nets, and corner flags.
 * Draw only; never mutates state. All positions follow CONTRACT.md:
 * field x 40..920, y 60..540, goal mouth y 250..350, penalty box 130 deep.
 */

// Field rectangle (contract constants).
const FIELD = { x: 40, y: 60, w: 880, h: 480 };
const GOAL_TOP = 250;
const GOAL_BOTTOM = 350;
const BOX_DEPTH = 130;
const BOX_TOP = 170;
const BOX_BOTTOM = 430;
const CENTRE = { x: 480, y: 300 };
const GRASS_A = '#2e7d46';
const GRASS_B = '#359452';
const CHALK = '#f5efe0';
const MUD = 'rgba(101, 67, 50, 0.38)';

/** Deterministic 0..1 hash from an integer (no Math.random in render code). */
function hash(n) {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = (h * 2246822519) >>> 0;
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Draw the pitch.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.stadium.surface.
 */
export function drawPitch(ctx, state) {
  const surface = state && state.stadium ? state.stadium.surface : 'grass';

  // Contain every lineWidth / fillStyle change so nothing leaks into the
  // next draw call (players, ball, HUD all set their own styles).
  ctx.save();

  // Base grass + mowing stripes (10 vertical stripes).
  const stripeW = FIELD.w / 10;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? GRASS_A : GRASS_B;
    ctx.fillRect(FIELD.x + i * stripeW, FIELD.y, stripeW + 1, FIELD.h);
  }

  // Surface tints: artificial turf is brighter, muddy has brown patches.
  if (surface === 'artificial') {
    ctx.fillStyle = 'rgba(140, 255, 150, 0.07)';
    ctx.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
  } else if (surface === 'muddy') {
    for (let i = 0; i < 16; i++) {
      const px = FIELD.x + 40 + hash(i * 3 + 1) * (FIELD.w - 80);
      const py = FIELD.y + 30 + hash(i * 3 + 2) * (FIELD.h - 60);
      const rx = 18 + hash(i * 3 + 3) * 34;
      const ry = 10 + hash(i * 3 + 4) * 18;
      ctx.fillStyle = MUD;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Chalk lines.
  ctx.strokeStyle = CHALK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  // Outer touchlines.
  ctx.strokeRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);

  // Halfway line.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, FIELD.y);
  ctx.lineTo(CENTRE.x, FIELD.y + FIELD.h);
  ctx.stroke();

  // Centre circle + spot.
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = CHALK;
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes (130 deep, y 170..430) and six-yard boxes.
  drawBox(ctx, 'left');
  drawBox(ctx, 'right');

  // Corner arcs, radius 12.
  const corners = [
    [FIELD.x, FIELD.y, 0],
    [FIELD.x + FIELD.w, FIELD.y, Math.PI / 2],
    [FIELD.x + FIELD.w, FIELD.y + FIELD.h, Math.PI],
    [FIELD.x, FIELD.y + FIELD.h, -Math.PI / 2],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, start, start + Math.PI / 2);
    ctx.stroke();
  }

  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
  drawCornerFlags(ctx);
  ctx.restore();
}

/** One penalty box + six-yard box + spot + arc for a side. */
function drawBox(ctx, side) {
  const left = side === 'left';
  const boxX = left ? FIELD.x : FIELD.x + FIELD.w - BOX_DEPTH;
  const sixX = left ? FIELD.x : FIELD.x + FIELD.w - 55;
  const spotX = left ? FIELD.x + 95 : FIELD.x + FIELD.w - 95;

  ctx.strokeStyle = CHALK;
  ctx.lineWidth = 3;
  ctx.strokeRect(boxX, BOX_TOP, BOX_DEPTH, BOX_BOTTOM - BOX_TOP);
  ctx.strokeRect(sixX, 230, 55, 140);

  // Penalty spot.
  ctx.fillStyle = CHALK;
  ctx.beginPath();
  ctx.arc(spotX, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty arc (the part outside the box).
  ctx.beginPath();
  if (left) {
    ctx.arc(spotX, CENTRE.y, 70, -Math.PI / 3, Math.PI / 3);
  } else {
    ctx.arc(spotX, CENTRE.y, 70, (Math.PI * 2) / 3, (Math.PI * 4) / 3);
  }
  ctx.stroke();
}

/** Goal mouth + net for a side. Home defends left, away defends right. */
function drawGoal(ctx, side) {
  const left = side === 'left';
  const netX = left ? FIELD.x - 16 : FIELD.x + FIELD.w;
  const mouthX = left ? FIELD.x : FIELD.x + FIELD.w;

  // Net: pale box behind the line with a grid.
  ctx.fillStyle = 'rgba(245, 239, 224, 0.28)';
  ctx.fillRect(netX, GOAL_TOP, 16, GOAL_BOTTOM - GOAL_TOP);
  ctx.strokeStyle = 'rgba(245, 239, 224, 0.85)';
  ctx.lineWidth = 1;
  for (let gy = GOAL_TOP + 10; gy < GOAL_BOTTOM; gy += 10) {
    ctx.beginPath();
    ctx.moveTo(netX, gy);
    ctx.lineTo(netX + 16, gy);
    ctx.stroke();
  }
  for (let gx = netX + 5; gx < netX + 16; gx += 5) {
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_TOP);
    ctx.lineTo(gx, GOAL_BOTTOM);
    ctx.stroke();
  }

  // Goal frame: thick chalk posts + crossbar line on the goal line.
  ctx.strokeStyle = CHALK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(mouthX, GOAL_TOP);
  ctx.lineTo(mouthX, GOAL_BOTTOM);
  ctx.stroke();
  ctx.fillStyle = CHALK;
  ctx.beginPath();
  ctx.arc(mouthX, GOAL_TOP, 4, 0, Math.PI * 2);
  ctx.arc(mouthX, GOAL_BOTTOM, 4, 0, Math.PI * 2);
  ctx.fill();
}

/** Four small gold corner flags. */
function drawCornerFlags(ctx) {
  const corners = [
    [FIELD.x, FIELD.y],
    [FIELD.x + FIELD.w, FIELD.y],
    [FIELD.x + FIELD.w, FIELD.y + FIELD.h],
    [FIELD.x, FIELD.y + FIELD.h],
  ];
  ctx.strokeStyle = '#ffd166';
  ctx.fillStyle = '#ffd166';
  ctx.lineWidth = 2;
  for (const [cx, cy] of corners) {
    const dir = cy === FIELD.y ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + dir * 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy + dir * 14);
    ctx.lineTo(cx + 12, cy + dir * 11);
    ctx.lineTo(cx, cy + dir * 8);
    ctx.closePath();
    ctx.fill();
  }
}
