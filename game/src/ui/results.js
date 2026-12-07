/**
 * results.js — trophy, match-over and half-time screens (re-exported through
 * screens.js so main.js can import every screen from one module).
 * Every screen guards against missing state. Draw only; never mutates state.
 */

import { FEATS } from '../feats.js';

const NAVY = '#14264d';
const CREAM = '#f5efe0';
const GOLD = '#ffd166';

const HALF_TIME_TIPS = [
  'Tip: shoot from outside the box to fill the Roar Meter.',
  'Tip: a full Roar Meter makes your next goal count double.',
  'Tip: sprint (Shift) drains stamina — save it for the break.',
  'Tip: pass (K) to keep possession and wear the defence down.',
  'Tip: your keeper dives best when you stay on your line.',
];

/** Shared navy screen backdrop + centred gold title (mirrors screens.js). */
function drawScreenBase(ctx, title) {
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, 960, 600);
  ctx.strokeStyle = 'rgba(245, 239, 224, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 912, 552);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(title, 480, 74);
}

/** Feat id -> display name, falling back to the id itself. */
function featName(id) {
  const f = FEATS.find((x) => x.id === id);
  return f ? f.name : String(id).toUpperCase();
}

/** Shrink a bold centred line until it fits maxWidth (min 26px). */
function fitLine(ctx, text, maxWidth, startPx) {
  let px = startPx;
  ctx.font = `bold ${px}px system-ui, sans-serif`;
  while (px > 26 && ctx.measureText(text).width > maxWidth) {
    px -= 2;
    ctx.font = `bold ${px}px system-ui, sans-serif`;
  }
}

/**
 * Trophy screen: big gold trophy, CHAMPIONS + club + final stats.
 * Shows the final score, the scorers and MOTM, the match stats
 * (shots / possession / saves) and the prize-grown purse — the old
 * version only printed "Final: 3 - 1 • Purse $1,000" and hid the
 * match that had just been won.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.result, state.home.
 */
export function drawTrophyScreen(ctx, state) {
  drawScreenBase(ctx, 'CHAMPIONS');
  const clubName = state && state.home && state.home.name ? state.home.name : 'YOUR CLUB';
  const result = state && state.result ? state.result : null;

  // Confetti scattered across the top (deterministic hash positions —
  // the old (i*137)%900 grid made a visible diagonal stripe).
  const confettiColors = ['#ffd166', '#e74c3c', '#3498db', '#f5efe0', '#1abc9c'];
  for (let i = 0; i < 70; i++) {
    const hx = hash01(i * 31 + 7);
    const hy = hash01(i * 47 + 13);
    const px = 30 + hx * 900;
    const py = 96 + hy * 90;
    ctx.fillStyle = confettiColors[i % confettiColors.length];
    ctx.fillRect(px, py, 5, 3);
  }

  drawTrophy(ctx, 480, 250);

  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(clubName.toUpperCase(), 480, 360);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.85)';
  const purse = state && typeof state.purse === 'number' ? state.purse : 0;
  const statsLine = result
    ? `Final: ${result.scoreH} - ${result.scoreA}   •   Purse $${purse.toLocaleString('en-US')}`
    : `Purse $${purse.toLocaleString('en-US')}`;
  ctx.fillText(statsLine, 480, 390);

  // Scorers (home goals) + MOTM.
  const scorers = result && Array.isArray(result.scorers) ? result.scorers : [];
  const homeGoals = scorers.filter((s) => s.team === 'home');
  const scorerLine = homeGoals.length > 0
    ? `Goals: ${homeGoals.map((s) => `${s.name} ${s.minute}'`).join('  •  ')}${result.motm ? `   —   MOTM ${result.motm}` : ''}`
    : '';
  if (scorerLine) {
    ctx.fillStyle = CREAM;
    ctx.fillText(scorerLine, 480, 418);
  }

  // Match stats.
  const stats = state && state.stats ? state.stats : {};
  const shots = stats.shots || { home: 0, away: 0 };
  const poss = stats.poss || { home: 0, away: 0 };
  const saves = stats.saves || { home: 0, away: 0 };
  const totalPoss = (poss.home || 0) + (poss.away || 0);
  const homePoss = totalPoss > 0 ? Math.round(((poss.home || 0) / totalPoss) * 100) : 50;
  ctx.fillStyle = 'rgba(245, 239, 224, 0.85)';
  ctx.fillText(
    `Shots ${shots.home || 0} - ${shots.away || 0}   •   Possession ${homePoss}% - ${100 - homePoss}%   •   Saves ${saves.home || 0} - ${saves.away || 0}`,
    480, 446,
  );

  ctx.fillStyle = GOLD;
  ctx.fillText('Confetti falls. The crowd roars. This one is yours.', 480, 512);
  ctx.fillStyle = 'rgba(245, 239, 224, 0.7)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('ENTER — continue', 480, 566);
}

/** Deterministic 0..1 hash from an integer (for confetti scatter). */
function hash01(n) {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = (h * 2246822519) >>> 0;
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}

/** Gold trophy drawn with canvas shapes: bowl, handles, stem, base. */
function drawTrophy(ctx, cx, cy) {
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = GOLD;
  // Bowl.
  ctx.beginPath();
  ctx.moveTo(cx - 58, cy - 74);
  ctx.quadraticCurveTo(cx - 58, cy - 6, cx, cy - 6);
  ctx.quadraticCurveTo(cx + 58, cy - 6, cx + 58, cy - 74);
  ctx.closePath();
  ctx.fill();
  // Handles.
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx - 62, cy - 52, 20, Math.PI / 2, Math.PI * 1.5, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 62, cy - 52, 20, -Math.PI / 2, Math.PI / 2, true);
  ctx.stroke();
  // Stem + base.
  ctx.fillRect(cx - 9, cy - 8, 18, 34);
  ctx.fillRect(cx - 34, cy + 26, 68, 10);
  ctx.fillRect(cx - 48, cy + 36, 96, 12);
  // Shine on the bowl.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - 26, cy - 48, 10, 18, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Match-over screen: FULL TIME, final score, scorers, stats, fresh feats,
 * purse.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state.
 */
export function drawMatchOver(ctx, state) {
  drawScreenBase(ctx, 'FULL TIME');
  const result = state && state.result ? state.result : null;
  const scoreH = result ? result.scoreH : (state.score ? state.score.home : 0);
  const scoreA = result ? result.scoreA : (state.score ? state.score.away : 0);
  const homeName = state && state.home ? state.home.name : 'HOME';
  const awayName = state && state.away ? state.away.name : 'AWAY';

  ctx.textAlign = 'center';
  const scoreLine = `${homeName}  ${scoreH} - ${scoreA}  ${awayName}`;
  fitLine(ctx, scoreLine, 900, 52);
  ctx.fillStyle = CREAM;
  ctx.fillText(scoreLine, 480, 150);

  // Scorers.
  const scorers = result && Array.isArray(result.scorers) ? result.scorers : [];
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('SCORERS', 180, 196);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  if (scorers.length === 0) {
    ctx.fillText('No goals this match.', 180, 222);
  }
  for (let i = 0; i < Math.min(scorers.length, 6); i++) {
    const s = scorers[i];
    ctx.fillText(`${s.minute}'  ${s.name}  (${String(s.team || '').toUpperCase()})`, 180, 222 + i * 24);
  }

  // Match stats.
  const stats = state && state.stats ? state.stats : {};
  const shots = stats.shots || { home: 0, away: 0 };
  const poss = stats.poss || { home: 0, away: 0 };
  const saves = stats.saves || { home: 0, away: 0 };
  const totalPoss = (poss.home || 0) + (poss.away || 0);
  const homePoss = totalPoss > 0 ? Math.round(((poss.home || 0) / totalPoss) * 100) : 50;
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('MATCH STATS', 560, 196);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(`Shots:  ${shots.home || 0} - ${shots.away || 0}`, 560, 222);
  ctx.fillText(`Possession:  ${homePoss}% - ${100 - homePoss}%`, 560, 248);
  ctx.fillText(`Saves:  ${saves.home || 0} - ${saves.away || 0}`, 560, 274);

  // Freshly unlocked feats.
  const fresh = state && state.feats && Array.isArray(state.feats.fresh) ? state.feats.fresh : [];
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('FEATS UNLOCKED', 480, 330);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  if (fresh.length === 0) {
    ctx.fillStyle = 'rgba(245, 239, 224, 0.7)';
    ctx.fillText('No new feats this match — keep roaring.', 480, 356);
  }
  for (let i = 0; i < Math.min(fresh.length, 4); i++) {
    ctx.fillStyle = CREAM;
    ctx.fillText(`★  ${featName(fresh[i])}`, 480, 356 + i * 24);
  }

  // Purse.
  const purse = state && typeof state.purse === 'number' ? state.purse : 0;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(`PURSE  $${purse.toLocaleString('en-US')}`, 480, 486);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.75)';
  ctx.fillText('ENTER — continue    ESC — title', 480, 566);
}

/**
 * Half-time screen: score + a rotating tip.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state.
 */
export function drawHalfTime(ctx, state) {
  drawScreenBase(ctx, 'HALF TIME');
  const score = state && state.score ? state.score : { home: 0, away: 0 };
  const homeName = state && state.home ? state.home.name : 'HOME';
  const awayName = state && state.away ? state.away.name : 'AWAY';

  ctx.textAlign = 'center';
  const scoreLine = `${homeName}  ${score.home} - ${score.away}  ${awayName}`;
  fitLine(ctx, scoreLine, 900, 48);
  ctx.fillStyle = CREAM;
  ctx.fillText(scoreLine, 480, 220);

  const tip = HALF_TIME_TIPS[(state && typeof state.seed === 'number' ? state.seed : 0) % HALF_TIME_TIPS.length];
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(tip, 480, 300);

  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.75)';
  ctx.fillText('Second half coming up — catch your breath.', 480, 340);
  ctx.fillText('ENTER — resume', 480, 566);
}
