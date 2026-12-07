/**
 * screens.js — cup bracket and season table screens. Trophy, match-over and
 * half-time screens live in results.js and are re-exported here so callers
 * (main.js) can import every screen from this one module.
 * Every screen guards against missing state (e.g. state.cup null draws
 * "No cup in progress"). Draw only; never mutates state.
 */

export { drawTrophyScreen, drawMatchOver, drawHalfTime } from './results.js';

import { byId as clubById } from '../clubs/index.js';

const NAVY = '#14264d';
const CREAM = '#f5efe0';
const GOLD = '#ffd166';

/** Shared navy screen backdrop + centred gold title. */
export function drawScreenBase(ctx, title) {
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

/** Centred empty-state message for screens with no data yet. */
function drawEmpty(ctx, message) {
  ctx.font = '18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = CREAM;
  ctx.fillText(message, 480, 300);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.7)';
  ctx.fillText('Start one from the title menu.   ESC — back', 480, 330);
}

/** Club display name: a club object, a short code, or a registry id string
 * (cup ties and season rows store ids — resolve them to short codes). */
function clubLabel(c) {
  if (!c) return '???';
  if (typeof c === 'string') {
    const found = clubById ? clubById(c) : null;
    return found ? (found.short || found.name) : c.toUpperCase();
  }
  return c.short || c.name || '???';
}

/** Short code for highlighting the player's club (ids resolve via registry). */
function clubShort(c) {
  if (!c) return '';
  if (typeof c === 'string') {
    const found = clubById ? clubById(c) : null;
    return found ? (found.short || found.id || '').toUpperCase() : c.toUpperCase();
  }
  return (c.short || c.id || '').toUpperCase();
}

/**
 * Cup bracket: 16-team knockout, rounds R16 / QF / SF / F.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.cup.
 */
export function drawCupScreen(ctx, state) {
  drawScreenBase(ctx, 'ROAR CUP');
  const cup = state && state.cup ? state.cup : null;
  if (!cup || !Array.isArray(cup.bracket) || cup.bracket.length === 0) {
    drawEmpty(ctx, 'No cup in progress.');
    return;
  }
  const playerShort = clubShort(cup.playerClub);
  const rounds = [
    { name: 'ROUND OF 16', ties: cup.bracket.slice(0, 8), x: 40, y0: 118, rowH: 50 },
    { name: 'QUARTER-FINAL', ties: cup.bracket.slice(8, 12), x: 280, y0: 140, rowH: 100 },
    { name: 'SEMI-FINAL', ties: cup.bracket.slice(12, 14), x: 520, y0: 190, rowH: 200 },
    { name: 'FINAL', ties: cup.bracket.slice(14, 15), x: 760, y0: 290, rowH: 200 },
  ];

  for (const round of rounds) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD;
    ctx.fillText(round.name, round.x + 100, 104);
    for (let i = 0; i < round.ties.length; i++) {
      const tie = round.ties[i];
      if (!tie) continue;
      const y = round.y0 + i * round.rowH;
      const isPlayerTie =
        clubShort(tie.home) === playerShort || clubShort(tie.away) === playerShort;
      ctx.fillStyle = isPlayerTie ? 'rgba(255, 209, 102, 0.16)' : 'rgba(245, 239, 224, 0.06)';
      ctx.fillRect(round.x, y, 200, 44);
      ctx.strokeStyle = isPlayerTie ? GOLD : 'rgba(245, 239, 224, 0.35)';
      ctx.lineWidth = isPlayerTie ? 2 : 1;
      ctx.strokeRect(round.x + 0.5, y + 0.5, 199, 43);
      drawTieLine(ctx, tie, round.x, y + 14, playerShort, true);
      drawTieLine(ctx, tie, round.x, y + 33, playerShort, false);
    }
  }

  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.75)';
  ctx.fillText('Your club is highlighted in gold.  ENTER — play your next tie.  ESC — back', 480, 566);
}

/** One line of a cup tie: club name left, score right. */
function drawTieLine(ctx, tie, x, y, playerShort, isHome) {
  const club = isHome ? tie.home : tie.away;
  const score = isHome ? tie.scoreH : tie.scoreA;
  const label = clubLabel(club);
  const isPlayer = clubShort(club) === playerShort;
  const won = tie.played && typeof score === 'number' &&
    ((isHome && score > tie.scoreA) || (!isHome && score > tie.scoreH));
  ctx.font = `${won || isPlayer ? 'bold ' : ''}13px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = isPlayer ? GOLD : CREAM;
  ctx.fillText(label, x + 8, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = CREAM;
  ctx.fillText(tie.played ? String(score ?? 0) : '–', x + 192, y);
}

/**
 * Season screen: league table + current round fixtures.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.season.
 */
export function drawSeasonScreen(ctx, state) {
  drawScreenBase(ctx, 'ROAR LEAGUE — SEASON');
  const season = state && state.season ? state.season : null;
  if (!season || !Array.isArray(season.table) || season.table.length === 0) {
    drawEmpty(ctx, 'No season in progress.');
    return;
  }
  const playerShort = clubShort(season.playerClub);
  // Sort by points, then goal difference (computed from gf/ga — the table
  // shape carries no gd field), then goals scored.
  const table = season.table.slice().sort((a, b) =>
    (b.pts - a.pts) ||
    ((b.gf - b.ga) - (a.gf - a.ga)) ||
    (b.gf - a.gf));

  // Table (left): pos, club, P W D L GF GA Pts.
  const x0 = 40;
  const cols = [
    { label: '#', x: x0, w: 30, align: 'left' },
    { label: 'CLUB', x: x0 + 34, w: 170, align: 'left' },
    { label: 'P', x: x0 + 210, w: 30, align: 'center' },
    { label: 'W', x: x0 + 240, w: 30, align: 'center' },
    { label: 'D', x: x0 + 270, w: 30, align: 'center' },
    { label: 'L', x: x0 + 300, w: 30, align: 'center' },
    { label: 'GF', x: x0 + 330, w: 34, align: 'center' },
    { label: 'GA', x: x0 + 364, w: 34, align: 'center' },
    { label: 'PTS', x: x0 + 398, w: 40, align: 'center' },
  ];
  const headerY = 108;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  for (const c of cols) {
    ctx.textAlign = c.align;
    ctx.fillText(c.label, c.align === 'center' ? c.x + c.w / 2 : c.x, headerY);
  }
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
  ctx.beginPath();
  ctx.moveTo(x0, headerY + 8);
  ctx.lineTo(x0 + 440, headerY + 8);
  ctx.stroke();

  ctx.font = '13px system-ui, sans-serif';
  for (let i = 0; i < table.length; i++) {
    const row = table[i];
    const y = headerY + 28 + i * 24;
    const isPlayer = clubShort(row.club) === playerShort;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.16)';
      ctx.fillRect(x0 - 4, y - 15, 448, 22);
    }
    const vals = [
      String(i + 1),
      clubLabel(row.club),
      String(row.p ?? 0), String(row.w ?? 0), String(row.d ?? 0), String(row.l ?? 0),
      String(row.gf ?? 0), String(row.ga ?? 0), String(row.pts ?? 0),
    ];
    for (let k = 0; k < cols.length; k++) {
      const c = cols[k];
      ctx.textAlign = c.align;
      ctx.fillStyle = k === 8 ? GOLD : isPlayer ? GOLD : CREAM;
      ctx.font = (k === 1 && isPlayer) || k === 8
        ? 'bold 13px system-ui, sans-serif'
        : '13px system-ui, sans-serif';
      ctx.fillText(vals[k], c.align === 'center' ? c.x + c.w / 2 : c.x, y);
    }
  }

  // Fixtures (right): current round.
  const fx = 520;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.fillText(`ROUND ${season.round || 1} FIXTURES`, fx, 108);
  const fixtures = Array.isArray(season.fixtures) ? season.fixtures : [];
  ctx.font = '13px system-ui, sans-serif';
  if (fixtures.length === 0) {
    ctx.fillStyle = 'rgba(245, 239, 224, 0.7)';
    ctx.fillText('Fixtures to come.', fx, 140);
  }
  for (let i = 0; i < Math.min(fixtures.length, 8); i++) {
    const f = fixtures[i];
    const y = 140 + i * 26;
    ctx.fillStyle = CREAM;
    const score = f.played ? `${f.scoreH ?? 0} - ${f.scoreA ?? 0}` : 'vs';
    ctx.fillText(`${clubLabel(f.home)}  ${score}  ${clubLabel(f.away)}`, fx, y);
  }
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.75)';
  ctx.fillText('ENTER — play your next fixture.  ESC — back', 480, 566);
}
